import hashlib
import json
from datetime import datetime, timedelta
from app.extensions import db
from app.models import (
    AlbumPhoto,
    AuditLog,
    Comment,
    LikedPost,
    McpToken,
    Media,
    Message,
    Notification,
    Post,
    ReadingHistory,
    SavedPost,
    SeriesItem,
    User,
)


def _rpc(client, method, params=None, headers=None, req_id=1):
    payload = {"jsonrpc": "2.0", "id": req_id, "method": method}
    if params is not None:
        payload["params"] = params
    return client.post("/mcp", headers=headers or {}, json=payload)


def _call_tool(client, headers, name, arguments=None, req_id=1):
    res = _rpc(
        client,
        "tools/call",
        params={"name": name, "arguments": arguments or {}},
        headers=headers,
        req_id=req_id,
    )
    assert res.status_code == 200
    body = res.get_json()["result"]
    text = body["content"][0]["text"]
    if body["isError"]:
        return True, text
    return False, json.loads(text)


def _create_user(username, email, role="user", perms=None, is_deleted=False, locked=False):
    user = User(username=username, email=email, role=role, is_deleted=is_deleted)
    user.set_password("Pass@12345")
    if perms:
        user.set_permissions(perms)
    if locked:
        user.locked_until = datetime.utcnow() + timedelta(minutes=30)
    db.session.add(user)
    db.session.commit()
    return user


def _create_db_token(user, raw_token, name="Test Token"):
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    tok = McpToken(
        user_id=user.id if user else None,
        name=name,
        token_prefix=raw_token[:12] + "...",
        token_hash=token_hash,
        created_by=user.username if user else "system",
    )
    db.session.add(tok)
    db.session.commit()
    return tok


def _login_headers(client, username, password):
    res = client.post("/api/auth/login", json={"username": username, "password": password})
    assert res.status_code == 200
    token = res.get_json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_mcp_auth_env_and_jsonrpc_errors(client, app, monkeypatch):
    # GET info endpoint exposes tool count
    info = client.get("/mcp")
    assert info.status_code == 200
    assert info.get_json()["tools_count"] >= 70

    # No auth -> 401
    assert _rpc(client, "tools/list").status_code == 401

    # Empty Bearer token -> 401
    assert _rpc(client, "tools/list", headers={"Authorization": "Bearer   "}).status_code == 401

    # MCP_API_KEY unset: SECRET_KEY and hardcoded dev fallback MUST be rejected
    monkeypatch.delenv("MCP_API_KEY", raising=False)
    secret_key = app.config["SECRET_KEY"]
    assert _rpc(client, "tools/list", headers={"Authorization": f"Bearer {secret_key}"}).status_code == 401
    assert (
        _rpc(
            client,
            "tools/list",
            headers={"Authorization": "Bearer dev_fallback_secret_key_minimum_256_bits_long_random"},
        ).status_code
        == 401
    )

    # Explicit MCP_API_KEY works via case-insensitive Bearer and X-API-Key
    monkeypatch.setenv("MCP_API_KEY", "test_mcp_key_secure_123")
    bearer_headers = {"Authorization": "bearer test_mcp_key_secure_123"}
    apikey_headers = {"X-API-Key": "test_mcp_key_secure_123"}

    res_init = _rpc(client, "initialize", headers=bearer_headers)
    assert res_init.status_code == 200
    assert res_init.get_json()["result"]["serverInfo"]["name"] == "allinoneblog-mcp"

    res_ping = _rpc(client, "ping", headers=apikey_headers)
    assert res_ping.status_code == 200
    assert res_ping.get_json()["result"] == {}

    res_notif = _rpc(client, "notifications/initialized", headers=bearer_headers)
    assert res_notif.status_code == 204

    # Malformed non-empty JSON -> HTTP 400 with -32700 Parse error
    bad_json = client.post(
        "/mcp",
        headers={**bearer_headers, "Content-Type": "application/json"},
        data="{not valid json",
    )
    assert bad_json.status_code == 400
    assert bad_json.get_json()["error"]["code"] == -32700

    # Non-object JSON -> HTTP 400 with -32700
    arr_json = client.post(
        "/mcp",
        headers={**bearer_headers, "Content-Type": "application/json"},
        data="[1, 2, 3]",
    )
    assert arr_json.status_code == 400
    assert arr_json.get_json()["error"]["code"] == -32700

    # Unknown method -> 404 -32601
    res_unknown = _rpc(client, "nope/method", headers=bearer_headers)
    assert res_unknown.status_code == 404
    assert res_unknown.get_json()["error"]["code"] == -32601

    # Full tool list exposed to admin
    res_list = _rpc(client, "tools/list", headers=apikey_headers)
    assert res_list.status_code == 200
    tool_names = {t["name"] for t in res_list.get_json()["result"]["tools"]}
    assert {"create_post", "update_user_permissions", "list_media", "search_all", "get_blog_stats"}.issubset(tool_names)


