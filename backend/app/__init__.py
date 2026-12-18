import os
import re
from flask import Flask, jsonify
from flasgger import Swagger
from werkzeug.middleware.proxy_fix import ProxyFix
from app.config import Config
from app.extensions import db, jwt, limiter, cors, socketio

def _build_swagger_paths(app):
    """Build OpenAPI paths dictionary from registered Flask routes."""
    excluded_prefixes = ("/apidocs", "/flasgger_static", "/apispec_1.json", "/static")
    tag_rules = [
        ("/api/auth", "Auth"),
        ("/api/admin/posts", "Posts"),
        ("/api/posts", "Posts"),
        ("/api/admin/series", "Series"),
        ("/api/series", "Series"),
        ("/api/projects", "Projects"),
        ("/api/certificates", "Certificates"),
        ("/api/admin/media", "Media"),
        ("/api/media", "Media"),
        ("/api/messages", "Messages"),
        ("/api/admin/users", "Users"),
        ("/api/profile", "Profile"),
        ("/mcp", "MCP"),
    ]
    paths = {}
    for rule in sorted(app.url_map.iter_rules(), key=lambda r: r.rule):
        if rule.endpoint == "static" or any(rule.rule.startswith(p) for p in excluded_prefixes):
            continue
        swagger_path = re.sub(r"<(?:([^:>]+):)?([^>]+)>", r"{\2}", rule.rule)
        path_params = [
            {
                "name": name,
                "in": "path",
                "required": True,
                "type": "integer" if ptype == "int" else "string",
            }
            for ptype, name in re.findall(r"<(?:([^:>]+):)?([^>]+)>", rule.rule)
        ]
        tag = next((t for prefix, t in tag_rules if rule.rule.startswith(prefix)), "System")
        needs_auth = (
            rule.rule.startswith("/api/admin/")
            or rule.rule == "/api/auth/me"
            or rule.rule.startswith("/api/user/")
            or rule.rule.startswith("/mcp")
        )
        for method in sorted(rule.methods - {"HEAD", "OPTIONS"}):
            op = {
                "tags": [tag],
                "summary": rule.endpoint.replace(".", " ").replace("_", " ").title(),
                "responses": {"200": {"description": "Success"}},
            }
            params = list(path_params)
            if method in ("POST", "PUT", "PATCH"):
                params.append({"name": "body", "in": "body", "schema": {"type": "object"}})
            if params:
                op["parameters"] = params
            if needs_auth:
                op["security"] = [{"Bearer": []}]
            paths.setdefault(swagger_path, {})[method.lower()] = op
    return paths


