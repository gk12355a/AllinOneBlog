import os
import hashlib
import secrets
from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity, get_jwt
from app.extensions import db
from app.models import Post, Series, Project, Certificate, User, Message, McpToken
from app.services.audit_service import AuditService
from app.utils.helpers import generate_slug, admin_required, api_response

mcp_bp = Blueprint("mcp", __name__)

MCP_PROTOCOL_VERSION = "2024-11-05"


def _check_mcp_auth():
    """Xác thực Bearer Token / X-API-Key cho MCP Server (ưu tiên McpToken trong DB, fallback .env)."""
    auth_header = request.headers.get("Authorization", "")
    api_key_header = request.headers.get("X-API-Key", "")
    token = ""
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
    elif api_key_header:
        token = api_key_header.strip()

    if not token:
        return False

    # 1. Kiểm tra trong bảng mcp_tokens (SHA-256 hash)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    db_token = McpToken.query.filter_by(token_hash=token_hash, is_active=True).first()
    if db_token:
        db_token.last_used_at = datetime.utcnow()
        db.session.commit()
        return True

    # 2. Fallback: kiểm tra MCP_API_KEY hoặc SECRET_KEY trong .env
    expected_key = os.getenv("MCP_API_KEY", "").strip()
    if not expected_key:
        expected_key = os.getenv("SECRET_KEY", "dev_fallback_secret_key_minimum_256_bits_long_random")

    return token == expected_key


MCP_TOOLS = [
    {
        "name": "list_posts",
        "description": "Liệt kê hoặc tìm kiếm bài viết trên AllinOneBlog (bao gồm nháp và đã xuất bản).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "status": {"type": "string", "enum": ["all", "published", "draft"], "default": "all"},
                "q": {"type": "string", "description": "Từ khóa tìm kiếm theo tiêu đề"},
                "limit": {"type": "integer", "default": 20}
            }
        }
    },
    {
        "name": "get_post",
        "description": "Đọc toàn bộ nội dung Markdown và metadata của một bài viết theo ID hoặc slug.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "identifier": {"type": "string", "description": "ID hoặc slug của bài viết"}
            },
            "required": ["identifier"]
        }
    },
    {
        "name": "create_post",
        "description": "Tạo bài viết mới trên AllinOneBlog (mặc định là bản nháp 'draft' hoặc 'published').",
        "inputSchema": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "content": {"type": "string", "description": "Nội dung bài viết định dạng Markdown"},
                "excerpt": {"type": "string"},
                "tags": {"type": "string", "description": "Các tag cách nhau bởi dấu phẩy"},
                "status": {"type": "string", "enum": ["draft", "published"], "default": "draft"},
                "visibility": {"type": "string", "enum": ["public", "private"], "default": "public"}
            },
            "required": ["title", "content"]
        }
    },
    {
        "name": "update_post",
        "description": "Cập nhật nội dung, tiêu đề, tags hoặc trạng thái của một bài viết.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "post_id": {"type": "integer"},
                "title": {"type": "string"},
                "content": {"type": "string"},
                "excerpt": {"type": "string"},
                "tags": {"type": "string"},
                "status": {"type": "string", "enum": ["draft", "published"]}
            },
            "required": ["post_id"]
        }
    },
    {
        "name": "list_series",
        "description": "Liệt kê tất cả các Chuỗi bài viết / Lộ trình học (Series) trên blog.",
        "inputSchema": {"type": "object", "properties": {}}
    },
    {
        "name": "list_projects",
        "description": "Liệt kê các Dự án nổi bật trong Portfolio.",
        "inputSchema": {"type": "object", "properties": {}}
    },
    {
        "name": "list_certificates",
        "description": "Liệt kê các Chứng chỉ & Bằng cấp.",
        "inputSchema": {"type": "object", "properties": {}}
    },
    {
        "name": "get_blog_stats",
        "description": "Lấy thống kê tổng quan của blog (số bài viết, lượt xem, người dùng, tin nhắn).",
        "inputSchema": {"type": "object", "properties": {}}
    }
]