def test_mcp_db_token_rbac_and_owner_checks(client, app):
    with app.app_context():
        admin = User.query.filter_by(username="admin_test").first()
        reader = User.query.filter_by(username="user_test").first()
        editor = _create_user("editor_u", "editor@test.com", perms=["posts"])
        user_mgr = _create_user("umgr_u", "umgr@test.com", perms=["users"])
        deleted_u = _create_user("deleted_u", "deleted@test.com", perms=["posts"], is_deleted=True)
        locked_u = _create_user("locked_u", "locked@test.com", perms=["posts"], locked=True)

        _create_db_token(admin, "mcp_admin_raw_token")
        _create_db_token(reader, "mcp_reader_raw_token")
        _create_db_token(editor, "mcp_editor_raw_token")
        _create_db_token(user_mgr, "mcp_umgr_raw_token")
        _create_db_token(deleted_u, "mcp_deleted_raw_token")
        _create_db_token(locked_u, "mcp_locked_raw_token")
        editor_id = editor.id

    # Soft-deleted and locked owners rejected
    assert _rpc(client, "tools/list", headers={"Authorization": "Bearer mcp_deleted_raw_token"}).status_code == 401
    assert _rpc(client, "tools/list", headers={"Authorization": "Bearer mcp_locked_raw_token"}).status_code == 401

    # Reader sees public/user tools only
    reader_tools = {
        t["name"]
        for t in _rpc(client, "tools/list", headers={"Authorization": "Bearer mcp_reader_raw_token"}).get_json()["result"]["tools"]
    }
    assert "list_posts" in reader_tools
    assert "my_bookmarks" in reader_tools
    assert "create_post" not in reader_tools
    assert "list_users" not in reader_tools

    # Granular 'posts' user sees posts tools, not users/stats
    editor_tools = {
        t["name"]
        for t in _rpc(client, "tools/list", headers={"Authorization": "Bearer mcp_editor_raw_token"}).get_json()["result"]["tools"]
    }
    assert {"create_post", "update_post", "delete_post"}.issubset(editor_tools)
    assert "get_blog_stats" not in editor_tools
    assert "list_users" not in editor_tools

    is_err, err_msg = _call_tool(client, {"Authorization": "Bearer mcp_editor_raw_token"}, "get_blog_stats")
    assert is_err is True
    assert "stats" in err_msg

    # Granular 'users' sub-admin sees list_users/update_user_status, NOT update_user_permissions
    umgr_headers = {"Authorization": "Bearer mcp_umgr_raw_token"}
    umgr_tools = {
        t["name"] for t in _rpc(client, "tools/list", headers=umgr_headers).get_json()["result"]["tools"]
    }
    assert "list_users" in umgr_tools
    assert "update_user_status" in umgr_tools
    assert "update_user_permissions" not in umgr_tools

    is_err, _ = _call_tool(
        client,
        umgr_headers,
        "update_user_permissions",
        {"user_id": editor_id, "role": "admin"},
    )
    assert is_err is True

    # Admin token updates last_used_at
    res_admin = _rpc(client, "ping", headers={"X-API-Key": "mcp_admin_raw_token"})
    assert res_admin.status_code == 200
    with app.app_context():
        tok_hash = hashlib.sha256(b"mcp_admin_raw_token").hexdigest()
        tok = McpToken.query.filter_by(token_hash=tok_hash).first()
        assert tok.last_used_at is not None


