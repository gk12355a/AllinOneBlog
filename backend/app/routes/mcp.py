import base64
import binascii
import hashlib
import io
import json
import os
import re
import secrets
import uuid
from datetime import datetime
from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required
from werkzeug.datastructures import FileStorage
from werkzeug.utils import secure_filename
from app.extensions import db
from app.models import (
    Album,
    AlbumPhoto,
    AuditLog,
    Certificate,
    Comment,
    LikedPost,
    McpToken,
    Media,
    Message,
    MessageReply,
    Notification,
    Post,
    PostAccessRole,
    PostAccessUser,
    PostExcludedUser,
    Profile,
    Project,
    ReadingHistory,
    SavedPost,
    Series,
    SeriesItem,
    SeriesProgress,
    User,
    Video,
)
from app.routes.posts import _sync_post_series_item, generate_preview_token
from app.services.ai_search_service import SearchEngineService
from app.services.audit_service import AuditService
from app.services.post_access_service import (
    check_single_post_access,
    get_post_or_404,
    visible_posts,
)
from app.services.realtime_service import RealtimeService
from app.services.watermark_service import WatermarkService
from app.utils.helpers import admin_required, api_response, generate_slug, sanitize_html

mcp_bp = Blueprint("mcp", __name__)

MCP_PROTOCOL_VERSION = "2024-11-05"

ALL_ADMIN_PERMISSIONS = (
    "stats",
    "posts",
    "series",
    "videos",
    "albums",
    "media",
    "profile",
    "projects",
    "certificates",
    "messages",
    "users",
    "audit-logs",
)

VALID_VISIBILITIES = ("public", "logged_in", "role", "custom", "unlisted")
VALID_MESSAGE_STATUSES = ("new", "read", "replied", "spam", "archived", "closed")
MAX_TOKEN_NAME_LENGTH = 100

_TOOL_REGISTRY: dict = {}


def _register_tool(
    name: str,
    description: str,
    input_schema: dict,
    perm: str | None = None,
    admin_only: bool = False,
):
    """Register an MCP tool, its JSON schema, permission gate, and handler in one place."""

    def decorator(fn):
        _TOOL_REGISTRY[name] = {
            "name": name,
            "description": description,
            "inputSchema": input_schema,
            "perm": perm,
            "admin_only": admin_only,
            "handler": fn,
        }
        return fn

    return decorator


# --- AUTH & PERMISSION HELPERS ---


def _is_usable_user(user: User | None) -> bool:
    return bool(
        user
        and user.is_active
        and not getattr(user, "is_deleted", False)
        and not user.is_currently_locked()
    )


def _find_active_admin() -> User | None:
    admins = (
        User.query.filter_by(role="admin", is_active=True, is_deleted=False)
        .order_by(User.id.asc())
        .all()
    )
    for admin in admins:
        if not admin.is_currently_locked():
            return admin
    return None


def _authenticate_mcp_user() -> User | None:
    """Authenticate Bearer Token / X-API-Key and return its active User owner (or None)."""
    auth_header = request.headers.get("Authorization", "")
    api_key_header = request.headers.get("X-API-Key", "")

    token = ""
    if auth_header[:7].lower() == "bearer ":
        token = auth_header[7:].strip()
    if not token and api_key_header:
        token = api_key_header.strip()
    if not token:
        return None

    # 1. Database token lookup by SHA-256 hex digest
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    db_token = McpToken.query.filter_by(token_hash=token_hash, is_active=True).first()
    if db_token:
        owner = (
            User.query.get(db_token.user_id)
            if db_token.user_id is not None
            else _find_active_admin()
        )
        if not _is_usable_user(owner):
            return None
        try:
            db_token.last_used_at = datetime.utcnow()
            db.session.commit()
        except Exception:
            db.session.rollback()
            current_app.logger.warning("Failed to update MCP token last_used_at")
        return owner

    # 2. Explicit env key fallback only (never falls back to SECRET_KEY or hardcoded strings)
    expected_key = os.environ.get("MCP_API_KEY", "").strip()
    if expected_key and secrets.compare_digest(token, expected_key):
        return _find_active_admin()

    return None


def _user_has_perm(user: User | None, perm: str | None) -> bool:
    if not user:
        return False
    if perm is None:
        return True
    if user.role == "admin":
        return True
    return perm in (user.get_permissions() if hasattr(user, "get_permissions") else [])


def _user_can_access_tool(user: User | None, entry: dict) -> bool:
    if not user:
        return False
    if entry.get("admin_only") and user.role != "admin":
        return False
    return _user_has_perm(user, entry.get("perm"))


def _get_jwt_user_or_error():
    """Validate JWT user exists, is active/unlocked/not deleted, and matches token_version."""
    user_id = get_jwt_identity()
    claims = get_jwt()
    user = User.query.get(int(user_id)) if user_id else None
    if not _is_usable_user(user):
        return None, api_response(
            success=False,
            message="Tài khoản không hợp lệ hoặc đã bị khóa.",
            status_code=403,
        )
    token_ver = claims.get("token_version")
    if token_ver is not None and token_ver != user.token_version:
        return None, api_response(
            success=False,
            message="Phiên đăng nhập đã hết hiệu lực do thay đổi bảo mật.",
            status_code=401,
        )
    return user, None


# --- SHARED DOMAIN HELPERS ---


def _clamp_limit(val, default: int = 20, max_val: int = 50) -> int:
    try:
        parsed = int(val) if val is not None else default
    except (TypeError, ValueError):
        parsed = default
    return max(1, min(parsed, max_val))


def _parse_int(val, field_name: str) -> int:
    if val is None or isinstance(val, bool):
        raise ValueError(f"'{field_name}' must be a valid integer.")
    try:
        return int(val)
    except (TypeError, ValueError):
        raise ValueError(f"'{field_name}' must be a valid integer.")


def _parse_int_list(val, field_name: str) -> list[int]:
    if not isinstance(val, list):
        raise ValueError(f"'{field_name}' must be a list of integers.")
    return [_parse_int(item, field_name) for item in val if item is not None]


def _unique_slug(model, raw_slug: str, fallback: str = "item") -> str:
    base = generate_slug(raw_slug) or fallback
    slug = base
    counter = 1
    while model.query.filter_by(slug=slug).first():
        slug = f"{base}-{counter}"
        counter += 1
    return slug


def _normalize_csv_or_list(val) -> str:
    if val is None:
        return ""
    if isinstance(val, list):
        return ",".join(str(item).strip() for item in val if str(item).strip())
    return str(val).strip()


def _clean_post_fks(post_id: int) -> None:
    """Remove dependent FK rows before deleting a Post (SQLite + PostgreSQL safe)."""
    SeriesItem.query.filter_by(item_type="post", item_id=post_id).delete()
    Comment.query.filter_by(post_id=post_id).delete()
    PostAccessUser.query.filter_by(post_id=post_id).delete()
    PostAccessRole.query.filter_by(post_id=post_id).delete()
    PostExcludedUser.query.filter_by(post_id=post_id).delete()
    ReadingHistory.query.filter_by(post_id=post_id).delete()
    LikedPost.query.filter_by(post_id=post_id).delete()
    SavedPost.query.filter_by(post_id=post_id).delete()


def _sanitize_library_item(item_dict: dict, post: Post | None, user: User) -> dict:
    """Hide metadata of deleted or inaccessible posts in user library lists."""
    if not post or not check_single_post_access(post, user):
        return {
            "id": item_dict.get("id"),
            "post_id": item_dict.get("post_id"),
            "viewed_at": item_dict.get("viewed_at"),
            "liked_at": item_dict.get("liked_at"),
            "saved_at": item_dict.get("saved_at"),
            "is_unavailable": True,
            "post": {
                "id": item_dict.get("post_id"),
                "title": "Nội dung này không còn khả dụng",
                "slug": "",
                "excerpt": "Bài viết đã bị gỡ hoặc bạn không còn quyền truy cập.",
                "cover_image": "",
                "is_unavailable": True,
            },
        }
    return item_dict


def _require_accessible_post(identifier, user: User) -> Post:
    """Fetch a post with Stealth Mode enforcement via get_post_or_404."""
    ident = str(identifier or "").strip()
    if not ident:
        raise ValueError("Post identifier is required.")
    post, err_resp = get_post_or_404(ident, user)
    if err_resp or not post:
        raise ValueError("Bài viết không tồn tại hoặc bạn không có quyền truy cập.")
    return post


def _sync_post_access_rules(post: Post, args: dict, actor_id: int, is_create: bool):
    """Synchronize PostAccessUser, PostAccessRole, and PostExcludedUser rules."""
    added_users: list[int] = []
    removed_users: list[int] = []
    added_excluded: list[int] = []
    removed_excluded: list[int] = []

    if is_create:
        allowed_user_ids = args.get("allowed_user_ids") or []
        if post.visibility == "custom" and allowed_user_ids:
            for uid in set(_parse_int_list(allowed_user_ids, "allowed_user_ids")):
                db.session.add(PostAccessUser(post_id=post.id, user_id=uid, granted_by=actor_id))
                added_users.append(uid)

        allowed_roles = args.get("allowed_roles") or []
        if post.visibility == "role" and isinstance(allowed_roles, list):
            for role in dict.fromkeys(str(r).strip() for r in allowed_roles if str(r).strip()):
                db.session.add(PostAccessRole(post_id=post.id, role=role))

        excluded_user_ids = args.get("excluded_user_ids") or []
        if excluded_user_ids:
            for uid in set(_parse_int_list(excluded_user_ids, "excluded_user_ids")):
                db.session.add(PostExcludedUser(post_id=post.id, user_id=uid))
                added_excluded.append(uid)
        return added_users, removed_users, added_excluded, removed_excluded

    if "allowed_user_ids" in args and args["allowed_user_ids"] is not None:
        target_ids = set(_parse_int_list(args["allowed_user_ids"], "allowed_user_ids"))
        existing = PostAccessUser.query.filter_by(post_id=post.id).all()
        existing_ids = {r.user_id for r in existing}
        for uid in target_ids - existing_ids:
            db.session.add(PostAccessUser(post_id=post.id, user_id=uid, granted_by=actor_id))
            added_users.append(uid)
        for rule in existing:
            if rule.user_id not in target_ids:
                db.session.delete(rule)
                removed_users.append(rule.user_id)

    if "allowed_roles" in args and args["allowed_roles"] is not None:
        if not isinstance(args["allowed_roles"], list):
            raise ValueError("'allowed_roles' must be a list of role strings.")
        PostAccessRole.query.filter_by(post_id=post.id).delete()
        for role in dict.fromkeys(str(r).strip() for r in args["allowed_roles"] if str(r).strip()):
            db.session.add(PostAccessRole(post_id=post.id, role=role))

    if "excluded_user_ids" in args and args["excluded_user_ids"] is not None:
        target_ex = set(_parse_int_list(args["excluded_user_ids"], "excluded_user_ids"))
        existing_ex = PostExcludedUser.query.filter_by(post_id=post.id).all()
        existing_ex_ids = {r.user_id for r in existing_ex}
        for uid in target_ex - existing_ex_ids:
            db.session.add(PostExcludedUser(post_id=post.id, user_id=uid))
            added_excluded.append(uid)
        for rule in existing_ex:
            if rule.user_id not in target_ex:
                db.session.delete(rule)
                removed_excluded.append(rule.user_id)

    return added_users, removed_users, added_excluded, removed_excluded


def _user_can_access_message(msg: Message, user: User) -> bool:
    return bool(
        user.role == "admin"
        or msg.user_id == user.id
        or msg.sender_id == user.id
        or msg.recipient_id == user.id
        or msg.email == user.email
    )


def _safe_notify_conversation(msg_id: int) -> None:
    try:
        RealtimeService.notify_conversation_updated(msg_id)
    except Exception:
        current_app.logger.warning("Failed to emit realtime update for message %s", msg_id)


def _safe_audit(
    action: str,
    feature: str,
    user: User,
    target_type: str = "",
    target_id: str = "",
    target_name: str = "",
    details: dict | None = None,
) -> None:
    AuditService.log(
        action=action,
        feature=feature,
        status="success",
        user_id=user.id,
        username=user.username,
        target_type=target_type,
        target_id=target_id,
        target_name=target_name,
        details=details,
        req=request,
        commit=True,
    )


def _unlink_local_upload(upload_folder: str, url: str) -> None:
    """Safely delete a local uploaded file under UPLOAD_FOLDER (ignores remote URLs)."""
    if not url or not upload_folder:
        return
    if url.startswith(("http://", "https://")) and "/uploads/" not in url:
        return
    filename = os.path.basename(url.split("?", 1)[0])
    if not filename:
        return
    base_dir = os.path.abspath(upload_folder)
    candidate = os.path.abspath(os.path.join(base_dir, filename))
    if candidate.startswith(base_dir + os.sep) and os.path.isfile(candidate):
        try:
            os.remove(candidate)
        except OSError:
            current_app.logger.warning("Could not delete local media file %s", filename)


def _apply_optional_fields(obj, args: dict, text_fields=(), bool_fields=(), int_fields=()):
    for field in text_fields:
        if field in args and args[field] is not None:
            setattr(obj, field, str(args[field]).strip())
    for field in bool_fields:
        if field in args and args[field] is not None:
            setattr(obj, field, bool(args[field]))
    for field in int_fields:
        if field in args and args[field] is not None:
            setattr(obj, field, _parse_int(args[field], field))


def _ensure_not_last_active_admin(target_user: User, message: str) -> None:
    if target_user.role == "admin":
        active_admins = User.query.filter_by(
            role="admin", is_active=True, is_deleted=False
        ).count()
        if active_admins <= 1:
            raise PermissionError(message)


def _require_entity(model, entity_id, label: str, exclude_soft_deleted: bool = False):
    obj = model.query.get(_parse_int(entity_id, f"{label}_id"))
    if not obj:
        raise ValueError(f"{label.capitalize()} not found.")
    if exclude_soft_deleted and (
        getattr(obj, "deleted_at", None) is not None or getattr(obj, "is_deleted", False)
    ):
        raise ValueError(f"{label.capitalize()} not found.")
    return obj


def _issue_mcp_token(owner: User, name: str) -> tuple[McpToken, str]:
    raw_token = f"mcp_{secrets.token_urlsafe(32)}"
    token_prefix = raw_token[:12] + "..."
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    new_token = McpToken(
        user_id=owner.id,
        name=name,
        token_prefix=token_prefix,
        token_hash=token_hash,
        created_by=owner.username,
    )
    db.session.add(new_token)
    db.session.commit()
    return new_token, raw_token


# =====================================================================
# A. PUBLIC / READER / LOGGED-IN USER TOOLS (no perm gate)
# =====================================================================