def _execute_tool(name: str, args: dict):
    if name == "list_posts":
        status = args.get("status", "all")
        q = (args.get("q") or "").strip()
        limit = min(int(args.get("limit", 20)), 50)
        query = Post.query
        if status in ("published", "draft"):
            query = query.filter_by(status=status)
        if q:
            query = query.filter(Post.title.ilike(f"%{q}%"))
        posts = query.order_by(Post.created_at.desc()).limit(limit).all()
        return [
            {
                "id": p.id,
                "title": p.title,
                "slug": p.slug,
                "status": p.status,
                "visibility": p.visibility,
                "views": p.views,
                "tags": p.tags,
                "created_at": p.created_at.isoformat() if p.created_at else None
            }
            for p in posts
        ]

    if name == "get_post":
        ident = str(args.get("identifier", "")).strip()
        post = Post.query.get(int(ident)) if ident.isdigit() else Post.query.filter_by(slug=ident).first()
        if not post:
            raise ValueError(f"Post '{ident}' not found.")
        return post.to_dict(include_content=True)

    if name == "create_post":
        title = (args.get("title") or "").strip()
        content = args.get("content") or ""
        if not title or not content:
            raise ValueError("Both 'title' and 'content' are required.")
        admin = User.query.filter_by(role="admin").first()
        slug = generate_slug(title)
        if Post.query.filter_by(slug=slug).first():
            slug = f"{slug}-{Post.query.count() + 1}"
        post = Post(
            title=title,
            slug=slug,
            content=content,
            excerpt=(args.get("excerpt") or "")[:300],
            tags=args.get("tags") or "",
            status=args.get("status", "draft"),
            visibility=args.get("visibility", "public"),
            author_id=admin.id if admin else 1
        )
        db.session.add(post)
        db.session.commit()
        return {"id": post.id, "slug": post.slug, "status": post.status, "message": "Post created successfully."}

    if name == "update_post":
        post_id = args.get("post_id")
        post = Post.query.get(int(post_id))
        if not post:
            raise ValueError(f"Post ID {post_id} not found.")
        for field in ("title", "content", "excerpt", "tags", "status"):
            if field in args and args[field] is not None:
                setattr(post, field, args[field])
        db.session.commit()
        return {"id": post.id, "slug": post.slug, "status": post.status, "message": "Post updated successfully."}

    if name == "list_series":
        return [s.to_dict() for s in Series.query.order_by(Series.created_at.desc()).all()]

    if name == "list_projects":
        return [p.to_dict() for p in Project.query.order_by(Project.sort_order.asc()).all()]

    if name == "list_certificates":
        return [c.to_dict() for c in Certificate.query.order_by(Certificate.sort_order.asc()).all()]

    if name == "get_blog_stats":
        total_posts = Post.query.count()
        published_posts = Post.query.filter_by(status="published").count()
        total_views = db.session.query(db.func.sum(Post.views)).scalar() or 0
        total_users = User.query.filter_by(is_deleted=False).count()
        unread_messages = Message.query.filter_by(is_read=False).count()
        return {
            "total_posts": total_posts,
            "published_posts": published_posts,
            "total_views": int(total_views),
            "total_users": total_users,
            "unread_messages": unread_messages
        }

    raise ValueError(f"Unknown tool: {name}")


@mcp_bp.route("/mcp", methods=["GET"])
def mcp_info():
    """Thông tin endpoint MCP Server."""
    return jsonify({
        "name": "AllinOneBlog MCP Server",
        "protocolVersion": MCP_PROTOCOL_VERSION,
        "transport": "streamable-http",
        "tools_count": len(MCP_TOOLS)
    })