def test_mcp_token_rest_endpoints(client, app, admin_token, user_token):
    with app.app_context():
        _create_user("sub_admin", "subadmin@test.com", perms=["posts"])

    admin_hdr = {"Authorization": f"Bearer {admin_token}"}
    user_hdr = {"Authorization": f"Bearer {user_token}"}
    sub_hdr = _login_headers(client, "sub_admin", "Pass@12345")

    # Non-admin with granular 'posts' permission gets 403 on /api/admin/mcp-tokens
    assert client.get("/api/admin/mcp-tokens", headers=sub_hdr).status_code == 403
    assert client.post("/api/admin/mcp-tokens", headers=sub_hdr, json={"name": "Nope"}).status_code == 403
    assert client.delete("/api/admin/mcp-tokens/1", headers=sub_hdr).status_code == 403

    # Token name > 100 chars -> 400
    assert client.post("/api/admin/mcp-tokens", headers=admin_hdr, json={"name": "x" * 101}).status_code == 400
    assert client.post("/api/user/mcp-tokens", headers=user_hdr, json={"name": "y" * 101}).status_code == 400

    # Real admin creates, lists, revokes
    res_create = client.post("/api/admin/mcp-tokens", headers=admin_hdr, json={"name": "Admin CLI"})
    assert res_create.status_code == 201
    admin_tok_data = res_create.get_json()["data"]
    assert admin_tok_data["token"].startswith("mcp_")
    assert client.get("/api/admin/mcp-tokens", headers=admin_hdr).status_code == 200
    assert client.delete(f"/api/admin/mcp-tokens/{admin_tok_data['id']}", headers=admin_hdr).status_code == 200

    # Regular user manages own tokens with audit logging
    res_ucreate = client.post("/api/user/mcp-tokens", headers=user_hdr, json={"name": "Reader Token"})
    assert res_ucreate.status_code == 201
    u_tok_id = res_ucreate.get_json()["data"]["id"]
    u_list = client.get("/api/user/mcp-tokens", headers=user_hdr).get_json()["data"]
    assert len(u_list) == 1
    assert client.delete(f"/api/user/mcp-tokens/{u_tok_id}", headers=sub_hdr).status_code == 404
    assert client.delete(f"/api/user/mcp-tokens/{u_tok_id}", headers=user_hdr).status_code == 200

    with app.app_context():
        logs = AuditLog.query.filter_by(feature="MCP & API Tokens").all()
        assert len(logs) >= 4