@_register_tool(
    name="list_posts",
    description="Liệt kê hoặc tìm kiếm bài viết theo trạng thái, tag, series, ngôn ngữ và sắp xếp.",
    input_schema={
        "type": "object",
        "properties": {
            "status": {"type": "string", "enum": ["all", "published", "draft"], "default": "all"},
            "q": {"type": "string"},
            "tag": {"type": "string"},
            "series_id": {"type": "integer"},
            "lang": {"type": "string", "enum": ["vi", "en", "all"], "default": "all"},
            "sort": {"type": "string", "enum": ["newest", "views"], "default": "newest"},
            "limit": {"type": "integer", "default": 20, "minimum": 1, "maximum": 50},
        },
    },
)
def tool_list_posts(args: dict, user: User):
    can_manage_posts = _user_has_perm(user, "posts")
    status = (args.get("status") or "all").strip().lower()
    q = (args.get("q") or "").strip()
    tag = (args.get("tag") or "").strip()
    lang = (args.get("lang") or "all").strip().lower()
    sort_by = (args.get("sort") or "newest").strip().lower()
    limit = _clamp_limit(args.get("limit"), default=20, max_val=50)

    if can_manage_posts:
        query = Post.query
        if status in ("published", "draft"):
            query = query.filter_by(status=status)
    else:
        query = visible_posts(user)

    if lang in ("vi", "en"):
        query = query.filter(Post.lang == lang)
    if args.get("series_id") is not None:
        query = query.filter(Post.series_id == _parse_int(args["series_id"], "series_id"))
    if tag:
        query = query.filter(Post.tags.ilike(f"%{tag}%"))
    if q:
        like = f"%{q}%"
        query = query.filter(
            Post.title.ilike(like)
            | Post.title_en.ilike(like)
            | Post.excerpt.ilike(like)
            | Post.tags.ilike(like)
        )

    if sort_by == "views":
        query = query.order_by(Post.is_pinned.desc(), Post.pinned_at.desc(), Post.views.desc(), Post.created_at.desc())
    else:
        query = query.order_by(Post.is_pinned.desc(), Post.pinned_at.desc(), Post.created_at.desc())

    return [p.to_dict(include_content=False) for p in query.limit(limit).all()]


@_register_tool(
    name="get_post",
    description="Đọc toàn bộ nội dung song ngữ và metadata của một bài viết theo ID hoặc slug.",
    input_schema={
        "type": "object",
        "properties": {"identifier": {"type": "string", "description": "ID hoặc slug của bài viết"}},
        "required": ["identifier"],
    },
)
def tool_get_post(args: dict, user: User):
    ident = str(args.get("identifier") or "").strip()
    if not ident:
        raise ValueError("'identifier' is required.")
    if _user_has_perm(user, "posts"):
        post = Post.query.get(int(ident)) if ident.isdigit() else Post.query.filter_by(slug=ident).first()
        if not post:
            raise ValueError(f"Post '{ident}' not found.")
        return post.to_dict(include_content=True, include_access=True)
    post = _require_accessible_post(ident, user)
    return post.to_dict(include_content=True)


@_register_tool(
    name="search_all",
    description="Tìm kiếm toàn văn đa phân hệ (bài viết, dự án, video, album) tuân thủ Stealth Mode.",
    input_schema={
        "type": "object",
        "properties": {
            "q": {"type": "string"},
            "limit": {"type": "integer", "default": 6, "minimum": 1, "maximum": 20},
        },
        "required": ["q"],
    },
)
def tool_search_all(args: dict, user: User):
    q = (args.get("q") or "").strip()
    if not q:
        raise ValueError("'q' is required.")
    limit = _clamp_limit(args.get("limit"), default=6, max_val=20)
    results = SearchEngineService.search_all(q, limit=limit, user=user)
    if not _user_has_perm(user, "videos"):
        results["videos"] = [v for v in results.get("videos", []) if v.get("status") == "published"]
    return results


@_register_tool(
    name="list_tags",
    description="Thống kê tất cả các tag chữ thường trên những bài viết bạn được phép xem.",
    input_schema={"type": "object", "properties": {}},
)
def tool_list_tags(args: dict, user: User):
    counts: dict[str, int] = {}
    for post in visible_posts(user).all():
        if post.tags:
            for raw_tag in post.tags.split(","):
                cleaned = raw_tag.strip().lower()
                if cleaned:
                    counts[cleaned] = counts.get(cleaned, 0) + 1
    return [{"tag": k, "count": v} for k, v in sorted(counts.items(), key=lambda x: x[1], reverse=True)]


@_register_tool(
    name="list_series",
    description="Liệt kê các chuỗi bài học (Series) khả dụng với quyền hiện tại.",
    input_schema={"type": "object", "properties": {}},
)
def tool_list_series(args: dict, user: User):
    can_manage = _user_has_perm(user, "series")
    query = Series.query if can_manage else Series.query.filter_by(is_published=True)
    results = []
    for series in query.order_by(Series.created_at.desc()).all():
        data = series.to_dict(include_items=False, current_user=user)
        if can_manage or data.get("total_items", 0) > 0:
            results.append(data)
    return results


@_register_tool(
    name="get_series",
    description="Xem chi tiết một chuỗi bài học (Series) kèm danh sách mục học.",
    input_schema={
        "type": "object",
        "properties": {"slug": {"type": "string"}},
        "required": ["slug"],
    },
)
def tool_get_series(args: dict, user: User):
    slug = (args.get("slug") or "").strip()
    if not slug:
        raise ValueError("'slug' is required.")
    series = Series.query.filter_by(slug=slug).first()
    if not series:
        raise ValueError(f"Series '{slug}' not found.")
    if not series.is_published and not _user_has_perm(user, "series"):
        raise PermissionError("Series is currently private.")
    return series.to_dict(include_items=True, current_user=user)


@_register_tool(
    name="list_projects",
    description="Liệt kê các dự án trong Portfolio (tự ẩn link riêng tư nếu không có quyền 'projects').",
    input_schema={
        "type": "object",
        "properties": {"featured": {"type": "boolean"}},
    },
)
def tool_list_projects(args: dict, user: User):
    can_manage = _user_has_perm(user, "projects")
    query = Project.query
    if args.get("featured") is True:
        query = query.filter_by(is_featured=True)
    projects = query.order_by(Project.sort_order.asc(), Project.created_at.desc()).all()
    return [p.to_dict(is_admin=can_manage) for p in projects]


@_register_tool(
    name="get_project",
    description="Xem chi tiết một dự án Portfolio theo ID.",
    input_schema={
        "type": "object",
        "properties": {"project_id": {"type": "integer"}},
        "required": ["project_id"],
    },
)
def tool_get_project(args: dict, user: User):
    project = _require_entity(Project, args.get("project_id"), "project")
    return project.to_dict(is_admin=_user_has_perm(user, "projects"))


@_register_tool(
    name="list_certificates",
    description="Liệt kê các chứng chỉ và bằng cấp.",
    input_schema={"type": "object", "properties": {}},
)
def tool_list_certificates(args: dict, user: User):
    certs = Certificate.query.order_by(Certificate.sort_order.asc(), Certificate.created_at.desc()).all()
    return [c.to_dict() for c in certs]


@_register_tool(
    name="get_certificate",
    description="Xem chi tiết một chứng chỉ theo ID.",
    input_schema={
        "type": "object",
        "properties": {"cert_id": {"type": "integer"}},
        "required": ["cert_id"],
    },
)
def tool_get_certificate(args: dict, user: User):
    cert = _require_entity(Certificate, args.get("cert_id"), "certificate")
    return cert.to_dict()


@_register_tool(
    name="list_albums",
    description="Liệt kê các album ảnh.",
    input_schema={
        "type": "object",
        "properties": {"include_photos": {"type": "boolean", "default": False}},
    },
)
def tool_list_albums(args: dict, user: User):
    include_photos = bool(args.get("include_photos", False))
    albums = Album.query.order_by(Album.created_at.desc()).all()
    return [a.to_dict(include_photos=include_photos) for a in albums]


@_register_tool(
    name="get_album",
    description="Xem chi tiết một album ảnh theo slug kèm album trước/sau.",
    input_schema={
        "type": "object",
        "properties": {"slug": {"type": "string"}},
        "required": ["slug"],
    },
)
def tool_get_album(args: dict, user: User):
    slug = (args.get("slug") or "").strip()
    if not slug:
        raise ValueError("'slug' is required.")
    album = Album.query.filter_by(slug=slug).first()
    if not album:
        raise ValueError(f"Album '{slug}' not found.")
    data = album.to_dict(include_photos=True)
    prev_album = Album.query.filter(Album.created_at < album.created_at).order_by(Album.created_at.desc()).first()
    next_album = Album.query.filter(Album.created_at > album.created_at).order_by(Album.created_at.asc()).first()
    data["prev_album"] = (
        {"title": prev_album.title, "slug": prev_album.slug, "cover_image": prev_album.cover_image, "photo_count": prev_album.photos.count()}
        if prev_album
        else None
    )
    data["next_album"] = (
        {"title": next_album.title, "slug": next_album.slug, "cover_image": next_album.cover_image, "photo_count": next_album.photos.count()}
        if next_album
        else None
    )
    return data


@_register_tool(
    name="list_videos",
    description="Liệt kê các Video Showcase (ẩn bản nháp nếu không có quyền 'videos').",
    input_schema={
        "type": "object",
        "properties": {
            "category": {"type": "string"},
            "series_id": {"type": "integer"},
            "q": {"type": "string"},
            "status": {"type": "string", "enum": ["all", "published", "draft"]},
        },
    },
)
def tool_list_videos(args: dict, user: User):
    can_manage = _user_has_perm(user, "videos")
    query = Video.query
    if not can_manage:
        query = query.filter_by(status="published")
    elif args.get("status") in ("published", "draft"):
        query = query.filter_by(status=args["status"])

    category = (args.get("category") or "").strip()
    if category and category != "all":
        query = query.filter_by(category=category)
    if args.get("series_id") is not None:
        query = query.filter_by(series_id=_parse_int(args["series_id"], "series_id"))
    q = (args.get("q") or "").strip()
    if q:
        like = f"%{q}%"
        query = query.filter(Video.title.ilike(like) | Video.description.ilike(like))

    videos = query.order_by(Video.sort_order.asc(), Video.created_at.desc()).all()
    return [v.to_dict() for v in videos]


@_register_tool(
    name="get_video",
    description="Xem chi tiết một video theo ID hoặc slug (ẩn bản nháp nếu không có quyền 'videos').",
    input_schema={
        "type": "object",
        "properties": {"identifier": {"type": "string"}},
        "required": ["identifier"],
    },
)
def tool_get_video(args: dict, user: User):
    ident = str(args.get("identifier") or "").strip()
    if not ident:
        raise ValueError("'identifier' is required.")
    video = Video.query.get(int(ident)) if ident.isdigit() else Video.query.filter_by(slug=ident).first()
    if not video or (video.status != "published" and not _user_has_perm(user, "videos")):
        raise ValueError("Video not found.")

    data = video.to_dict()
    if video.series_id:
        series = Series.query.get(video.series_id)
        if series:
            data["series_info"] = {"id": series.id, "title": series.title, "slug": series.slug}
            siblings = Video.query.filter_by(series_id=series.id, status="published").order_by(Video.order_index.asc()).all()
            data["series_videos"] = [
                {"id": sv.id, "slug": sv.slug, "title": sv.title, "duration": sv.duration, "order_index": sv.order_index}
                for sv in siblings
            ]
    if video.related_post_id:
        post = Post.query.get(video.related_post_id)
        if post and (_user_has_perm(user, "posts") or check_single_post_access(post, user)):
            data["related_post"] = {
                "id": post.id,
                "title": post.title,
                "slug": post.slug,
                "excerpt": post.excerpt or "",
                "cover_image": post.cover_image or "",
            }
    return data


@_register_tool(
    name="get_profile",
    description="Xem thông tin hồ sơ Portfolio công khai.",
    input_schema={"type": "object", "properties": {}},
)
def tool_get_profile(args: dict, user: User):
    profile = Profile.query.first()
    return profile.to_dict() if profile else {}


@_register_tool(
    name="get_post_comments",
    description="Lấy danh sách bình luận gốc và trả lời của một bài viết.",
    input_schema={
        "type": "object",
        "properties": {"slug": {"type": "string"}},
        "required": ["slug"],
    },
)
def tool_get_post_comments(args: dict, user: User):
    post = _require_accessible_post(args.get("slug"), user)
    roots = Comment.query.filter_by(post_id=post.id, parent_id=None).order_by(Comment.created_at.desc()).all()
    return [c.to_dict(include_replies=True) for c in roots]


@_register_tool(
    name="add_comment",
    description="Thêm bình luận hoặc trả lời vào một bài viết bạn được phép xem.",
    input_schema={
        "type": "object",
        "properties": {
            "slug": {"type": "string"},
            "content": {"type": "string"},
            "parent_id": {"type": "integer"},
        },
        "required": ["slug", "content"],
    },
)
def tool_add_comment(args: dict, user: User):
    post = _require_accessible_post(args.get("slug"), user)
    raw_content = str(args.get("content") or "").strip()
    if not raw_content:
        raise ValueError("Nội dung bình luận không được để trống.")

    parent_id = None
    if args.get("parent_id") is not None:
        parent_id = _parse_int(args["parent_id"], "parent_id")
        parent = Comment.query.get(parent_id)
        if not parent or parent.post_id != post.id:
            raise ValueError("Bình luận cha không hợp lệ.")

    comment = Comment(
        post_id=post.id,
        user_id=user.id,
        parent_id=parent_id,
        content=sanitize_html(raw_content),
    )
    db.session.add(comment)
    db.session.commit()
    return comment.to_dict(include_replies=True)


@_register_tool(
    name="update_comment",
    description="Chỉnh sửa bình luận của chính mình (hoặc bất kỳ bình luận nào nếu là Admin).",
    input_schema={
        "type": "object",
        "properties": {
            "comment_id": {"type": "integer"},
            "content": {"type": "string"},
        },
        "required": ["comment_id", "content"],
    },
)
def tool_update_comment(args: dict, user: User):
    comment = _require_entity(Comment, args.get("comment_id"), "comment")
    if comment.user_id != user.id and user.role != "admin":
        raise PermissionError("Bạn không có quyền sửa bình luận này.")
    raw_content = str(args.get("content") or "").strip()
    if not raw_content:
        raise ValueError("Nội dung bình luận không được để trống.")
    comment.content = sanitize_html(raw_content)
    comment.updated_at = datetime.utcnow()
    db.session.commit()
    return comment.to_dict()


@_register_tool(
    name="delete_comment",
    description="Xóa bình luận của chính mình (hoặc bất kỳ bình luận nào nếu là Admin).",
    input_schema={
        "type": "object",
        "properties": {"comment_id": {"type": "integer"}},
        "required": ["comment_id"],
    },
)
def tool_delete_comment(args: dict, user: User):
    comment = _require_entity(Comment, args.get("comment_id"), "comment")
    if comment.user_id != user.id and user.role != "admin":
        raise PermissionError("Bạn không có quyền xóa bình luận này.")
    comment_id = comment.id
    db.session.delete(comment)
    db.session.commit()
    return {"deleted": True, "comment_id": comment_id}