def create_app(config_class=Config):
    """Application Factory Pattern khởi tạo Flask App."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Đảm bảo nhận diện đúng IP client đằng sau Reverse Proxy / Cloudflare / Nginx
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_port=1, x_prefix=1)

    # Đảm bảo thư mục uploads tồn tại
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    # Khởi tạo các extensions
    db.init_app(app)
    jwt.init_app(app)
    limiter.init_app(app)
    socketio.init_app(app)

    # Thiết lập Structured Logging chuyên nghiệp
    from app.utils.logger import setup_logger
    setup_logger(app)
    
    # Cấu hình CORS chặt chẽ theo origins quy định trong Config / .env
    cors.init_app(
        app,
        resources={r"/*": {"origins": app.config['CORS_ORIGINS']}},
        supports_credentials=True,
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"]
    )

    # Đăng ký Blueprints với tiền tố /api
    from app.routes.auth import auth_bp
    from app.routes.profile import profile_bp
    from app.routes.posts import posts_bp
    from app.routes.user_library import user_library_bp
    from app.routes.series import series_bp
    from app.routes.media import media_bp
    from app.routes.content import content_bp
    from app.routes.admin_users import admin_users_bp
    from app.routes.notifications import notifications_bp
    from app.routes.system import system_bp
    from app.routes.mcp import mcp_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(profile_bp, url_prefix="/api")
    app.register_blueprint(posts_bp, url_prefix="/api")
    app.register_blueprint(user_library_bp, url_prefix="/api")
    app.register_blueprint(series_bp, url_prefix="/api")
    app.register_blueprint(media_bp, url_prefix="/api")
    app.register_blueprint(content_bp, url_prefix="/api")
    app.register_blueprint(admin_users_bp, url_prefix="/api")
    app.register_blueprint(notifications_bp, url_prefix="/api")
    app.register_blueprint(system_bp, url_prefix="")
    app.register_blueprint(mcp_bp, url_prefix="")

    # Khởi tạo Swagger API Docs sau khi đã đăng ký toàn bộ blueprints
    swagger_config = {
        "headers": [],
        "specs": [
            {
                "endpoint": "apispec_1",
                "route": "/apispec_1.json",
                "rule_filter": lambda rule: True,
                "model_filter": lambda tag: True,
            }
        ],
        "static_url_path": "/flasgger_static",
        "swagger_ui": True,
        "specs_route": "/apidocs/",
    }
    swagger_template = {
        "info": {
            "title": "AllinOneBlog API",
            "version": "1.0.0",
        },
        "uiversion": 3,
        "securityDefinitions": {
            "Bearer": {
                "type": "apiKey",
                "name": "Authorization",
                "in": "header",
                "description": "JWT Authorization header using the Bearer scheme. Example: 'Bearer {token}'",
            }
        },
        "paths": _build_swagger_paths(app),
    }
    Swagger(app, config=swagger_config, template=swagger_template)

    # Tự động tạo bảng & tài khoản admin/demo mặc định nếu database trống (cho deploy Render)
    with app.app_context():
        try:
            db.create_all()
            # Tự động bổ sung cột permissions_json nếu DB cũ chưa có
            try:
                from sqlalchemy import inspect, text
                inspector = inspect(db.engine)
                cols = [c["name"] for c in inspector.get_columns("users")]
                if "permissions_json" not in cols:
                    db.session.execute(text("ALTER TABLE users ADD COLUMN permissions_json TEXT DEFAULT '[]'"))
                    db.session.commit()
                if "is_deleted" not in cols:
                    db.session.execute(text("ALTER TABLE users ADD COLUMN is_deleted BOOLEAN DEFAULT FALSE NOT NULL"))
                    db.session.commit()
                if "deleted_at" not in cols:
                    db.session.execute(text("ALTER TABLE users ADD COLUMN deleted_at TIMESTAMP"))
                    db.session.commit()
                if "mcp_tokens" in inspector.get_table_names():
                    mcp_cols = [c["name"] for c in inspector.get_columns("mcp_tokens")]
                    if "user_id" not in mcp_cols:
                        db.session.execute(text("ALTER TABLE mcp_tokens ADD COLUMN user_id INTEGER"))
                        db.session.commit()
                if "posts" in inspector.get_table_names():
                    post_cols = [c["name"] for c in inspector.get_columns("posts")]
                    if "translation_group_id" not in post_cols:
                        db.session.execute(text("ALTER TABLE posts ADD COLUMN translation_group_id VARCHAR(64)"))
                        db.session.commit()
                    if "title_en" not in post_cols:
                        db.session.execute(text("ALTER TABLE posts ADD COLUMN title_en VARCHAR(255) DEFAULT ''"))
                        db.session.commit()
                    if "excerpt_en" not in post_cols:
                        db.session.execute(text("ALTER TABLE posts ADD COLUMN excerpt_en TEXT DEFAULT ''"))
                        db.session.commit()
                    if "content_en" not in post_cols:
                        db.session.execute(text("ALTER TABLE posts ADD COLUMN content_en TEXT DEFAULT ''"))
                        db.session.commit()
                if "profile" in inspector.get_table_names():
                    profile_cols = [c["name"] for c in inspector.get_columns("profile")]
                    if "headline_en" not in profile_cols:
                        db.session.execute(text("ALTER TABLE profile ADD COLUMN headline_en VARCHAR(200) DEFAULT ''"))
                        db.session.commit()
                    if "bio_en" not in profile_cols:
                        db.session.execute(text("ALTER TABLE profile ADD COLUMN bio_en TEXT DEFAULT ''"))
                        db.session.commit()
                if "projects" in inspector.get_table_names():
                    project_cols = [c["name"] for c in inspector.get_columns("projects")]
                    if "title_en" not in project_cols:
                        db.session.execute(text("ALTER TABLE projects ADD COLUMN title_en VARCHAR(255) DEFAULT ''"))
                        db.session.commit()
                    if "description_en" not in project_cols:
                        db.session.execute(text("ALTER TABLE projects ADD COLUMN description_en TEXT DEFAULT ''"))
                        db.session.commit()
                    if "content_en" not in project_cols:
                        db.session.execute(text("ALTER TABLE projects ADD COLUMN content_en TEXT DEFAULT ''"))
                        db.session.commit()
                if "albums" in inspector.get_table_names():
                    album_cols = [c["name"] for c in inspector.get_columns("albums")]
                    if "title_en" not in album_cols:
                        db.session.execute(text("ALTER TABLE albums ADD COLUMN title_en VARCHAR(255) DEFAULT ''"))
                        db.session.commit()
                    if "description_en" not in album_cols:
                        db.session.execute(text("ALTER TABLE albums ADD COLUMN description_en TEXT DEFAULT ''"))
                        db.session.commit()
            except Exception:
                db.session.rollback()
            from app.models import User
            admin_user = User.query.filter_by(username="admin").first()
            if not admin_user:
                admin_user = User(
                    username="admin",
                    email="admin@allinoneblog.dev",
                    role="admin"
                )
                admin_user.set_password("Admin@123456")
                db.session.add(admin_user)
                db.session.commit()
                app.logger.info("Auto-seeded default admin: admin / Admin@123456")

            demo_u = User.query.filter_by(username="demouser").first()
            if not demo_u:
                demo_u = User(
                    username="demouser",
                    email="user@allinoneblog.dev",
                    role="user"
                )
                demo_u.set_password("User@123456")
                db.session.add(demo_u)
                db.session.commit()
                app.logger.info("Auto-seeded default demo user: demouser / User@123456")
        except Exception as e:
            app.logger.error(f"Error ensuring initial database tables: {e}")

    # Đăng ký SocketIO event handlers & Realtime Service
    from app.services import realtime_service

    # Thiết lập Security Headers (Chống Clickjacking, MIME-sniffing, XSS)
    @app.after_request
    def set_security_headers(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['X-XSS-Protection'] = '1; mode=block'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        return response

    # Global Error Handlers (Xử lý lỗi an toàn không để lộ Stack Trace & Ghi log chi tiết)
    import traceback
    from flask import g

    @app.errorhandler(400)
    def bad_request(error):
        g.error_detail = str(error)
        return jsonify({"success": False, "message": "Bad request.", "error": str(error)}), 400

    @app.errorhandler(401)
    def unauthorized(error):
        g.error_detail = "Unauthorized access"
        return jsonify({"success": False, "message": "Unauthorized access."}), 401

    @app.errorhandler(403)
    def forbidden(error):
        g.error_detail = "Access forbidden"
        return jsonify({"success": False, "message": "Access forbidden."}), 403

    @app.errorhandler(404)
    def not_found(error):
        g.error_detail = "Resource not found"
        return jsonify({"success": False, "message": "Resource not found."}), 404

    @app.errorhandler(429)
    def ratelimit_handler(e):
        desc = getattr(e, 'description', '')
        g.error_detail = f"Rate limit exceeded: {desc}"
        
        # Ghi log audit an toàn nếu bị spam tần suất cao
        try:
            from app.services.audit_service import AuditService
            AuditService.log(
                action="Rate limit exceeded",
                feature="Bảo mật / Chống DDoS",
                status="failed",
                failure_reason=desc or "Vượt quá ngưỡng request cho phép",
                req=None
            )
        except Exception:
            pass

        response = jsonify({
            "success": False, 
            "message": "Too many requests. Please try again in a few minutes.",
            "message_en": f"Rate limit exceeded: {desc}. Please try again later.",
            "message_vi": "Bạn đã gửi yêu cầu quá nhiều lần. Vui lòng thử lại sau ít phút.",
            "error": "rate_limit_exceeded"
        })
        response.status_code = 429
        # Bổ sung Retry-After header (mặc định 60s hoặc theo window của limiter)
        retry_after = getattr(e, 'retry_after', 60)
        response.headers['Retry-After'] = str(retry_after)
        return response

    @app.errorhandler(500)
    def internal_error(error):
        g.error_detail = str(error)
        g.error_traceback = traceback.format_exc()
        return jsonify({"success": False, "message": "Internal server error."}), 500

    return app