def test_full_post_lifecycle_xss_stealth_and_cleanup(client, app, monkeypatch):
    monkeypatch.setenv("MCP_API_KEY", "admin_secret_key_for_posts")
    admin_hdr = {"Authorization": "Bearer admin_secret_key_for_posts"}

    with app.app_context():
        reader = User.query.filter_by(username="user_test").first()
        excluded_u = _create_user("blocked_u", "blocked@test.com")
        reader_tok = _create_db_token(reader, "mcp_reader_posts_tok")
        blocked_tok = _create_db_token(excluded_u, "mcp_blocked_posts_tok")
        reader_id = reader.id
        excluded_id = excluded_u.id
        assert reader_tok and blocked_tok

    reader_hdr = {"Authorization": "Bearer mcp_reader_posts_tok"}
    blocked_hdr = {"Authorization": "Bearer mcp_blocked_posts_tok"}

    # Create series first (with bilingual fields)
    is_err, series = _call_tool(
        client,
        admin_hdr,
        "create_series",
        {
            "title": "Học Flask",
            "title_en": "Learn Flask",
            "description": "Mô tả",
            "description_en": "Description",
            "is_published": True,
        },
    )
    assert not is_err
    assert series["title_en"] == "Learn Flask"
    assert series["description_en"] == "Description"
    series_id = series["id"]

    # Create richtext post with XSS, _en fields, series_id, visibility=logged_in, excluded user
    is_err, post = _call_tool(
        client,
        admin_hdr,
        "create_post",
        {
            "title": "Bảo mật Flask",
            "title_en": "Flask Security",
            "excerpt": "Tóm tắt",
            "excerpt_en": "Summary",
            "content": "<p>Safe</p><script>alert(1)</script><img src='x' onerror='evil()'>",
            "content_en": "<p>Safe EN</p><script>alert(2)</script>",
            "content_type": "richtext",
            "status": "published",
            "visibility": "logged_in",
            "tags": ["flask", "security"],
            "series_id": series_id,
            "excluded_user_ids": [excluded_id],
        },
    )
    assert not is_err
    post_id = post["id"]
    assert post["title_en"] == "Flask Security"
    assert post["excerpt_en"] == "Summary"
    assert "<script>" not in post["content"]
    assert "onerror" not in post["content"]
    assert "<script>" not in post["content_en"]
    assert post["published_at"] is not None
    assert post["series_id"] == series_id

    # SeriesItem synced automatically
    with app.app_context():
        assert SeriesItem.query.filter_by(series_id=series_id, item_type="post", item_id=post_id).count() == 1

    # Reader sees post; excluded user cannot see or bookmark it
    is_err, reader_posts = _call_tool(client, reader_hdr, "list_posts")
    assert not is_err and any(p["id"] == post_id for p in reader_posts)

    is_err, blocked_posts = _call_tool(client, blocked_hdr, "list_posts")
    assert not is_err and all(p["id"] != post_id for p in blocked_posts)

    is_err, _ = _call_tool(client, blocked_hdr, "get_post", {"identifier": post["slug"]})
    assert is_err is True

    is_err, _ = _call_tool(client, blocked_hdr, "toggle_bookmark", {"post_id": post_id})
    assert is_err is True

    is_err, _ = _call_tool(client, reader_hdr, "toggle_bookmark", {"post_id": 999999})
    assert is_err is True

    # Reader bookmarks, likes, views history, comments, reacts
    is_err, bm_res = _call_tool(client, reader_hdr, "toggle_bookmark", {"post_id": post_id})
    assert not is_err and bm_res["bookmarked"] is True

    is_err, bms = _call_tool(client, reader_hdr, "my_bookmarks")
    assert not is_err and len(bms) == 1 and bms[0]["post_id"] == post_id and "saved_at" in bms[0]

    is_err, like_res = _call_tool(client, reader_hdr, "toggle_like", {"post_id": post_id})
    assert not is_err and like_res["liked"] is True

    with app.app_context():
        db.session.add(ReadingHistory(user_id=reader_id, post_id=post_id))
        db.session.commit()

    is_err, hist = _call_tool(client, reader_hdr, "my_reading_history")
    assert not is_err and hist["total"] == 1

    is_err, comment = _call_tool(
        client,
        reader_hdr,
        "add_comment",
        {"slug": post["slug"], "content": "<b>Nice!</b><script>bad()</script>"},
    )
    assert not is_err and "<script>" not in comment["content"]

    is_err, react = _call_tool(client, reader_hdr, "react_post", {"slug": post["slug"], "type": "heart", "action": "add"})
    assert not is_err and react["heart"] == 1

    # Exclude reader after bookmarking -> my_bookmarks MUST redact title/slug!
    is_err, updated = _call_tool(
        client,
        admin_hdr,
        "update_post",
        {"post_id": post_id, "excluded_user_ids": [excluded_id, reader_id], "title_en": "Flask Security v2"},
    )
    assert not is_err and updated["title_en"] == "Flask Security v2"

    is_err, bms_redacted = _call_tool(client, reader_hdr, "my_bookmarks")
    assert not is_err and bms_redacted[0]["is_unavailable"] is True and bms_redacted[0]["post"]["slug"] == ""

    # Create translation & preview token
    is_err, trans = _call_tool(client, admin_hdr, "create_post_translation", {"post_id": post_id, "target_language": "en"})
    assert not is_err and trans["lang"] == "en" and trans["status"] == "draft"
    assert trans["translation_group_id"] == post["translation_group_id"]

    is_err, preview = _call_tool(client, admin_hdr, "generate_post_preview_token", {"post_identifier": str(trans["id"])})
    assert not is_err and preview["preview_url"].startswith(f"/blog/{trans['slug']}?preview=")

    # Delete post cleans up SeriesItem, SavedPost, LikedPost, ReadingHistory, Comment
    is_err, del_res = _call_tool(client, admin_hdr, "delete_post", {"post_id": post_id})
    assert not is_err and del_res["deleted"] is True

    with app.app_context():
        assert Post.query.get(post_id) is None
        assert SeriesItem.query.filter_by(item_type="post", item_id=post_id).count() == 0
        assert SavedPost.query.filter_by(post_id=post_id).count() == 0
        assert LikedPost.query.filter_by(post_id=post_id).count() == 0
        assert ReadingHistory.query.filter_by(post_id=post_id).count() == 0
        assert Comment.query.filter_by(post_id=post_id).count() == 0