@_register_tool(
    name="react_post",
    description="Thả hoặc gỡ cảm xúc (heart, fire, idea, rocket) trên một bài viết.",
    input_schema={
        "type": "object",
        "properties": {
            "slug": {"type": "string"},
            "type": {"type": "string", "default": "heart"},
            "action": {"type": "string", "enum": ["add", "remove"], "default": "add"},
        },
        "required": ["slug"],
    },
)
def tool_react_post(args: dict, user: User):
    post = _require_accessible_post(args.get("slug"), user)
    reaction_type = str(args.get("type") or "heart").strip().lower()[:32]
    action = str(args.get("action") or "add").strip().lower()
    if not reaction_type:
        raise ValueError("Invalid reaction type.")
    if action not in ("add", "remove"):
        raise ValueError("'action' must be 'add' or 'remove'.")

    reactions = json.loads(post.reactions_json or '{"fire": 0, "heart": 0, "idea": 0, "rocket": 0}')
    if reaction_type not in reactions:
        reactions[reaction_type] = 0
    reactions[reaction_type] = max(0, reactions[reaction_type] - 1) if action == "remove" else reactions[reaction_type] + 1
    post.reactions_json = json.dumps(reactions)
    db.session.commit()
    return reactions


@_register_tool(
    name="get_series_progress",
    description="Xem danh sách item_id đã hoàn thành trong một chuỗi bài học.",
    input_schema={
        "type": "object",
        "properties": {"series_id": {"type": "integer"}},
        "required": ["series_id"],
    },
)
def tool_get_series_progress(args: dict, user: User):
    series = _require_entity(Series, args.get("series_id"), "series")
    if not series.is_published and not _user_has_perm(user, "series"):
        raise PermissionError("Series is currently private.")
    entries = SeriesProgress.query.filter_by(user_id=user.id, series_id=series.id).all()
    return {
        "series_id": series.id,
        "completed_item_ids": [e.item_id for e in entries if e.status == "completed"],
    }


@_register_tool(
    name="toggle_series_progress",
    description="Đánh dấu hoàn thành hoặc bỏ đánh dấu một bài học trong Series.",
    input_schema={
        "type": "object",
        "properties": {
            "series_id": {"type": "integer"},
            "item_id": {"type": "integer"},
        },
        "required": ["series_id", "item_id"],
    },
)
def tool_toggle_series_progress(args: dict, user: User):
    series = _require_entity(Series, args.get("series_id"), "series")
    if not series.is_published and not _user_has_perm(user, "series"):
        raise PermissionError("Series is currently private.")
    item_id = _parse_int(args.get("item_id"), "item_id")
    entry = SeriesProgress.query.filter_by(user_id=user.id, series_id=series.id, item_id=item_id).first()
    if entry:
        db.session.delete(entry)
        completed = False
    else:
        db.session.add(SeriesProgress(user_id=user.id, series_id=series.id, item_id=item_id, status="completed"))
        completed = True
    db.session.commit()
    return {"series_id": series.id, "item_id": item_id, "completed": completed}


@_register_tool(
    name="my_bookmarks",
    description="Xem danh sách bài viết đã lưu (Bookmarks) của tài khoản sở hữu token.",
    input_schema={"type": "object", "properties": {}},
)
def tool_my_bookmarks(args: dict, user: User):
    bookmarks = SavedPost.query.filter_by(user_id=user.id).order_by(SavedPost.saved_at.desc()).all()
    return [_sanitize_library_item(b.to_dict(), b.post, user) for b in bookmarks]