@mcp_bp.route("/mcp", methods=["POST"])
def mcp_handler():
    """Endpoint JSON-RPC 2.0 chuẩn Model Context Protocol (MCP)."""
    if not _check_mcp_auth():
        return jsonify({"jsonrpc": "2.0", "error": {"code": -32001, "message": "Unauthorized: Invalid MCP_API_KEY"}, "id": None}), 401

    payload = request.get_json(silent=True) or {}
    req_id = payload.get("id")
    method = payload.get("method", "")
    params = payload.get("params") or {}

    if method == "initialize":
        return jsonify({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": MCP_PROTOCOL_VERSION,
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": {"name": "allinoneblog-mcp", "version": "1.0.0"}
            }
        })

    if method == "notifications/initialized":
        return ("", 204)

    if method == "ping":
        return jsonify({"jsonrpc": "2.0", "id": req_id, "result": {}})

    if method == "tools/list":
        return jsonify({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {"tools": MCP_TOOLS}
        })

    if method == "tools/call":
        tool_name = params.get("name", "")
        tool_args = params.get("arguments") or {}
        try:
            import json
            result_data = _execute_tool(tool_name, tool_args)
            return jsonify({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(result_data, ensure_ascii=False, indent=2)}],
                    "isError": False
                }
            })
        except Exception as e:
            return jsonify({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": f"Error: {str(e)}"}],
                    "isError": True
                }
            })

    return jsonify({
        "jsonrpc": "2.0",
        "id": req_id,
        "error": {"code": -32601, "message": f"Method not found: {method}"}
    }), 404


# --- ADMIN MCP TOKEN MANAGEMENT ---

@mcp_bp.route("/api/admin/mcp-tokens", methods=["GET"])
@admin_required()
def list_mcp_tokens():
    """Liệt kê tất cả MCP API Tokens."""
    tokens = McpToken.query.filter_by(is_active=True).order_by(McpToken.created_at.desc()).all()
    return api_response(success=True, data=[t.to_dict() for t in tokens])


@mcp_bp.route("/api/admin/mcp-tokens", methods=["POST"])
@admin_required()
def create_mcp_token():
    """Tạo MCP API Token mới (trả về plaintext 1 lần duy nhất)."""
    current_admin_id = int(get_jwt_identity())
    admin_username = get_jwt().get("username", "admin")

    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    if not name:
        return api_response(success=False, message="Vui lòng nhập tên gợi nhớ cho Token.", status_code=400)

    raw_token = f"mcp_{secrets.token_urlsafe(32)}"
    token_prefix = raw_token[:12] + "..."
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    new_token = McpToken(
        name=name,
        token_prefix=token_prefix,
        token_hash=token_hash,
        created_by=admin_username
    )
    db.session.add(new_token)
    db.session.commit()

    AuditService.log(
        action=f"Tạo MCP Token '{name}' ({token_prefix})",
        feature="MCP & API Tokens",
        status="success",
        user_id=current_admin_id,
        username=admin_username,
        target_type="mcp_token",
        target_id=str(new_token.id),
        target_name=name,
        req=request
    )

    result = new_token.to_dict()
    result["token"] = raw_token
    return api_response(
        success=True,
        data=result,
        message="Đã tạo MCP Token thành công! Hãy sao chép ngay vì token chỉ hiển thị 1 lần.",
        status_code=201
    )


@mcp_bp.route("/api/admin/mcp-tokens/<int:token_id>", methods=["DELETE"])
@admin_required()
def revoke_mcp_token(token_id: int):
    """Thu hồi / xóa MCP Token."""
    current_admin_id = int(get_jwt_identity())
    admin_username = get_jwt().get("username", "admin")

    token_obj = McpToken.query.get(token_id)
    if not token_obj or not token_obj.is_active:
        return api_response(success=False, message="Token không tồn tại.", status_code=404)

    token_obj.is_active = False
    db.session.commit()

    AuditService.log(
        action=f"Thu hồi MCP Token '{token_obj.name}' ({token_obj.token_prefix})",
        feature="MCP & API Tokens",
        status="success",
        user_id=current_admin_id,
        username=admin_username,
        target_type="mcp_token",
        target_id=str(token_obj.id),
        target_name=token_obj.name,
        req=request
    )

    return api_response(success=True, message=f"Đã thu hồi token '{token_obj.name}'.")