def test_content_messages_search_stats_and_user_tools(client, app, monkeypatch):
    monkeypatch.setenv("MCP_API_KEY", "admin_secret_full_parity")
    admin_hdr = {"Authorization": "Bearer admin_secret_full_parity"}

    with app.app_context():
        reader = User.query.filter_by(username="user_test").first()
        _create_db_token(reader, "mcp_reader_full_tok")
        broadcast_notif = Notification(user_id=None, title="Admin Alert", message="Secret", type="system")
        db.session.add(broadcast_notif)
        db.session.commit()
        broadcast_id = broadcast_notif.id
        reader_id = reader.id

    reader_hdr = {"Authorization": "Bearer mcp_reader_full_tok"}

    # Videos: draft hidden from non-admin, _en fields persisted
    is_err, vid_draft = _call_tool(
        client,
        admin_hdr,
        "create_video",
        {
            "title": "Video Nháp",
            "title_en": "Draft Video",
            "description_en": "Desc EN",
            "content_en": "Content EN",
            "video_url": "https://youtu.be/abc123",
            "status": "draft",
        },
    )
    assert not is_err
    assert vid_draft["title_en"] == "Draft Video"
    assert vid_draft["description_en"] == "Desc EN"
    assert vid_draft["content_en"] == "Content EN"

    is_err, reader_vids = _call_tool(client, reader_hdr, "list_videos")
    assert not is_err and all(v["id"] != vid_draft["id"] for v in reader_vids)
    is_err, _ = _call_tool(client, reader_hdr, "get_video", {"identifier": str(vid_draft["id"])})
    assert is_err is True

    # Unpublished series hidden from non-admin
    is_err, priv_series = _call_tool(
        client,
        admin_hdr,
        "create_series",
        {"title": "Private Series", "title_en": "Private EN", "is_published": False},
    )
    assert not is_err
    is_err, reader_series = _call_tool(client, reader_hdr, "list_series")
    assert not is_err and all(s["id"] != priv_series["id"] for s in reader_series)
    is_err, _ = _call_tool(client, reader_hdr, "get_series", {"slug": priv_series["slug"]})
    assert is_err is True

    # Search hides draft videos from non-admin
    is_err, search_res = _call_tool(client, reader_hdr, "search_all", {"q": "Video Nháp"})
    assert not is_err and search_res["videos"] == []

    # Projects: _en fields + hidden links redacted for non-admin
    is_err, proj = _call_tool(
        client,
        admin_hdr,
        "create_project",
        {
            "title": "Dự án A",
            "title_en": "Project A",
            "description_en": "English desc",
            "demo_link": "https://secret.demo",
            "show_demo": False,
            "tech_stack": ["Python", "React"],
        },
    )
    assert not is_err and proj["title_en"] == "Project A" and proj["demo_link"] == "https://secret.demo"
    is_err, proj_upd = _call_tool(client, admin_hdr, "update_project", {"project_id": proj["id"], "content_en": "Full EN"})
    assert not is_err and proj_upd["content_en"] == "Full EN"
    is_err, reader_proj = _call_tool(client, reader_hdr, "get_project", {"project_id": proj["id"]})
    assert not is_err and reader_proj["demo_link"] == ""

    # Albums: _en fields + photo delete
    is_err, album = _call_tool(
        client,
        admin_hdr,
        "create_album",
        {"title": "Hà Nội", "title_en": "Hanoi", "description_en": "Autumn"},
    )
    assert not is_err and album["title_en"] == "Hanoi"
    is_err, album_upd = _call_tool(client, admin_hdr, "update_album", {"album_id": album["id"], "description_en": "Winter"})
    assert not is_err and album_upd["description_en"] == "Winter"

    with app.app_context():
        photo = AlbumPhoto(album_id=album["id"], photo_url="/api/uploads/test.png")
        media = Media(filename="test.png", file_url="/api/uploads/nonexistent_test.png", file_type="image")
        db.session.add_all([photo, media])
        db.session.commit()
        photo_id, media_id = photo.id, media.id

    is_err, _ = _call_tool(client, admin_hdr, "delete_photo", {"photo_id": photo_id})
    assert not is_err
    is_err, media_list = _call_tool(client, admin_hdr, "list_media")
    assert not is_err and any(m["id"] == media_id for m in media_list)
    is_err, _ = _call_tool(client, admin_hdr, "delete_media", {"media_id": media_id})
    assert not is_err

    # Profile _en fields + reader update_my_profile
    is_err, prof = _call_tool(client, admin_hdr, "update_profile", {"headline_en": "Senior Dev", "bio_en": "Hello"})
    assert not is_err and prof["headline_en"] == "Senior Dev" and prof["bio_en"] == "Hello"
    is_err, me = _call_tool(client, reader_hdr, "update_my_profile", {"display_name": "Reader Pro"})
    assert not is_err and me["display_name"] == "Reader Pro"

    # Non-admin blocked from broadcast notifications
    is_err, _ = _call_tool(client, reader_hdr, "mark_notification_read", {"notification_id": broadcast_id})
    assert is_err is True

    # Messages: send, admin reply, soft-delete excluded from list_messages & stats
    is_err, sent = _call_tool(
        client,
        reader_hdr,
        "send_message",
        {"subject": "Hello Admin", "message": "Need help with Flask MCP."},
    )
    assert not is_err
    msg_id = sent["id"]

    is_err, my_msgs = _call_tool(client, reader_hdr, "my_messages")
    assert not is_err and any(m["id"] == msg_id for m in my_msgs)

    is_err, replied = _call_tool(
        client,
        admin_hdr,
        "reply_message",
        {"message_id": msg_id, "reply_content": "Happy to help!", "close_after_reply": True},
    )
    assert not is_err and replied["is_closed"] is True

    is_err, _ = _call_tool(client, admin_hdr, "update_message_status", {"message_id": msg_id, "user_can_reopen": False})
    assert not is_err
    is_err, _ = _call_tool(client, reader_hdr, "reply_my_message", {"message_id": msg_id, "reply_content": "Ping"})
    assert is_err is True

    # Soft-deleted unread message must NOT appear in list_messages or stats
    with app.app_context():
        deleted_msg = Message(
            name="Ghost",
            email="ghost@test.com",
            subject="Deleted",
            message="Should not count",
            is_read=False,
            deleted_at=datetime.utcnow(),
        )
        db.session.add(deleted_msg)
        db.session.commit()
        deleted_msg_id = deleted_msg.id

    is_err, admin_msgs = _call_tool(client, admin_hdr, "list_messages")
    assert not is_err and all(m["id"] != deleted_msg_id for m in admin_msgs)

    is_err, stats = _call_tool(client, admin_hdr, "get_blog_stats")
    assert not is_err
    assert stats["unread_messages"] == 0
    with app.app_context():
        expected_users = User.query.filter_by(is_deleted=False).count()
    assert stats["total_users"] == expected_users
    assert "draft_posts" in stats and "total_certificates" in stats and "total_series" in stats

    # User status & permissions safety checks
    is_err, _ = _call_tool(client, admin_hdr, "update_user_status", {"user_id": reader_id, "active": False, "reason": "Test"})
    assert not is_err
    with app.app_context():
        u = User.query.get(reader_id)
        assert u.is_active is False and u.token_version >= 2
        admin = User.query.filter_by(username="admin_test").first()
        admin_id = admin.id
        _create_db_token(admin, "mcp_admin_test_self_tok")

    is_err, _ = _call_tool(
        client,
        {"Authorization": "Bearer mcp_admin_test_self_tok"},
        "update_user_permissions",
        {"user_id": admin_id, "role": "user"},
    )
    assert is_err is True

    # Audit log stats
    is_err, audit_stats = _call_tool(client, admin_hdr, "get_audit_log_stats")
    assert not is_err and audit_stats["disabled_users"] == 1