@_register_tool(
    name="toggle_bookmark",
    description="Lưu hoặc bỏ lưu một bài viết vào Bookmarks (kiểm tra quyền đọc bài viết).",
    input_schema={
        "type": "object",
        "properties": {"post_id": {"type": "integer"}},
        "required": ["post_id"],
    },
)
def tool_toggle_bookmark(args: dict, user: User):
    post_id = _parse_int(args.get("post_id"), "post_id")
    post = _require_accessible_post(post_id, user)
    existing = SavedPost.query.filter_by(user_id=user.id, post_id=post.id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        return {"bookmarked": False, "post_id": post.id, "message": "Removed from bookmarks."}
    db.session.add(SavedPost(user_id=user.id, post_id=post.id))
    db.session.commit()
    return {"bookmarked": True, "post_id": post.id, "message": "Added to bookmarks."}


@_register_tool(
    name="my_likes",
    description="Xem danh sách bài viết đã thích của tài khoản sở hữu token.",
    input_schema={"type": "object", "properties": {}},
)
def tool_my_likes(args: dict, user: User):
    likes = LikedPost.query.filter_by(user_id=user.id).order_by(LikedPost.liked_at.desc()).all()
    return [_sanitize_library_item(l.to_dict(), l.post, user) for l in likes]


@_register_tool(
    name="toggle_like",
    description="Thích hoặc bỏ thích một bài viết (kiểm tra quyền đọc bài viết).",
    input_schema={
        "type": "object",
        "properties": {"post_id": {"type": "integer"}},
        "required": ["post_id"],
    },
)
def tool_toggle_like(args: dict, user: User):
    post_id = _parse_int(args.get("post_id"), "post_id")
    post = _require_accessible_post(post_id, user)
    existing = LikedPost.query.filter_by(user_id=user.id, post_id=post.id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        return {"liked": False, "post_id": post.id, "message": "Unliked post."}
    db.session.add(LikedPost(user_id=user.id, post_id=post.id))
    db.session.commit()
    return {"liked": True, "post_id": post.id, "message": "Liked post."}


@_register_tool(
    name="my_reading_history",
    description="Xem lịch sử đọc bài viết của tài khoản sở hữu token.",
    input_schema={
        "type": "object",
        "properties": {
            "page": {"type": "integer", "default": 1, "minimum": 1},
            "limit": {"type": "integer", "default": 20, "minimum": 1, "maximum": 50},
        },
    },
)
def tool_my_reading_history(args: dict, user: User):
    page = max(1, _parse_int(args.get("page", 1), "page"))
    limit = _clamp_limit(args.get("limit"), default=20, max_val=50)
    pagination = (
        ReadingHistory.query.filter_by(user_id=user.id)
        .order_by(ReadingHistory.viewed_at.desc())
        .paginate(page=page, per_page=limit, error_out=False)
    )
    return {
        "history": [_sanitize_library_item(h.to_dict(), h.post, user) for h in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
    }


@_register_tool(
    name="clear_reading_history",
    description="Xóa toàn bộ lịch sử đọc hoặc chỉ một bài viết cụ thể.",
    input_schema={
        "type": "object",
        "properties": {"post_id": {"type": "integer"}},
    },
)
def tool_clear_reading_history(args: dict, user: User):
    if args.get("post_id") is not None:
        post_id = _parse_int(args["post_id"], "post_id")
        deleted = ReadingHistory.query.filter_by(user_id=user.id, post_id=post_id).delete()
    else:
        deleted = ReadingHistory.query.filter_by(user_id=user.id).delete()
    db.session.commit()
    return {"cleared": True, "deleted_count": deleted}


@_register_tool(
    name="my_notifications",
    description="Xem thông báo của tài khoản hiện tại (Admin kèm thông báo hệ thống).",
    input_schema={
        "type": "object",
        "properties": {"limit": {"type": "integer", "default": 30, "minimum": 1, "maximum": 50}},
    },
)
def tool_my_notifications(args: dict, user: User):
    limit = _clamp_limit(args.get("limit"), default=30, max_val=50)
    query = Notification.query
    if user.role == "admin":
        query = query.filter((Notification.user_id == user.id) | (Notification.user_id == None))
    else:
        query = query.filter(Notification.user_id == user.id)
    items = query.order_by(Notification.created_at.desc(), Notification.id.desc()).limit(limit).all()
    unread_count = query.filter(Notification.is_read == False).count()
    return {"items": [n.to_dict() for n in items], "unread_count": unread_count}


@_register_tool(
    name="mark_notification_read",
    description="Đánh dấu một hoặc tất cả thông báo là đã đọc.",
    input_schema={
        "type": "object",
        "properties": {
            "notification_id": {"type": "integer"},
            "mark_all": {"type": "boolean", "default": False},
        },
    },
)
def tool_mark_notification_read(args: dict, user: User):
    if args.get("mark_all"):
        query = Notification.query.filter(Notification.is_read == False)
        if user.role == "admin":
            query = query.filter((Notification.user_id == user.id) | (Notification.user_id == None))
        else:
            query = query.filter(Notification.user_id == user.id)
        updated = query.update({Notification.is_read: True}, synchronize_session=False)
        db.session.commit()
        return {"marked_all": True, "updated_count": updated}

    notif = _require_entity(Notification, args.get("notification_id"), "notification")
    if notif.user_id is None and user.role != "admin":
        raise PermissionError("Forbidden: broadcast notifications are admin-only.")
    if notif.user_id is not None and notif.user_id != user.id and user.role != "admin":
        raise PermissionError("Forbidden.")
    notif.is_read = True
    db.session.commit()
    return {"id": notif.id, "is_read": True}


@_register_tool(
    name="send_message",
    description="Gửi tin nhắn liên hệ tới Admin (Admin có thể truyền target_user_id để nhắn riêng tới thành viên).",
    input_schema={
        "type": "object",
        "properties": {
            "subject": {"type": "string"},
            "message": {"type": "string"},
            "category": {"type": "string", "default": "general"},
            "attachments": {"type": "array", "items": {}},
            "target_user_id": {"type": "integer"},
        },
        "required": ["message"],
    },
)
def tool_send_message(args: dict, user: User):
    subject = str(args.get("subject") or "").strip().replace("\r", "").replace("\n", "")
    message_text = str(args.get("message") or "").strip()
    category = str(args.get("category") or "general").strip() or "general"
    attachments = args.get("attachments") or []
    if not isinstance(attachments, list):
        raise ValueError("'attachments' must be a list.")
    if len(subject) > 150:
        raise ValueError("Tiêu đề không được vượt quá 150 ký tự.")
    if len(message_text) < 5 or len(message_text) > 5000:
        raise ValueError("Nội dung tin nhắn phải từ 5 đến 5.000 ký tự.")

    target_user = None
    if args.get("target_user_id") is not None:
        if user.role != "admin":
            raise PermissionError("Chỉ Admin mới có quyền gửi tin nhắn trực tiếp tới target_user_id.")
        target_user = _require_entity(User, args["target_user_id"], "user", exclude_soft_deleted=True)

    msg = Message(
        user_id=user.id,
        sender_id=user.id,
        recipient_id=target_user.id if target_user else None,
        name=(user.display_name or user.username).replace("\r", "").replace("\n", ""),
        email=user.email,
        subject=subject,
        category=category,
        message=message_text,
        attachments=json.dumps(attachments, ensure_ascii=False),
        status="new",
        is_read=False,
    )
    db.session.add(msg)
    db.session.flush()

    if target_user:
        db.session.add(
            Notification(
                user_id=target_user.id,
                title="Quản trị viên đã gửi cho bạn một tin nhắn",
                message=f"Chủ đề: {subject or 'Trao đổi liên hệ'} ({category})",
                type="contact",
                link=f"/inbox?msgId={msg.id}",
                is_read=False,
            )
        )
    else:
        db.session.add(
            Notification(
                user_id=None,
                title=f"Tin nhắn mới từ {msg.name}",
                message=f"Chủ đề: {subject or 'Liên hệ hợp tác'} ({category})",
                type="contact",
                link=f"/admin?tab=messages&msgId={msg.id}",
                is_read=False,
            )
        )
    db.session.commit()
    _safe_notify_conversation(msg.id)
    return msg.to_dict(is_admin=False)


@_register_tool(
    name="my_messages",
    description="Xem hộp thư tin nhắn cá nhân của tài khoản sở hữu token.",
    input_schema={"type": "object", "properties": {}},
)
def tool_my_messages(args: dict, user: User):
    messages = (
        Message.query.filter(
            Message.deleted_at == None,
            db.or_(
                Message.user_id == user.id,
                Message.sender_id == user.id,
                Message.recipient_id == user.id,
                Message.email == user.email,
            ),
        )
        .order_by(Message.created_at.desc())
        .all()
    )
    return [m.to_dict(is_admin=False) for m in messages]


@_register_tool(
    name="reply_my_message",
    description="Phản hồi trong một luồng tin nhắn thuộc quyền sở hữu của tài khoản.",
    input_schema={
        "type": "object",
        "properties": {
            "message_id": {"type": "integer"},
            "reply_content": {"type": "string"},
            "attachments": {"type": "array", "items": {}},
        },
        "required": ["message_id"],
    },
)
def tool_reply_my_message(args: dict, user: User):
    msg = _require_entity(Message, args.get("message_id"), "message", exclude_soft_deleted=True)
    if not _user_can_access_message(msg, user):
        raise PermissionError("Bạn không có quyền phản hồi tin nhắn này.")
    if msg.is_closed and not msg.user_can_reopen:
        raise ValueError("Hội thoại này đã được đóng và không thể gửi thêm tin nhắn.")

    reply_content = str(args.get("reply_content") or "").strip()
    attachments = args.get("attachments") or []
    if not isinstance(attachments, list):
        raise ValueError("'attachments' must be a list.")
    if not reply_content and not attachments:
        raise ValueError("Vui lòng nhập nội dung phản hồi hoặc đính kèm tệp.")

    is_admin_user = user.role == "admin"
    now = datetime.utcnow()
    db.session.add(
        MessageReply(
            message_id=msg.id,
            admin_id=user.id if is_admin_user else None,
            user_id=None if is_admin_user else user.id,
            sender_type="admin" if is_admin_user else "user",
            attachments=json.dumps(attachments, ensure_ascii=False),
            reply_content=reply_content,
            sent_at=now,
        )
    )
    if is_admin_user:
        msg.status = "replied"
        msg.replied_at = now
    else:
        msg.status = "new"
        msg.is_read = False
    msg.last_reply_at = now
    if msg.is_closed and msg.user_can_reopen:
        msg.is_closed = False

    sender_name = user.display_name or user.username
    dedupe_k = f"admin_contact_{msg.id}"
    existing_notif = Notification.query.filter_by(user_id=None, dedupe_key=dedupe_k, is_read=False).first()
    if existing_notif:
        existing_notif.title = f"Phản hồi mới từ {sender_name}"
        existing_notif.message = f"Chủ đề: {msg.subject or 'Tin nhắn liên hệ'}\nNội dung: {reply_content[:100]}..."
        existing_notif.created_at = now
    else:
        db.session.add(
            Notification(
                user_id=None,
                title=f"Phản hồi mới từ {sender_name}",
                message=f"Chủ đề: {msg.subject or 'Tin nhắn liên hệ'}\nNội dung: {reply_content[:100]}...",
                type="contact",
                dedupe_key=dedupe_k,
                link=f"/admin?tab=messages&msgId={msg.id}",
                is_read=False,
            )
        )
    db.session.commit()
    _safe_notify_conversation(msg.id)
    return msg.to_dict(is_admin=False)


@_register_tool(
    name="update_my_profile",
    description="Cập nhật hồ sơ cá nhân của tài khoản đang xác thực.",
    input_schema={
        "type": "object",
        "properties": {
            "display_name": {"type": "string"},
            "bio": {"type": "string"},
            "avatar_url": {"type": "string"},
            "location": {"type": "string"},
            "website": {"type": "string"},
            "github_url": {"type": "string"},
            "linkedin_url": {"type": "string"},
        },
    },
)
def tool_update_my_profile(args: dict, user: User):
    limits = {
        "display_name": 120,
        "bio": 160,
        "location": 100,
        "website": 255,
        "github_url": 255,
        "linkedin_url": 255,
    }
    for field, max_len in limits.items():
        if field in args and args[field] is not None:
            setattr(user, field, str(args[field]).strip()[:max_len])
    if "avatar_url" in args and args["avatar_url"] is not None:
        user.avatar_url = str(args["avatar_url"]).strip()
    db.session.commit()
    return user.to_dict()


# =====================================================================
# B. ADMIN / PERMISSION-GATED TOOLS
# =====================================================================


@_register_tool(
    name="get_blog_stats",
    description="Lấy thống kê tổng quan của blog (yêu cầu quyền 'stats').",
    input_schema={"type": "object", "properties": {}},
    perm="stats",
)
def tool_get_blog_stats(args: dict, user: User):
    total_posts = Post.query.count()
    published_posts = Post.query.filter_by(status="published").count()
    draft_posts = Post.query.filter_by(status="draft").count()
    total_views = db.session.query(db.func.sum(Post.views)).scalar() or 0
    top_posts = Post.query.filter_by(status="published").order_by(Post.views.desc()).limit(5).all()
    return {
        "total_posts": total_posts,
        "published_posts": published_posts,
        "draft_posts": draft_posts,
        "total_projects": Project.query.count(),
        "total_videos": Video.query.count(),
        "total_albums": Album.query.count(),
        "total_certificates": Certificate.query.count(),
        "total_series": Series.query.count(),
        "total_users": User.query.filter_by(is_deleted=False).count(),
        "unread_messages": Message.query.filter(Message.deleted_at == None, Message.is_read == False).count(),
        "total_views": int(total_views),
        "top_posts": [p.to_dict(include_content=False) for p in top_posts],
    }


@_register_tool(
    name="create_post",
    description="Tạo bài viết mới song ngữ, hỗ trợ series và phân quyền stealth (yêu cầu quyền 'posts').",
    input_schema={
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "slug": {"type": "string"},
            "excerpt": {"type": "string"},
            "excerpt_en": {"type": "string"},
            "content": {"type": "string"},
            "content_en": {"type": "string"},
            "content_type": {"type": "string", "enum": ["markdown", "richtext"], "default": "markdown"},
            "cover_image": {"type": "string"},
            "status": {"type": "string", "enum": ["draft", "published"], "default": "draft"},
            "is_pinned": {"type": "boolean", "default": False},
            "visibility": {"type": "string", "enum": list(VALID_VISIBILITIES), "default": "public"},
            "author_id": {"type": "integer"},
            "tags": {"description": "Chuỗi phân tách dấu phẩy hoặc mảng tags"},
            "lang": {"type": "string", "enum": ["vi", "en"], "default": "vi"},
            "translation_group_id": {"type": "string"},
            "series_id": {"type": "integer"},
            "order_index": {"type": "integer", "default": 0},
            "allowed_user_ids": {"type": "array", "items": {"type": "integer"}},
            "allowed_roles": {"type": "array", "items": {"type": "string"}},
            "excluded_user_ids": {"type": "array", "items": {"type": "integer"}},
        },
        "required": ["title", "content"],
    },
    perm="posts",
)
def tool_create_post(args: dict, user: User):
    title = str(args.get("title") or "").strip()
    content = str(args.get("content") or "").strip()
    if not title or not content:
        raise ValueError("Both 'title' and 'content' are required.")

    content_type = str(args.get("content_type") or "markdown").strip()
    if content_type not in ("markdown", "richtext"):
        raise ValueError("'content_type' must be 'markdown' or 'richtext'.")

    content_en = str(args.get("content_en") or "").strip()
    if content_type == "richtext":
        content = sanitize_html(content)
        if content_en:
            content_en = sanitize_html(content_en)

    status = str(args.get("status") or "draft").strip()
    if status not in ("draft", "published"):
        raise ValueError("'status' must be 'draft' or 'published'.")

    visibility = str(args.get("visibility") or "public").strip()
    if visibility not in VALID_VISIBILITIES:
        raise ValueError(f"'visibility' must be one of {list(VALID_VISIBILITIES)}.")

    author_id = user.id
    if args.get("author_id") is not None:
        author = _require_entity(User, args["author_id"], "author", exclude_soft_deleted=True)
        author_id = author.id

    series_id = None
    if args.get("series_id") is not None:
        series_id = _require_entity(Series, args["series_id"], "series").id

    is_pinned = bool(args.get("is_pinned", False))
    slug = _unique_slug(Post, (args.get("slug") or "").strip() or title, fallback="post")
    post = Post(
        author_id=author_id,
        title=title,
        title_en=str(args.get("title_en") or "").strip(),
        slug=slug,
        excerpt=str(args.get("excerpt") or "").strip(),
        excerpt_en=str(args.get("excerpt_en") or "").strip(),
        content=content,
        content_en=content_en,
        content_type=content_type,
        cover_image=str(args.get("cover_image") or "").strip(),
        status=status,
        is_pinned=is_pinned,
        pinned_at=datetime.utcnow() if is_pinned else None,
        visibility=visibility,
        tags=_normalize_csv_or_list(args.get("tags")),
        lang=str(args.get("lang") or "vi").strip() or "vi",
        translation_group_id=str(args.get("translation_group_id") or "").strip() or str(uuid.uuid4()),
        series_id=series_id,
        order_index=_parse_int(args.get("order_index", 0), "order_index"),
        published_at=datetime.utcnow() if status == "published" else None,
    )
    db.session.add(post)
    db.session.flush()

    if post.series_id:
        _sync_post_series_item(post, None, post.series_id)

    added_users, _, added_excluded, _ = _sync_post_access_rules(post, args, user.id, is_create=True)
    db.session.commit()

    _safe_audit(
        action=f"Tạo bài viết mới qua MCP [{visibility.upper()}]",
        feature="Quản lý bài viết",
        user=user,
        target_type="post",
        target_id=str(post.id),
        target_name=post.title,
        details={
            "visibility": visibility,
            "allowed_users": added_users,
            "excluded_users": added_excluded,
        },
    )
    return post.to_dict(include_content=True, include_access=True)


@_register_tool(
    name="update_post",
    description="Cập nhật từng phần bài viết, nội dung song ngữ, series và phân quyền (yêu cầu quyền 'posts').",
    input_schema={
        "type": "object",
        "properties": {
            "post_id": {"type": "integer"},
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "slug": {"type": "string"},
            "excerpt": {"type": "string"},
            "excerpt_en": {"type": "string"},
            "content": {"type": "string"},
            "content_en": {"type": "string"},
            "content_type": {"type": "string", "enum": ["markdown", "richtext"]},
            "cover_image": {"type": "string"},
            "status": {"type": "string", "enum": ["draft", "published"]},
            "is_pinned": {"type": "boolean"},
            "visibility": {"type": "string", "enum": list(VALID_VISIBILITIES)},
            "author_id": {"type": "integer"},
            "tags": {},
            "lang": {"type": "string", "enum": ["vi", "en"]},
            "translation_group_id": {"type": "string"},
            "series_id": {"type": ["integer", "null"]},
            "order_index": {"type": "integer"},
            "allowed_user_ids": {"type": "array", "items": {"type": "integer"}},
            "allowed_roles": {"type": "array", "items": {"type": "string"}},
            "excluded_user_ids": {"type": "array", "items": {"type": "integer"}},
        },
        "required": ["post_id"],
    },
    perm="posts",
)
def tool_update_post(args: dict, user: User):
    post = _require_entity(Post, args.get("post_id"), "post")
    old_visibility = post.visibility or "public"
    old_series_id = post.series_id

    _apply_optional_fields(
        post,
        args,
        text_fields=("title", "title_en", "excerpt", "excerpt_en", "cover_image", "lang"),
    )
    if "slug" in args and str(args["slug"] or "").strip():
        new_slug = generate_slug(str(args["slug"]).strip())
        if new_slug and new_slug != post.slug:
            existing = Post.query.filter_by(slug=new_slug).first()
            if existing and existing.id != post.id:
                raise ValueError("Slug already exists.")
            post.slug = new_slug

    if "content_type" in args and args["content_type"] is not None:
        if args["content_type"] not in ("markdown", "richtext"):
            raise ValueError("'content_type' must be 'markdown' or 'richtext'.")
        post.content_type = args["content_type"]

    if "content" in args and args["content"] is not None:
        raw = str(args["content"])
        post.content = sanitize_html(raw) if post.content_type == "richtext" else raw
    if "content_en" in args and args["content_en"] is not None:
        raw_en = str(args["content_en"])
        post.content_en = sanitize_html(raw_en) if post.content_type == "richtext" and raw_en else raw_en

    if "tags" in args:
        post.tags = _normalize_csv_or_list(args["tags"])
    if "translation_group_id" in args:
        post.translation_group_id = str(args["translation_group_id"] or "").strip() or None

    if "status" in args and args["status"] is not None:
        new_status = str(args["status"]).strip()
        if new_status not in ("draft", "published"):
            raise ValueError("'status' must be 'draft' or 'published'.")
        if post.status != "published" and new_status == "published":
            post.published_at = datetime.utcnow()
        post.status = new_status

    if "is_pinned" in args and args["is_pinned"] is not None:
        new_pinned = bool(args["is_pinned"])
        if new_pinned and not post.is_pinned:
            post.pinned_at = datetime.utcnow()
        elif not new_pinned:
            post.pinned_at = None
        post.is_pinned = new_pinned

    if "visibility" in args and args["visibility"] is not None:
        new_vis = str(args["visibility"]).strip()
        if new_vis not in VALID_VISIBILITIES:
            raise ValueError(f"'visibility' must be one of {list(VALID_VISIBILITIES)}.")
        post.visibility = new_vis

    if "author_id" in args and args["author_id"] is not None:
        post.author_id = _require_entity(User, args["author_id"], "author", exclude_soft_deleted=True).id

    series_changed = False
    if "series_id" in args:
        series_changed = True
        if args["series_id"] is None:
            post.series_id = None
        else:
            post.series_id = _require_entity(Series, args["series_id"], "series").id

    order_changed = False
    if "order_index" in args and args["order_index"] is not None:
        order_changed = True
        post.order_index = _parse_int(args["order_index"], "order_index")

    if series_changed:
        _sync_post_series_item(post, old_series_id, post.series_id)
    elif order_changed and post.series_id:
        existing_si = SeriesItem.query.filter_by(series_id=post.series_id, item_type="post", item_id=post.id).first()
        if existing_si and post.order_index > 0:
            existing_si.position = post.order_index
        else:
            _sync_post_series_item(post, old_series_id, post.series_id)

    added_u, removed_u, added_ex, removed_ex = _sync_post_access_rules(post, args, user.id, is_create=False)
    db.session.commit()

    perm_changed = old_visibility != post.visibility or added_u or removed_u or added_ex or removed_ex
    _safe_audit(
        action="Thay đổi phân quyền bài viết qua MCP" if perm_changed else "Cập nhật bài viết qua MCP",
        feature="Phân quyền bài viết" if perm_changed else "Quản lý bài viết",
        user=user,
        target_type="post",
        target_id=str(post.id),
        target_name=post.title,
        details={
            "visibility": [old_visibility, post.visibility],
            "added_users": added_u,
            "removed_users": removed_u,
            "added_excluded_users": added_ex,
            "removed_excluded_users": removed_ex,
        },
    )
    return post.to_dict(include_content=True, include_access=True)


@_register_tool(
    name="delete_post",
    description="Xóa một bài viết và dọn sạch các bản ghi liên quan (yêu cầu quyền 'posts').",
    input_schema={
        "type": "object",
        "properties": {"post_id": {"type": "integer"}},
        "required": ["post_id"],
    },
    perm="posts",
)
def tool_delete_post(args: dict, user: User):
    post = _require_entity(Post, args.get("post_id"), "post")
    post_id, post_title = post.id, post.title
    _clean_post_fks(post_id)
    db.session.delete(post)
    db.session.commit()
    _safe_audit(
        action="Xóa bài viết qua MCP",
        feature="Quản lý bài viết",
        user=user,
        target_type="post",
        target_id=str(post_id),
        target_name=post_title,
    )
    return {"deleted": True, "post_id": post_id}


@_register_tool(
    name="create_post_translation",
    description="Tạo bản nháp dịch thuật liên kết với bài viết gốc (yêu cầu quyền 'posts').",
    input_schema={
        "type": "object",
        "properties": {
            "post_id": {"type": "integer"},
            "target_language": {"type": "string", "enum": ["vi", "en"]},
        },
        "required": ["post_id"],
    },
    perm="posts",
)
def tool_create_post_translation(args: dict, user: User):
    source = _require_entity(Post, args.get("post_id"), "post")
    target_language = str(args.get("target_language") or "").strip().lower()
    if not target_language:
        target_language = "en" if source.lang == "vi" else "vi"
    if not source.translation_group_id:
        source.translation_group_id = str(uuid.uuid4())

    slug = _unique_slug(Post, f"{source.slug}-{target_language}", fallback="post")
    translated = Post(
        author_id=source.author_id,
        series_id=None,
        order_index=0,
        lang=target_language,
        translation_group_id=source.translation_group_id,
        title=source.title,
        slug=slug,
        excerpt=source.excerpt,
        content=source.content,
        content_type=source.content_type,
        cover_image=source.cover_image,
        status="draft",
        visibility=source.visibility,
        tags=source.tags,
    )
    db.session.add(translated)
    db.session.commit()
    _safe_audit(
        action=f"Tạo bản dịch [{target_language.upper()}] cho bài viết qua MCP",
        feature="Quản lý bài viết",
        user=user,
        target_type="post",
        target_id=str(translated.id),
        target_name=translated.title,
    )
    return translated.to_dict(include_content=True, include_access=True)


@_register_tool(
    name="generate_post_preview_token",
    description="Sinh token xem trước tạm thời (15 phút) cho bài nháp hoặc bài riêng tư (yêu cầu quyền 'posts').",
    input_schema={
        "type": "object",
        "properties": {"post_identifier": {"type": "string"}},
        "required": ["post_identifier"],
    },
    perm="posts",
)
def tool_generate_post_preview_token(args: dict, user: User):
    ident = str(args.get("post_identifier") or "").strip()
    if not ident:
        raise ValueError("'post_identifier' is required.")
    post = Post.query.get(int(ident)) if ident.isdigit() else Post.query.filter_by(slug=ident).first()
    if not post:
        raise ValueError("Post not found.")
    token = generate_preview_token(post.id)
    return {
        "post_id": post.id,
        "slug": post.slug,
        "token": token,
        "preview_token": token,
        "preview_url": f"/blog/{post.slug}?preview={token}",
    }


@_register_tool(
    name="create_series",
    description="Tạo chuỗi bài học (Series) mới (yêu cầu quyền 'series').",
    input_schema={
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "slug": {"type": "string"},
            "description": {"type": "string"},
            "description_en": {"type": "string"},
            "cover_image": {"type": "string"},
            "level": {"type": "string", "default": "beginner"},
            "status": {"type": "string", "default": "updating"},
            "is_published": {"type": "boolean", "default": True},
            "upcoming_lessons": {"type": "array", "items": {}},
        },
        "required": ["title"],
    },
    perm="series",
)
def tool_create_series(args: dict, user: User):
    title = str(args.get("title") or "").strip()
    if not title:
        raise ValueError("'title' is required.")
    slug = _unique_slug(Series, (args.get("slug") or "").strip() or title, fallback="series")
    upcoming = args.get("upcoming_lessons")
    series = Series(
        title=title,
        title_en=str(args.get("title_en") or "").strip(),
        slug=slug,
        description=str(args.get("description") or "").strip(),
        description_en=str(args.get("description_en") or "").strip(),
        cover_image=str(args.get("cover_image") or "").strip(),
        level=str(args.get("level") or "beginner").strip() or "beginner",
        status=str(args.get("status") or "updating").strip() or "updating",
        is_published=bool(args.get("is_published", True)),
        upcoming_lessons=json.dumps(upcoming, ensure_ascii=False) if isinstance(upcoming, list) else "[]",
    )
    db.session.add(series)
    db.session.commit()
    _safe_audit("Tạo Series mới qua MCP", "Quản lý Series", user, "series", str(series.id), series.title)
    return series.to_dict(include_items=True, current_user=user)


@_register_tool(
    name="update_series",
    description="Cập nhật thông tin Series (yêu cầu quyền 'series').",
    input_schema={
        "type": "object",
        "properties": {
            "series_id": {"type": "integer"},
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "slug": {"type": "string"},
            "description": {"type": "string"},
            "description_en": {"type": "string"},
            "cover_image": {"type": "string"},
            "level": {"type": "string"},
            "status": {"type": "string"},
            "is_published": {"type": "boolean"},
            "upcoming_lessons": {"type": "array", "items": {}},
        },
        "required": ["series_id"],
    },
    perm="series",
)
def tool_update_series(args: dict, user: User):
    series = _require_entity(Series, args.get("series_id"), "series")
    _apply_optional_fields(
        series,
        args,
        text_fields=("title", "title_en", "description", "description_en", "cover_image", "level", "status"),
        bool_fields=("is_published",),
    )
    if "upcoming_lessons" in args:
        upcoming = args["upcoming_lessons"]
        series.upcoming_lessons = json.dumps(upcoming, ensure_ascii=False) if isinstance(upcoming, list) else "[]"
    if "slug" in args and str(args["slug"] or "").strip():
        new_slug = generate_slug(str(args["slug"]).strip())
        if new_slug and new_slug != series.slug:
            existing = Series.query.filter_by(slug=new_slug).first()
            if existing and existing.id != series.id:
                raise ValueError("Series slug already exists.")
            series.slug = new_slug
    db.session.commit()
    _safe_audit("Cập nhật Series qua MCP", "Quản lý Series", user, "series", str(series.id), series.title)
    return series.to_dict(include_items=True, current_user=user)


@_register_tool(
    name="delete_series",
    description="Xóa Series và gỡ liên kết bài viết/video + tiến độ học tập (yêu cầu quyền 'series').",
    input_schema={
        "type": "object",
        "properties": {"series_id": {"type": "integer"}},
        "required": ["series_id"],
    },
    perm="series",
)
def tool_delete_series(args: dict, user: User):
    series = _require_entity(Series, args.get("series_id"), "series")
    series_id, title = series.id, series.title
    for post in series.posts:
        post.series_id = None
        post.order_index = 0
    for video in series.videos:
        video.series_id = None
        video.order_index = 0
    SeriesProgress.query.filter_by(series_id=series_id).delete()
    db.session.delete(series)
    db.session.commit()
    _safe_audit("Xóa Series qua MCP", "Quản lý Series", user, "series", str(series_id), title)
    return {"deleted": True, "series_id": series_id}


@_register_tool(
    name="add_series_item",
    description="Thêm bài viết, video hoặc placeholder vào Series (yêu cầu quyền 'series').",
    input_schema={
        "type": "object",
        "properties": {
            "series_id": {"type": "integer"},
            "item_type": {"type": "string", "enum": ["post", "video", "placeholder"], "default": "post"},
            "item_id": {"type": "integer"},
            "title_override": {"type": "string"},
            "section_title": {"type": "string"},
            "duration": {"type": "string"},
            "note": {"type": "string"},
        },
        "required": ["series_id"],
    },
    perm="series",
)
def tool_add_series_item(args: dict, user: User):
    series = _require_entity(Series, args.get("series_id"), "series")
    item_type = str(args.get("item_type") or "post").strip()
    if item_type not in ("post", "video", "placeholder"):
        raise ValueError("'item_type' must be 'post', 'video', or 'placeholder'.")

    item_id = _parse_int(args["item_id"], "item_id") if args.get("item_id") is not None else None
    target_obj = None
    if item_type in ("post", "video"):
        if item_id is None:
            raise ValueError(f"'item_id' is required for item_type='{item_type}'.")
        target_obj = _require_entity(Post if item_type == "post" else Video, item_id, item_type)
        if SeriesItem.query.filter_by(series_id=series.id, item_type=item_type, item_id=item_id).first():
            raise ValueError("Mục này đã tồn tại trong chuỗi bài học.")

    max_pos = db.session.query(db.func.max(SeriesItem.position)).filter_by(series_id=series.id).scalar() or 0
    new_pos = max_pos + 1
    db.session.add(
        SeriesItem(
            series_id=series.id,
            item_type=item_type,
            item_id=item_id,
            position=new_pos,
            section_title=str(args.get("section_title") or "").strip(),
            title_override=str(args.get("title_override") or "").strip(),
            note=str(args.get("note") or "").strip(),
            duration=str(args.get("duration") or "").strip(),
        )
    )
    if target_obj is not None:
        target_obj.series_id = series.id
        target_obj.order_index = new_pos
    db.session.commit()
    return series.to_dict(include_items=True, current_user=user)


@_register_tool(
    name="reorder_series_items",
    description="Sắp xếp lại thứ tự các mục trong Series (yêu cầu quyền 'series').",
    input_schema={
        "type": "object",
        "properties": {
            "series_id": {"type": "integer"},
            "items": {"type": "array", "items": {}, "description": "Danh sách ID hoặc {id, section_title}"},
        },
        "required": ["series_id", "items"],
    },
    perm="series",
)
def tool_reorder_series_items(args: dict, user: User):
    series = _require_entity(Series, args.get("series_id"), "series")
    items = args.get("items")
    if not isinstance(items, list):
        raise ValueError("'items' must be a list.")

    for idx, entry in enumerate(items, start=1):
        si_id = entry.get("id") if isinstance(entry, dict) else entry
        if si_id is None:
            continue
        db_item = SeriesItem.query.filter_by(id=_parse_int(si_id, "items.id"), series_id=series.id).first()
        if not db_item:
            continue
        db_item.position = idx
        if isinstance(entry, dict) and "section_title" in entry:
            db_item.section_title = str(entry["section_title"] or "").strip()
        if db_item.item_type == "post" and db_item.item_id:
            post = Post.query.get(db_item.item_id)
            if post:
                post.order_index = idx
        elif db_item.item_type == "video" and db_item.item_id:
            video = Video.query.get(db_item.item_id)
            if video:
                video.order_index = idx
    db.session.commit()
    return series.to_dict(include_items=True, current_user=user)


@_register_tool(
    name="remove_series_item",
    description="Gỡ một mục khỏi Series mà không xóa bài viết/video gốc (yêu cầu quyền 'series').",
    input_schema={
        "type": "object",
        "properties": {
            "series_id": {"type": "integer"},
            "series_item_id": {"type": "integer"},
        },
        "required": ["series_id", "series_item_id"],
    },
    perm="series",
)
def tool_remove_series_item(args: dict, user: User):
    series = _require_entity(Series, args.get("series_id"), "series")
    si_id = _parse_int(args.get("series_item_id"), "series_item_id")
    item = SeriesItem.query.filter_by(id=si_id, series_id=series.id).first()
    if not item:
        raise ValueError("Mục không tồn tại trong series này.")
    if item.item_type == "post" and item.item_id:
        post = Post.query.get(item.item_id)
        if post and post.series_id == series.id:
            post.series_id = None
            post.order_index = 0
    elif item.item_type == "video" and item.item_id:
        video = Video.query.get(item.item_id)
        if video and video.series_id == series.id:
            video.series_id = None
            video.order_index = 0
    db.session.delete(item)
    db.session.flush()
    remaining = SeriesItem.query.filter_by(series_id=series.id).order_by(SeriesItem.position.asc()).all()
    for idx, rem in enumerate(remaining, start=1):
        rem.position = idx
    db.session.commit()
    return series.to_dict(include_items=True, current_user=user)


@_register_tool(
    name="create_video",
    description="Thêm Video Showcase mới song ngữ (yêu cầu quyền 'videos').",
    input_schema={
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "video_url": {"type": "string"},
            "slug": {"type": "string"},
            "description": {"type": "string"},
            "description_en": {"type": "string"},
            "content_en": {"type": "string"},
            "platform": {"type": "string", "default": "youtube"},
            "thumbnail_url": {"type": "string"},
            "duration": {"type": "string"},
            "status": {"type": "string", "enum": ["published", "draft"], "default": "published"},
            "language": {"type": "string", "default": "vi"},
            "featured": {"type": "boolean", "default": False},
            "chapters": {"type": "array", "items": {}},
            "related_post_id": {"type": "integer"},
            "category": {"type": "string", "default": "Lập trình"},
            "series_id": {"type": "integer"},
            "order_index": {"type": "integer", "default": 0},
            "sort_order": {"type": "integer", "default": 0},
        },
        "required": ["title", "video_url"],
    },
    perm="videos",
)
def tool_create_video(args: dict, user: User):
    title = str(args.get("title") or "").strip()
    video_url = str(args.get("video_url") or "").strip()
    if not title or not video_url:
        raise ValueError("Both 'title' and 'video_url' are required.")

    series_id = _require_entity(Series, args["series_id"], "series").id if args.get("series_id") is not None else None
    related_post_id = _require_entity(Post, args["related_post_id"], "post").id if args.get("related_post_id") is not None else None
    chapters = args.get("chapters")
    video = Video(
        slug=_unique_slug(Video, (args.get("slug") or "").strip() or title, fallback="video"),
        title=title,
        title_en=str(args.get("title_en") or "").strip(),
        description=str(args.get("description") or "").strip(),
        description_en=str(args.get("description_en") or "").strip(),
        content_en=str(args.get("content_en") or "").strip(),
        platform=str(args.get("platform") or "youtube").strip() or "youtube",
        video_url=video_url,
        thumbnail_url=str(args.get("thumbnail_url") or "").strip(),
        duration=str(args.get("duration") or "").strip(),
        status=str(args.get("status") or "published").strip() or "published",
        language=str(args.get("language") or "vi").strip() or "vi",
        featured=bool(args.get("featured", False)),
        chapters_json=json.dumps(chapters, ensure_ascii=False) if isinstance(chapters, list) else "[]",
        related_post_id=related_post_id,
        category=str(args.get("category") or "Lập trình").strip() or "Lập trình",
        series_id=series_id,
        order_index=_parse_int(args.get("order_index", 0), "order_index"),
        sort_order=_parse_int(args.get("sort_order", 0), "sort_order"),
    )
    db.session.add(video)
    db.session.commit()
    _safe_audit("Tạo Video mới qua MCP", "Quản lý Video", user, "video", str(video.id), video.title)
    return video.to_dict()