def test_upload_media_tool(client, app, monkeypatch):
    import base64
    import os
    from app.services.watermark_service import WatermarkService

    monkeypatch.setenv("MCP_API_KEY", "admin_secret_upload_test")
    admin_hdr = {"Authorization": "Bearer admin_secret_upload_test"}

    with app.app_context():
        reader = User.query.filter_by(username="user_test").first()
        _create_db_token(reader, "mcp_reader_upload_tok")
    reader_hdr = {"Authorization": "Bearer mcp_reader_upload_tok"}

    # 1x1 PNG bytes
    png_b64 = (
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8"
        "z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    )

    # Reader without 'media' permission is denied
    is_err, _ = _call_tool(
        client,
        reader_hdr,
        "upload_media",
        {"filename": "pixel.png", "content_base64": png_b64},
    )
    assert is_err is True

    # Invalid extension & invalid base64 rejected
    is_err, _ = _call_tool(
        client,
        admin_hdr,
        "upload_media",
        {"filename": "malware.exe", "content_base64": png_b64},
    )
    assert is_err is True

    is_err, _ = _call_tool(
        client,
        admin_hdr,
        "upload_media",
        {"filename": "bad.png", "content_base64": "!!!not-base64!!!"},
    )
    assert is_err is True

    # Cloudinary upload path (mocked) with data URI prefix and folder sanitization
    uploaded_calls = []

    def fake_upload(path, folder=None, resource_type=None):
        uploaded_calls.append({"path": path, "folder": folder, "resource_type": resource_type})
        assert os.path.exists(path)
        return {"secure_url": f"https://res.cloudinary.com/demo/{folder}/uploaded.png"}

    monkeypatch.setattr(WatermarkService, "_is_cloudinary_configured", staticmethod(lambda: True))
    monkeypatch.setattr("cloudinary.config", lambda **kwargs: None)
    monkeypatch.setattr("cloudinary.uploader.upload", fake_upload)

    is_err, uploaded = _call_tool(
        client,
        admin_hdr,
        "upload_media",
        {
            "filename": "diagram.png",
            "content_base64": f"data:image/png;base64,{png_b64}",
            "folder": "../allinoneblog/diagrams/",
        },
    )
    assert not is_err
    assert uploaded["url"] == "https://res.cloudinary.com/demo/allinoneblog/diagrams/uploaded.png"
    assert uploaded["file_url"] == uploaded["url"]
    assert uploaded["file_type"] == "image"
    assert uploaded_calls[0]["resource_type"] == "auto"
    assert not os.path.exists(uploaded_calls[0]["path"])

    # PDF uses resource_type="raw"
    pdf_b64 = base64.b64encode(b"%PDF-1.4\n%test\n").decode("ascii")
    is_err, pdf_res = _call_tool(
        client,
        admin_hdr,
        "upload_media",
        {"filename": "cert.pdf", "content_base64": pdf_b64, "folder": "certificates"},
    )
    assert not is_err
    assert pdf_res["file_type"] == "document"
    assert uploaded_calls[1]["resource_type"] == "raw"

    # Local fallback works when Cloudinary is not configured
    monkeypatch.setattr(WatermarkService, "_is_cloudinary_configured", staticmethod(lambda: False))
    is_err, local_res = _call_tool(
        client,
        admin_hdr,
        "upload_media",
        {"filename": "local.png", "content_base64": png_b64},
    )
    assert not is_err and local_res["url"].startswith("/api/uploads/")

    # Clean up local upload file & records
    is_err, _ = _call_tool(client, admin_hdr, "delete_media", {"media_id": local_res["id"]})
    assert not is_err