@_register_tool(
    name="update_video",
    description="Cập nhật thông tin Video Showcase (yêu cầu quyền 'videos').",
    input_schema={
        "type": "object",
        "properties": {
            "video_id": {"type": "integer"},
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "video_url": {"type": "string"},
            "slug": {"type": "string"},
            "description": {"type": "string"},
            "description_en": {"type": "string"},
            "content_en": {"type": "string"},
            "platform": {"type": "string"},
            "thumbnail_url": {"type": "string"},
            "duration": {"type": "string"},
            "status": {"type": "string", "enum": ["published", "draft"]},
            "language": {"type": "string"},
            "featured": {"type": "boolean"},
            "chapters": {"type": "array", "items": {}},
            "related_post_id": {"type": ["integer", "null"]},
            "category": {"type": "string"},
            "series_id": {"type": ["integer", "null"]},
            "order_index": {"type": "integer"},
            "sort_order": {"type": "integer"},
        },
        "required": ["video_id"],
    },
    perm="videos",
)
def tool_update_video(args: dict, user: User):
    video = _require_entity(Video, args.get("video_id"), "video")
    _apply_optional_fields(
        video,
        args,
        text_fields=(
            "title",
            "title_en",
            "description",
            "description_en",
            "content_en",
            "platform",
            "video_url",
            "thumbnail_url",
            "duration",
            "status",
            "language",
            "category",
        ),
        bool_fields=("featured",),
        int_fields=("order_index", "sort_order"),
    )
    if "slug" in args and str(args["slug"] or "").strip():
        new_slug = str(args["slug"]).strip()
        if new_slug != video.slug:
            existing = Video.query.filter_by(slug=new_slug).first()
            if existing and existing.id != video.id:
                raise ValueError("Slug already exists.")
            video.slug = new_slug
    if "chapters" in args:
        video.chapters_json = json.dumps(args["chapters"], ensure_ascii=False) if isinstance(args["chapters"], list) else "[]"
    if "series_id" in args:
        video.series_id = None if args["series_id"] is None else _require_entity(Series, args["series_id"], "series").id
    if "related_post_id" in args:
        video.related_post_id = None if args["related_post_id"] is None else _require_entity(Post, args["related_post_id"], "post").id
    db.session.commit()
    _safe_audit("Cập nhật Video qua MCP", "Quản lý Video", user, "video", str(video.id), video.title)
    return video.to_dict()


@_register_tool(
    name="delete_video",
    description="Xóa Video Showcase và gỡ khỏi mọi Series liên quan (yêu cầu quyền 'videos').",
    input_schema={
        "type": "object",
        "properties": {"video_id": {"type": "integer"}},
        "required": ["video_id"],
    },
    perm="videos",
)
def tool_delete_video(args: dict, user: User):
    video = _require_entity(Video, args.get("video_id"), "video")
    video_id, title = video.id, video.title
    SeriesItem.query.filter_by(item_type="video", item_id=video_id).delete()
    db.session.delete(video)
    db.session.commit()
    _safe_audit("Xóa Video qua MCP", "Quản lý Video", user, "video", str(video_id), title)
    return {"deleted": True, "video_id": video_id}


@_register_tool(
    name="create_album",
    description="Tạo Album ảnh mới song ngữ (yêu cầu quyền 'albums').",
    input_schema={
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "slug": {"type": "string"},
            "description": {"type": "string"},
            "description_en": {"type": "string"},
            "cover_image": {"type": "string"},
        },
        "required": ["title"],
    },
    perm="albums",
)
def tool_create_album(args: dict, user: User):
    title = str(args.get("title") or "").strip()
    if not title:
        raise ValueError("'title' is required.")
    album = Album(
        title=title,
        title_en=str(args.get("title_en") or "").strip(),
        slug=_unique_slug(Album, (args.get("slug") or "").strip() or title, fallback="album"),
        description=str(args.get("description") or "").strip(),
        description_en=str(args.get("description_en") or "").strip(),
        cover_image=str(args.get("cover_image") or "").strip(),
    )
    db.session.add(album)
    db.session.commit()
    _safe_audit("Tạo Album mới qua MCP", "Quản lý Album", user, "album", str(album.id), album.title)
    return album.to_dict(include_photos=False)


@_register_tool(
    name="update_album",
    description="Cập nhật Album ảnh (yêu cầu quyền 'albums').",
    input_schema={
        "type": "object",
        "properties": {
            "album_id": {"type": "integer"},
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "slug": {"type": "string"},
            "description": {"type": "string"},
            "description_en": {"type": "string"},
            "cover_image": {"type": "string"},
        },
        "required": ["album_id"],
    },
    perm="albums",
)
def tool_update_album(args: dict, user: User):
    album = _require_entity(Album, args.get("album_id"), "album")
    _apply_optional_fields(
        album,
        args,
        text_fields=("title", "title_en", "description", "description_en", "cover_image"),
    )
    if "slug" in args and str(args["slug"] or "").strip():
        new_slug = generate_slug(str(args["slug"]).strip())
        if new_slug and new_slug != album.slug:
            existing = Album.query.filter_by(slug=new_slug).first()
            if existing and existing.id != album.id:
                raise ValueError("Album slug already exists.")
            album.slug = new_slug
    db.session.commit()
    _safe_audit("Cập nhật Album qua MCP", "Quản lý Album", user, "album", str(album.id), album.title)
    return album.to_dict(include_photos=False)


@_register_tool(
    name="delete_album",
    description="Xóa Album ảnh (yêu cầu quyền 'albums').",
    input_schema={
        "type": "object",
        "properties": {"album_id": {"type": "integer"}},
        "required": ["album_id"],
    },
    perm="albums",
)
def tool_delete_album(args: dict, user: User):
    album = _require_entity(Album, args.get("album_id"), "album")
    album_id, title = album.id, album.title
    db.session.delete(album)
    db.session.commit()
    _safe_audit("Xóa Album qua MCP", "Quản lý Album", user, "album", str(album_id), title)
    return {"deleted": True, "album_id": album_id}


@_register_tool(
    name="delete_photo",
    description="Xóa một ảnh khỏi Album (yêu cầu quyền 'albums').",
    input_schema={
        "type": "object",
        "properties": {"photo_id": {"type": "integer"}},
        "required": ["photo_id"],
    },
    perm="albums",
)
def tool_delete_photo(args: dict, user: User):
    photo = _require_entity(AlbumPhoto, args.get("photo_id"), "photo")
    photo_id = photo.id
    db.session.delete(photo)
    db.session.commit()
    _safe_audit("Xóa ảnh Album qua MCP", "Quản lý Album", user, "album_photo", str(photo_id), str(photo_id))
    return {"deleted": True, "photo_id": photo_id}


@_register_tool(
    name="upload_media",
    description=(
        "Tải ảnh hoặc tệp lên Cloudinary CDN / thư viện Media từ dữ liệu base64 "
        "(yêu cầu quyền 'media'). Dùng cho PNG/JPG/WEBP/GIF/SVG hoặc tài liệu PDF/ZIP/Office tối đa 15MB."
    ),
    input_schema={
        "type": "object",
        "properties": {
            "filename": {
                "type": "string",
                "description": "Tên file gốc kèm phần mở rộng, ví dụ: diagram.png",
            },
            "content_base64": {
                "type": "string",
                "description": "Nội dung file mã hóa base64 (hỗ trợ cả prefix data:image/png;base64,...).",
            },
            "folder": {
                "type": "string",
                "default": "allinoneblog",
                "description": "Thư mục lưu trên Cloudinary (mặc định: allinoneblog).",
            },
            "apply_watermark": {
                "type": "boolean",
                "default": False,
                "description": "Đóng dấu watermark lên ảnh nếu bật (chỉ áp dụng cho ảnh raster).",
            },
            "watermark_text": {
                "type": "string",
                "description": "Nội dung watermark tùy chỉnh khi apply_watermark=true.",
            },
        },
        "required": ["filename", "content_base64"],
    },
    perm="media",
)
def tool_upload_media(args: dict, user: User):
    raw_filename = (args.get("filename") or "").strip()
    filename = secure_filename(raw_filename)
    if not filename or "." not in filename:
        raise ValueError("filename must include a valid file extension (e.g. image.png).")

    ext = filename.rsplit(".", 1)[1].lower()
    allowed_raster = {"png", "jpg", "jpeg", "webp", "gif"}
    allowed_all = allowed_raster | {
        "svg", "pdf", "doc", "docx", "xls", "xlsx", "txt", "zip", "rar", "tar", "gz"
    }
    if ext not in allowed_all:
        raise ValueError(f"Unsupported file extension '.{ext}'.")

    raw_b64 = (args.get("content_base64") or "").strip()
    if not raw_b64:
        raise ValueError("content_base64 is required.")
    if "," in raw_b64 and raw_b64.lower().startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[1]
    raw_b64 = re.sub(r"\s+", "", raw_b64)

    try:
        file_bytes = base64.b64decode(raw_b64, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError("Invalid base64 payload in content_base64.")

    if not file_bytes:
        raise ValueError("Decoded file content is empty.")
    max_bytes = 15 * 1024 * 1024
    if len(file_bytes) > max_bytes:
        raise ValueError("File size exceeds the 15MB limit.")

    is_raster_image = ext in allowed_raster
    apply_watermark = bool(args.get("apply_watermark", False))
    watermark_text = (args.get("watermark_text") or "").strip() or None

    raw_folder = (args.get("folder") or "allinoneblog").strip()
    folder_parts = [p for p in re.split(r"[\\/]+", raw_folder) if p and p not in {".", ".."}]
    folder = "/".join(re.sub(r"[^A-Za-z0-9_-]", "", p) for p in folder_parts)
    folder = folder.strip("/") or "allinoneblog"

    if apply_watermark and is_raster_image:
        file_storage = FileStorage(
            stream=io.BytesIO(file_bytes),
            filename=filename,
            content_type=f"image/{'jpeg' if ext == 'jpg' else ext}",
        )
        file_url, wm_url, file_size = WatermarkService.process_and_save_image(
            file_storage, custom_text=watermark_text
        )
    else:
        upload_folder = current_app.config["UPLOAD_FOLDER"]
        os.makedirs(upload_folder, exist_ok=True)
        unique_name = f"mcp_{uuid.uuid4().hex[:12]}_{filename}"
        file_path = os.path.join(upload_folder, unique_name)
        with open(file_path, "wb") as f:
            f.write(file_bytes)
        file_size = len(file_bytes)
        file_url = f"/api/uploads/{unique_name}"
        wm_url = file_url

        if WatermarkService._is_cloudinary_configured():
            try:
                import cloudinary
                import cloudinary.uploader

                cloudinary.config(
                    cloud_name=current_app.config.get("CLOUDINARY_CLOUD_NAME"),
                    api_key=current_app.config.get("CLOUDINARY_API_KEY"),
                    api_secret=current_app.config.get("CLOUDINARY_API_SECRET"),
                    secure=True,
                )
                res = cloudinary.uploader.upload(
                    file_path,
                    folder=folder,
                    resource_type="raw" if ext == "pdf" else "auto",
                )
                cloud_url = res.get("secure_url")
                if cloud_url:
                    file_url = cloud_url
                    wm_url = cloud_url
                    if os.path.exists(file_path):
                        os.remove(file_path)
            except Exception as exc:
                current_app.logger.warning(
                    "MCP upload_media Cloudinary upload failed, falling back to local: %s", exc
                )

    media = Media(
        filename=filename,
        file_url=file_url,
        watermark_url=wm_url,
        file_type="image" if is_raster_image else "document",
        file_size=file_size,
    )
    db.session.add(media)
    db.session.commit()
    _safe_audit(
        "Tải lên Media qua MCP",
        "Quản lý Media",
        user,
        "media",
        str(media.id),
        f"{filename} ({file_size}B)",
    )
    data = media.to_dict()
    data["url"] = wm_url if (apply_watermark and wm_url) else file_url
    return data


@_register_tool(
    name="list_media",
    description="Liệt kê các tệp trong thư viện Media (yêu cầu quyền 'media').",
    input_schema={
        "type": "object",
        "properties": {
            "limit": {"type": "integer", "default": 20, "minimum": 1, "maximum": 50},
            "file_type": {"type": "string"},
        },
    },
    perm="media",
)
def tool_list_media(args: dict, user: User):
    limit = _clamp_limit(args.get("limit"), default=20, max_val=50)
    query = Media.query
    file_type = (args.get("file_type") or "").strip()
    if file_type:
        query = query.filter_by(file_type=file_type)
    return [m.to_dict() for m in query.order_by(Media.created_at.desc()).limit(limit).all()]


@_register_tool(
    name="delete_media",
    description="Xóa bản ghi Media và file vật lý cục bộ nếu có (yêu cầu quyền 'media').",
    input_schema={
        "type": "object",
        "properties": {"media_id": {"type": "integer"}},
        "required": ["media_id"],
    },
    perm="media",
)
def tool_delete_media(args: dict, user: User):
    media = _require_entity(Media, args.get("media_id"), "media")
    media_id, filename = media.id, media.filename
    upload_folder = current_app.config.get("UPLOAD_FOLDER", "")
    _unlink_local_upload(upload_folder, media.file_url)
    _unlink_local_upload(upload_folder, media.watermark_url)
    db.session.delete(media)
    db.session.commit()
    _safe_audit("Xóa Media qua MCP", "Quản lý Media", user, "media", str(media_id), filename)
    return {"deleted": True, "media_id": media_id}


@_register_tool(
    name="update_profile",
    description="Cập nhật hồ sơ Portfolio công khai song ngữ (yêu cầu quyền 'profile').",
    input_schema={
        "type": "object",
        "properties": {
            "full_name": {"type": "string"},
            "headline": {"type": "string"},
            "headline_en": {"type": "string"},
            "bio": {"type": "string"},
            "bio_en": {"type": "string"},
            "avatar_url": {"type": "string"},
            "resume_url": {"type": "string"},
            "live_status": {"type": "string"},
            "social_links": {"type": "object"},
            "skills": {"type": "array", "items": {}},
            "timeline": {"type": "array", "items": {}},
        },
    },
    perm="profile",
)
def tool_update_profile(args: dict, user: User):
    profile = Profile.query.first()
    if not profile:
        profile = Profile()
        db.session.add(profile)
    _apply_optional_fields(
        profile,
        args,
        text_fields=(
            "full_name",
            "headline",
            "headline_en",
            "bio",
            "bio_en",
            "avatar_url",
            "resume_url",
            "live_status",
        ),
    )
    for key, col in (("social_links", "social_links_json"), ("skills", "skills_json"), ("timeline", "timeline_json")):
        if key in args and args[key] is not None:
            setattr(profile, col, json.dumps(args[key], ensure_ascii=False))
    db.session.commit()
    _safe_audit("Cập nhật Portfolio Profile qua MCP", "Hồ sơ Portfolio", user, "profile", str(profile.id), profile.full_name)
    return profile.to_dict()


@_register_tool(
    name="create_project",
    description="Thêm dự án Portfolio mới song ngữ (yêu cầu quyền 'projects').",
    input_schema={
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "description": {"type": "string"},
            "description_en": {"type": "string"},
            "content_en": {"type": "string"},
            "image_url": {"type": "string"},
            "demo_link": {"type": "string"},
            "github_link": {"type": "string"},
            "show_demo": {"type": "boolean", "default": True},
            "show_github": {"type": "boolean", "default": True},
            "tech_stack": {},
            "is_featured": {"type": "boolean", "default": False},
            "sort_order": {"type": "integer", "default": 0},
        },
        "required": ["title"],
    },
    perm="projects",
)
def tool_create_project(args: dict, user: User):
    title = str(args.get("title") or "").strip()
    if not title:
        raise ValueError("'title' is required.")
    project = Project(
        title=title,
        title_en=str(args.get("title_en") or "").strip(),
        description=str(args.get("description") or "").strip(),
        description_en=str(args.get("description_en") or "").strip(),
        content_en=str(args.get("content_en") or "").strip(),
        image_url=str(args.get("image_url") or "").strip(),
        demo_link=str(args.get("demo_link") or "").strip(),
        github_link=str(args.get("github_link") or "").strip(),
        show_demo=bool(args.get("show_demo", True)),
        show_github=bool(args.get("show_github", True)),
        tech_stack=_normalize_csv_or_list(args.get("tech_stack")),
        is_featured=bool(args.get("is_featured", False)),
        sort_order=_parse_int(args.get("sort_order", 0), "sort_order"),
    )
    db.session.add(project)
    db.session.commit()
    _safe_audit("Tạo Project mới qua MCP", "Quản lý Project", user, "project", str(project.id), project.title)
    return project.to_dict(is_admin=True)


@_register_tool(
    name="update_project",
    description="Cập nhật dự án Portfolio (yêu cầu quyền 'projects').",
    input_schema={
        "type": "object",
        "properties": {
            "project_id": {"type": "integer"},
            "title": {"type": "string"},
            "title_en": {"type": "string"},
            "description": {"type": "string"},
            "description_en": {"type": "string"},
            "content_en": {"type": "string"},
            "image_url": {"type": "string"},
            "demo_link": {"type": "string"},
            "github_link": {"type": "string"},
            "show_demo": {"type": "boolean"},
            "show_github": {"type": "boolean"},
            "tech_stack": {},
            "is_featured": {"type": "boolean"},
            "sort_order": {"type": "integer"},
        },
        "required": ["project_id"],
    },
    perm="projects",
)
def tool_update_project(args: dict, user: User):
    project = _require_entity(Project, args.get("project_id"), "project")
    _apply_optional_fields(
        project,
        args,
        text_fields=("title", "title_en", "description", "description_en", "content_en", "image_url", "demo_link", "github_link"),
        bool_fields=("show_demo", "show_github", "is_featured"),
        int_fields=("sort_order",),
    )
    if "tech_stack" in args:
        project.tech_stack = _normalize_csv_or_list(args["tech_stack"])
    db.session.commit()
    _safe_audit("Cập nhật Project qua MCP", "Quản lý Project", user, "project", str(project.id), project.title)
    return project.to_dict(is_admin=True)


@_register_tool(
    name="delete_project",
    description="Xóa dự án Portfolio (yêu cầu quyền 'projects').",
    input_schema={
        "type": "object",
        "properties": {"project_id": {"type": "integer"}},
        "required": ["project_id"],
    },
    perm="projects",
)
def tool_delete_project(args: dict, user: User):
    project = _require_entity(Project, args.get("project_id"), "project")
    project_id, title = project.id, project.title
    db.session.delete(project)
    db.session.commit()
    _safe_audit("Xóa Project qua MCP", "Quản lý Project", user, "project", str(project_id), title)
    return {"deleted": True, "project_id": project_id}


@_register_tool(
    name="create_certificate",
    description="Thêm chứng chỉ mới (yêu cầu quyền 'certificates').",
    input_schema={
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "issuer": {"type": "string"},
            "issue_date": {"type": "string"},
            "credential_id": {"type": "string"},
            "credential_url": {"type": "string"},
            "image_url": {"type": "string"},
            "pdf_url": {"type": "string"},
            "description": {"type": "string"},
            "skills": {},
            "sort_order": {"type": "integer", "default": 0},
        },
        "required": ["title", "issuer"],
    },
    perm="certificates",
)
def tool_create_certificate(args: dict, user: User):
    title = str(args.get("title") or "").strip()
    issuer = str(args.get("issuer") or "").strip()
    if not title or not issuer:
        raise ValueError("Both 'title' and 'issuer' are required.")
    cert = Certificate(
        title=title,
        issuer=issuer,
        issue_date=str(args.get("issue_date") or "").strip(),
        credential_id=str(args.get("credential_id") or "").strip(),
        credential_url=str(args.get("credential_url") or "").strip(),
        image_url=str(args.get("image_url") or "").strip(),
        pdf_url=str(args.get("pdf_url") or "").strip(),
        description=str(args.get("description") or "").strip(),
        skills=_normalize_csv_or_list(args.get("skills")),
        sort_order=_parse_int(args.get("sort_order", 0), "sort_order"),
    )
    db.session.add(cert)
    db.session.commit()
    _safe_audit("Tạo Certificate mới qua MCP", "Quản lý Chứng chỉ", user, "certificate", str(cert.id), cert.title)
    return cert.to_dict()


@_register_tool(
    name="update_certificate",
    description="Cập nhật chứng chỉ (yêu cầu quyền 'certificates').",
    input_schema={
        "type": "object",
        "properties": {
            "cert_id": {"type": "integer"},
            "title": {"type": "string"},
            "issuer": {"type": "string"},
            "issue_date": {"type": "string"},
            "credential_id": {"type": "string"},
            "credential_url": {"type": "string"},
            "image_url": {"type": "string"},
            "pdf_url": {"type": "string"},
            "description": {"type": "string"},
            "skills": {},
            "sort_order": {"type": "integer"},
        },
        "required": ["cert_id"],
    },
    perm="certificates",
)
def tool_update_certificate(args: dict, user: User):
    cert = _require_entity(Certificate, args.get("cert_id"), "certificate")
    _apply_optional_fields(
        cert,
        args,
        text_fields=("title", "issuer", "issue_date", "credential_id", "credential_url", "image_url", "pdf_url", "description"),
        int_fields=("sort_order",),
    )
    if "skills" in args:
        cert.skills = _normalize_csv_or_list(args["skills"])
    db.session.commit()
    _safe_audit("Cập nhật Certificate qua MCP", "Quản lý Chứng chỉ", user, "certificate", str(cert.id), cert.title)
    return cert.to_dict()


@_register_tool(
    name="delete_certificate",
    description="Xóa chứng chỉ (yêu cầu quyền 'certificates').",
    input_schema={
        "type": "object",
        "properties": {"cert_id": {"type": "integer"}},
        "required": ["cert_id"],
    },
    perm="certificates",
)
def tool_delete_certificate(args: dict, user: User):
    cert = _require_entity(Certificate, args.get("cert_id"), "certificate")
    cert_id, title = cert.id, cert.title
    db.session.delete(cert)
    db.session.commit()
    _safe_audit("Xóa Certificate qua MCP", "Quản lý Chứng chỉ", user, "certificate", str(cert_id), title)
    return {"deleted": True, "cert_id": cert_id}


@_register_tool(
    name="list_messages",
    description="Xem danh sách tin nhắn liên hệ chưa xóa mềm (yêu cầu quyền 'messages').",
    input_schema={
        "type": "object",
        "properties": {
            "unread_only": {"type": "boolean", "default": False},
            "status": {"type": "string"},
            "category": {"type": "string"},
            "filter_type": {"type": "string", "enum": ["waiting_me", "waiting_user", "resolved", "starred", "unassigned"]},
            "q": {"type": "string"},
            "limit": {"type": "integer", "default": 50, "minimum": 1, "maximum": 50},
        },
    },
    perm="messages",
)
def tool_list_messages(args: dict, user: User):
    limit = _clamp_limit(args.get("limit"), default=50, max_val=50)
    query = Message.query.filter(Message.deleted_at == None)
    if args.get("unread_only"):
        query = query.filter(Message.is_read == False)

    filter_type = (args.get("filter_type") or "").strip()
    status = (args.get("status") or "").strip()
    if filter_type == "waiting_me":
        query = query.filter(Message.is_closed == False, Message.status.in_(["new", "read"]))
    elif filter_type == "waiting_user":
        query = query.filter(Message.is_closed == False, Message.status == "replied")
    elif filter_type == "resolved":
        query = query.filter(db.or_(Message.is_closed == True, Message.status == "closed"))
    elif filter_type == "starred":
        query = query.filter(Message.is_starred == True)
    elif filter_type == "unassigned":
        query = query.filter(Message.assigned_to == None)
    elif status and status != "all":
        if status == "unread":
            query = query.filter(Message.is_read == False)
        elif status == "read":
            query = query.filter(Message.is_read == True)
        elif status == "closed":
            query = query.filter(Message.is_closed == True)
        elif status in ("new", "replied", "spam", "archived"):
            query = query.filter(Message.status == status)

    category = (args.get("category") or "").strip()
    if category and category != "all":
        query = query.filter(Message.category == category)

    q = (args.get("q") or "").strip()
    if q:
        like = f"%{q}%"
        query = query.filter(
            Message.name.ilike(like)
            | Message.email.ilike(like)
            | Message.subject.ilike(like)
            | Message.message.ilike(like)
        )

    msgs = query.order_by(Message.is_starred.desc(), Message.created_at.desc(), Message.id.desc()).limit(limit).all()
    return [m.to_dict(is_admin=True) for m in msgs]


@_register_tool(
    name="reply_message",
    description="Phản hồi tin nhắn hoặc lưu ghi chú nội bộ (yêu cầu quyền 'messages').",
    input_schema={
        "type": "object",
        "properties": {
            "message_id": {"type": "integer"},
            "reply_content": {"type": "string"},
            "is_internal": {"type": "boolean", "default": False},
            "attachments": {"type": "array", "items": {}},
            "close_after_reply": {"type": "boolean", "default": False},
        },
        "required": ["message_id"],
    },
    perm="messages",
)
def tool_reply_message(args: dict, user: User):
    msg = _require_entity(Message, args.get("message_id"), "message", exclude_soft_deleted=True)
    reply_content = str(args.get("reply_content") or "").strip()
    is_internal = bool(args.get("is_internal", False))
    attachments = args.get("attachments") or []
    close_after_reply = bool(args.get("close_after_reply", False))
    if not isinstance(attachments, list):
        raise ValueError("'attachments' must be a list.")
    if not reply_content and not attachments:
        raise ValueError("Vui lòng nhập nội dung hoặc đính kèm tệp.")

    now = datetime.utcnow()
    db.session.add(
        MessageReply(
            message_id=msg.id,
            admin_id=user.id,
            sender_type="admin",
            is_internal=is_internal,
            attachments=json.dumps(attachments, ensure_ascii=False),
            reply_content=reply_content,
            sent_at=now,
        )
    )
    if not is_internal:
        msg.status = "closed" if close_after_reply else "replied"
        msg.replied_at = now
        msg.last_reply_at = now
        msg.is_read = True
        if close_after_reply:
            msg.is_closed = True
            msg.closed_at = now
        if msg.user_id:
            dedupe_k = f"contact_{msg.id}"
            existing = Notification.query.filter_by(user_id=msg.user_id, dedupe_key=dedupe_k, is_read=False).first()
            if existing:
                existing.message = f"Chủ đề: {msg.subject or 'Liên hệ'}\nPhản hồi mới: {reply_content[:100]}..."
                existing.created_at = now
            else:
                db.session.add(
                    Notification(
                        user_id=msg.user_id,
                        title="Quản trị viên đã phản hồi tin nhắn của bạn",
                        message=f"Chủ đề: {msg.subject or 'Liên hệ'}\nPhản hồi: {reply_content[:100]}...",
                        type="contact",
                        dedupe_key=dedupe_k,
                        link=f"/inbox?msgId={msg.id}",
                        is_read=False,
                    )
                )
    db.session.commit()
    _safe_notify_conversation(msg.id)
    return msg.to_dict(is_admin=True)


@_register_tool(
    name="update_message_status",
    description="Cập nhật trạng thái, gắn sao, phân công hoặc đóng/mở tin nhắn (yêu cầu quyền 'messages').",
    input_schema={
        "type": "object",
        "properties": {
            "message_id": {"type": "integer"},
            "is_read": {"type": "boolean"},
            "status": {"type": "string", "enum": list(VALID_MESSAGE_STATUSES)},
            "is_starred": {"type": "boolean"},
            "assigned_to": {"type": ["integer", "null"]},
            "is_closed": {"type": "boolean"},
            "user_can_reopen": {"type": "boolean"},
        },
        "required": ["message_id"],
    },
    perm="messages",
)
def tool_update_message_status(args: dict, user: User):
    msg = _require_entity(Message, args.get("message_id"), "message", exclude_soft_deleted=True)
    now = datetime.utcnow()
    if "is_read" in args and args["is_read"] is not None:
        msg.is_read = bool(args["is_read"])
        if msg.is_read:
            msg.read_at = now
            if msg.status == "new":
                msg.status = "read"
        else:
            msg.status = "new"
    if "status" in args and args["status"] is not None:
        new_status = str(args["status"]).strip()
        if new_status not in VALID_MESSAGE_STATUSES:
            raise ValueError(f"'status' must be one of {list(VALID_MESSAGE_STATUSES)}.")
        msg.status = new_status
        if new_status == "read":
            msg.is_read = True
            msg.read_at = now
        elif new_status == "closed":
            msg.is_closed = True
            msg.closed_at = now
    if "is_starred" in args and args["is_starred"] is not None:
        msg.is_starred = bool(args["is_starred"])
    if "assigned_to" in args:
        msg.assigned_to = None if args["assigned_to"] is None else _require_entity(User, args["assigned_to"], "user", exclude_soft_deleted=True).id
    if "is_closed" in args and args["is_closed"] is not None:
        msg.is_closed = bool(args["is_closed"])
        if msg.is_closed:
            msg.closed_at = now
            msg.status = "closed"
        else:
            msg.closed_at = None
            msg.status = "replied" if msg.replied_at else "read"
    if "user_can_reopen" in args and args["user_can_reopen"] is not None:
        msg.user_can_reopen = bool(args["user_can_reopen"])
    db.session.commit()
    return msg.to_dict(is_admin=True)


@_register_tool(
    name="delete_message",
    description="Xóa mềm một tin nhắn liên hệ (yêu cầu quyền 'messages').",
    input_schema={
        "type": "object",
        "properties": {"message_id": {"type": "integer"}},
        "required": ["message_id"],
    },
    perm="messages",
)
def tool_delete_message(args: dict, user: User):
    msg = _require_entity(Message, args.get("message_id"), "message", exclude_soft_deleted=True)
    msg.deleted_at = datetime.utcnow()
    db.session.commit()
    _safe_audit("Xóa mềm tin nhắn qua MCP", "Quản lý Tin nhắn", user, "message", str(msg.id), msg.subject or msg.name)
    return {"deleted": True, "message_id": msg.id}


@_register_tool(
    name="list_users",
    description="Xem danh sách người dùng hệ thống chưa bị xóa mềm (yêu cầu quyền 'users').",
    input_schema={
        "type": "object",
        "properties": {
            "q": {"type": "string"},
            "role": {"type": "string"},
            "status": {"type": "string", "enum": ["all", "active", "disabled"]},
        },
    },
    perm="users",
)
def tool_list_users(args: dict, user: User):
    query = User.query.filter_by(is_deleted=False)
    q = (args.get("q") or "").strip()
    if q:
        like = f"%{q}%"
        query = query.filter(User.username.ilike(like) | User.email.ilike(like) | User.display_name.ilike(like))
    role = (args.get("role") or "").strip()
    if role and role != "all":
        query = query.filter_by(role=role)
    status = (args.get("status") or "").strip()
    if status == "active":
        query = query.filter_by(is_active=True)
    elif status == "disabled":
        query = query.filter_by(is_active=False)
    return [u.to_dict() for u in query.order_by(User.created_at.desc()).all()]


@_register_tool(
    name="update_user_status",
    description="Kích hoạt hoặc vô hiệu hóa tài khoản người dùng (yêu cầu quyền 'users').",
    input_schema={
        "type": "object",
        "properties": {
            "user_id": {"type": "integer"},
            "active": {"type": "boolean"},
            "reason": {"type": "string"},
        },
        "required": ["user_id", "active"],
    },
    perm="users",
)
def tool_update_user_status(args: dict, user: User):
    target = _require_entity(User, args.get("user_id"), "user", exclude_soft_deleted=True)
    if target.id == user.id:
        raise PermissionError("Bạn không thể tự vô hiệu hóa tài khoản của chính mình.")
    if target.role == "admin" and user.role != "admin":
        raise PermissionError("Chỉ Admin mới có quyền thay đổi trạng thái của Admin khác.")

    active = bool(args.get("active"))
    reason = str(args.get("reason") or "").strip()
    if not active:
        _ensure_not_last_active_admin(target, "Không thể vô hiệu hóa Quản trị viên duy nhất đang hoạt động.")

    old_active = target.is_active
    target.is_active = active
    if not active:
        target.disabled_reason = reason or "Vô hiệu hóa bởi Quản trị viên"
        target.disabled_by = user.username
        target.disabled_at = datetime.utcnow()
        target.token_version = (target.token_version or 1) + 1
        action = f"Vô hiệu hóa tài khoản @{target.username} qua MCP"
    else:
        target.disabled_reason = ""
        target.disabled_by = ""
        target.disabled_at = None
        target.failed_login_attempts = 0
        target.locked_until = None
        action = f"Mở khóa tài khoản @{target.username} qua MCP"

    db.session.commit()
    _safe_audit(
        action=action,
        feature="Quản trị người dùng",
        user=user,
        target_type="user",
        target_id=str(target.id),
        target_name=target.username,
        details={"old_active": old_active, "new_active": active, "reason": reason},
    )
    return target.to_dict()


@_register_tool(
    name="update_user_permissions",
    description="Thay đổi vai trò và danh sách quyền chi tiết của người dùng (chỉ Admin toàn quyền).",
    input_schema={
        "type": "object",
        "properties": {
            "user_id": {"type": "integer"},
            "role": {"type": "string", "enum": ["admin", "user"]},
            "permissions": {"type": "array", "items": {"type": "string"}},
        },
        "required": ["user_id"],
    },
    perm="users",
    admin_only=True,
)
def tool_update_user_permissions(args: dict, user: User):
    if user.role != "admin":
        raise PermissionError("Chỉ Admin toàn quyền mới có thể thay đổi vai trò và phân quyền.")
    target = _require_entity(User, args.get("user_id"), "user", exclude_soft_deleted=True)

    new_role = str(args.get("role") or target.role).strip().lower()
    if new_role not in ("admin", "user"):
        raise ValueError("Vai trò không hợp lệ. Chỉ chấp nhận 'admin' hoặc 'user'.")
    if target.id == user.id and new_role != "admin":
        raise PermissionError("Bạn không thể tự hạ quyền Quản trị viên của chính mình.")
    if target.role == "admin" and new_role != "admin":
        _ensure_not_last_active_admin(target, "Hệ thống phải có ít nhất một Quản trị viên đang hoạt động.")

    old_role = target.role
    old_perms = target.get_permissions()
    target.role = new_role

    if "permissions" in args and args["permissions"] is not None:
        if not isinstance(args["permissions"], list):
            raise ValueError("'permissions' must be a list of permission keys.")
        invalid = [p for p in args["permissions"] if str(p).strip() not in ALL_ADMIN_PERMISSIONS]
        if invalid:
            raise ValueError(f"Invalid permissions: {invalid}")
        target.set_permissions(args["permissions"])

    if old_role != target.role or old_perms != target.get_permissions():
        target.token_version = (target.token_version or 1) + 1

    db.session.commit()
    _safe_audit(
        action=f"Cập nhật phân quyền @{target.username} qua MCP",
        feature="Quản trị người dùng",
        user=user,
        target_type="user",
        target_id=str(target.id),
        target_name=target.username,
        details={"role": [old_role, target.role], "permissions": target.get_permissions()},
    )
    return target.to_dict()


@_register_tool(
    name="list_audit_logs",
    description="Xem nhật ký hoạt động hệ thống (yêu cầu quyền 'audit-logs').",
    input_schema={
        "type": "object",
        "properties": {
            "limit": {"type": "integer", "default": 20, "minimum": 1, "maximum": 50},
            "feature": {"type": "string"},
            "status": {"type": "string"},
            "q": {"type": "string"},
        },
    },
    perm="audit-logs",
)
def tool_list_audit_logs(args: dict, user: User):
    limit = _clamp_limit(args.get("limit"), default=20, max_val=50)
    query = AuditLog.query
    feature = (args.get("feature") or "").strip()
    if feature and feature != "all":
        query = query.filter_by(feature=feature)
    status = (args.get("status") or "").strip()
    if status and status != "all":
        query = query.filter_by(status=status)
    q = (args.get("q") or "").strip()
    if q:
        like = f"%{q}%"
        query = query.filter(
            AuditLog.username.ilike(like)
            | AuditLog.action.ilike(like)
            | AuditLog.ip_address.ilike(like)
            | AuditLog.failure_reason.ilike(like)
        )
    logs = query.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(limit).all()
    return [log.to_dict() for log in logs]


@_register_tool(
    name="get_audit_log_stats",
    description="Thống kê nhanh nhật ký hoạt động và tài khoản bị khóa (yêu cầu quyền 'audit-logs').",
    input_schema={"type": "object", "properties": {}},
    perm="audit-logs",
)
def tool_get_audit_log_stats(args: dict, user: User):
    return {
        "total_logs": AuditLog.query.count(),
        "failed_auth": AuditLog.query.filter_by(feature="Xác thực", status="failed").count(),
        "disabled_users": User.query.filter_by(is_active=False, is_deleted=False).count(),
    }


def _public_tool_schema(entry: dict) -> dict:
    return {
        "name": entry["name"],
        "description": entry["description"],
        "inputSchema": entry["inputSchema"],
    }


MCP_TOOLS = [_public_tool_schema(entry) for entry in _TOOL_REGISTRY.values()]


def _execute_tool(name: str, args: dict, user: User):
    entry = _TOOL_REGISTRY.get(name)
    if not entry:
        raise ValueError(f"Unknown tool: {name}")
    if not _user_can_access_tool(user, entry):
        if entry.get("admin_only") and user.role != "admin":
            raise PermissionError("Chỉ Admin toàn quyền mới có thể thực hiện thao tác này.")
        raise PermissionError(f"Token của bạn không có quyền '{entry['perm']}' hoặc Admin.")
    if not isinstance(args, dict):
        raise ValueError("Tool arguments must be a JSON object.")
    return entry["handler"](args, user)


# =====================================================================
# MCP HTTP JSON-RPC 2.0 ENDPOINTS
# =====================================================================


@mcp_bp.route("/mcp", methods=["GET"])
def mcp_info():
    """Thông tin endpoint MCP Server."""
    return jsonify({
        "name": "AllinOneBlog MCP Server",
        "protocolVersion": MCP_PROTOCOL_VERSION,
        "transport": "streamable-http",
        "tools_count": len(MCP_TOOLS),
    })


@mcp_bp.route("/mcp", methods=["POST"])
def mcp_handler():
    """Endpoint JSON-RPC 2.0 chuẩn Model Context Protocol (MCP)."""
    mcp_user = _authenticate_mcp_user()
    if not mcp_user:
        return (
            jsonify({
                "jsonrpc": "2.0",
                "error": {"code": -32001, "message": "Unauthorized: Invalid MCP API token"},
                "id": None,
            }),
            401,
        )

    raw_body = request.get_data(cache=True, as_text=True) or ""
    if raw_body.strip():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify({
                    "jsonrpc": "2.0",
                    "error": {"code": -32700, "message": "Parse error"},
                    "id": None,
                }),
                400,
            )
    else:
        payload = {}

    req_id = payload.get("id")
    method = payload.get("method", "")
    params = payload.get("params") if isinstance(payload.get("params"), dict) else {}

    if method == "initialize":
        return jsonify({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": MCP_PROTOCOL_VERSION,
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": {"name": "allinoneblog-mcp", "version": "2.0.0"},
            },
        })

    if method == "notifications/initialized":
        return ("", 204)

    if method == "ping":
        return jsonify({"jsonrpc": "2.0", "id": req_id, "result": {}})

    if method == "tools/list":
        allowed_tools = [
            _public_tool_schema(entry)
            for entry in _TOOL_REGISTRY.values()
            if _user_can_access_tool(mcp_user, entry)
        ]
        return jsonify({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {"tools": allowed_tools},
        })

    if method == "tools/call":
        tool_name = params.get("name", "")
        tool_args = params.get("arguments")
        if tool_args is None:
            tool_args = {}
        try:
            result_data = _execute_tool(tool_name, tool_args, mcp_user)
            return jsonify({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(result_data, ensure_ascii=False, indent=2)}],
                    "isError": False,
                },
            })
        except (PermissionError, ValueError) as exc:
            db.session.rollback()
            return jsonify({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": f"Error: {exc}"}],
                    "isError": True,
                },
            })
        except Exception:
            db.session.rollback()
            current_app.logger.exception("MCP tool '%s' execution failed", tool_name)
            return jsonify({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": "Error: Internal tool execution error"}],
                    "isError": True,
                },
            })

    return (
        jsonify({
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32601, "message": f"Method not found: {method}"},
        }),
        404,
    )


# =====================================================================
# ADMIN MCP TOKEN MANAGEMENT (full role == "admin" only)
# =====================================================================


def _require_full_admin_jwt():
    user, err = _get_jwt_user_or_error()
    if err:
        return None, err
    if user.role != "admin":
        return None, api_response(
            success=False,
            message="Chỉ Quản trị viên toàn quyền (Admin) mới có thể quản lý MCP Token hệ thống.",
            status_code=403,
        )
    return user, None


@mcp_bp.route("/api/admin/mcp-tokens", methods=["GET"])
@admin_required()
def list_mcp_tokens():
    """Liệt kê tất cả MCP API Tokens đang hoạt động (chỉ Admin toàn quyền)."""
    _, err = _require_full_admin_jwt()
    if err:
        return err
    tokens = McpToken.query.filter_by(is_active=True).order_by(McpToken.created_at.desc()).all()
    return api_response(success=True, data=[t.to_dict() for t in tokens])


@mcp_bp.route("/api/admin/mcp-tokens", methods=["POST"])
@admin_required()
def create_mcp_token():
    """Tạo MCP API Token mới (chỉ Admin toàn quyền, trả plaintext 1 lần)."""
    admin_user, err = _require_full_admin_jwt()
    if err:
        return err

    data = request.get_json(silent=True) or {}
    name = str(data.get("name") or "").strip()
    if not name:
        return api_response(success=False, message="Vui lòng nhập tên gợi nhớ cho Token.", status_code=400)
    if len(name) > MAX_TOKEN_NAME_LENGTH:
        return api_response(
            success=False,
            message=f"Tên Token không được vượt quá {MAX_TOKEN_NAME_LENGTH} ký tự.",
            status_code=400,
        )

    new_token, raw_token = _issue_mcp_token(admin_user, name)
    _safe_audit(
        action=f"Tạo MCP Token '{name}' ({new_token.token_prefix})",
        feature="MCP & API Tokens",
        user=admin_user,
        target_type="mcp_token",
        target_id=str(new_token.id),
        target_name=name,
    )

    result = new_token.to_dict()
    result["token"] = raw_token
    return api_response(
        success=True,
        data=result,
        message="Đã tạo MCP Token thành công! Hãy sao chép ngay vì token chỉ hiển thị 1 lần.",
        status_code=201,
    )


@mcp_bp.route("/api/admin/mcp-tokens/<int:token_id>", methods=["DELETE"])
@admin_required()
def revoke_mcp_token(token_id: int):
    """Thu hồi MCP Token (chỉ Admin toàn quyền)."""
    admin_user, err = _require_full_admin_jwt()
    if err:
        return err

    token_obj = McpToken.query.get(token_id)
    if not token_obj or not token_obj.is_active:
        return api_response(success=False, message="Token không tồn tại.", status_code=404)

    token_obj.is_active = False
    db.session.commit()
    _safe_audit(
        action=f"Thu hồi MCP Token '{token_obj.name}' ({token_obj.token_prefix})",
        feature="MCP & API Tokens",
        user=admin_user,
        target_type="mcp_token",
        target_id=str(token_obj.id),
        target_name=token_obj.name,
    )
    return api_response(success=True, message=f"Đã thu hồi token '{token_obj.name}'.")


# =====================================================================
# USER-LEVEL MCP TOKEN MANAGEMENT (inherits caller's role & permissions)
# =====================================================================


@mcp_bp.route("/api/user/mcp-tokens", methods=["GET"])
@jwt_required()
def list_my_mcp_tokens():
    """Liệt kê các MCP Token do chính user hiện tại tạo."""
    user, err = _get_jwt_user_or_error()
    if err:
        return err
    tokens = McpToken.query.filter_by(user_id=user.id, is_active=True).order_by(McpToken.created_at.desc()).all()
    return api_response(success=True, data=[t.to_dict() for t in tokens])


@mcp_bp.route("/api/user/mcp-tokens", methods=["POST"])
@jwt_required()
def create_my_mcp_token():
    """Tạo MCP Token mới kế thừa đúng role & permissions của user hiện tại."""
    user, err = _get_jwt_user_or_error()
    if err:
        return err

    data = request.get_json(silent=True) or {}
    name = str(data.get("name") or "").strip()
    if not name:
        return api_response(success=False, message="Vui lòng nhập tên gợi nhớ cho Token.", status_code=400)
    if len(name) > MAX_TOKEN_NAME_LENGTH:
        return api_response(
            success=False,
            message=f"Tên Token không được vượt quá {MAX_TOKEN_NAME_LENGTH} ký tự.",
            status_code=400,
        )

    new_token, raw_token = _issue_mcp_token(user, name)
    _safe_audit(
        action=f"Tạo MCP Token cá nhân '{name}' ({new_token.token_prefix})",
        feature="MCP & API Tokens",
        user=user,
        target_type="mcp_token",
        target_id=str(new_token.id),
        target_name=name,
    )

    result = new_token.to_dict()
    result["token"] = raw_token
    return api_response(
        success=True,
        data=result,
        message="Đã tạo MCP Token thành công!",
        status_code=201,
    )


@mcp_bp.route("/api/user/mcp-tokens/<int:token_id>", methods=["DELETE"])
@jwt_required()
def revoke_my_mcp_token(token_id: int):
    """Thu hồi MCP Token của chính user hiện tại."""
    user, err = _get_jwt_user_or_error()
    if err:
        return err

    token_obj = McpToken.query.filter_by(id=token_id, user_id=user.id, is_active=True).first()
    if not token_obj:
        return api_response(success=False, message="Token không tồn tại.", status_code=404)

    token_obj.is_active = False
    db.session.commit()
    _safe_audit(
        action=f"Thu hồi MCP Token cá nhân '{token_obj.name}' ({token_obj.token_prefix})",
        feature="MCP & API Tokens",
        user=user,
        target_type="mcp_token",
        target_id=str(token_obj.id),
        target_name=token_obj.name,
    )
    return api_response(success=True, message=f"Đã thu hồi token '{token_obj.name}'.")
