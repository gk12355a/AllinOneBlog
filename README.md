# AllinOneBlog - Personal Portfolio & Modern Tech Blog

> Nền tảng Portfolio & Blog công nghệ cá nhân được xây dựng theo kiến trúc Clean Architecture, giao diện Terminal UI, hỗ trợ song ngữ (VI/EN), bảo mật chuẩn OWASP và tích hợp đầy đủ hệ thống quản trị, xác thực, MCP Server và tương tác xã hội.

## Đường dẫn triển khai (Production)

- **Frontend (Vercel)**: [https://allin-one-blog.vercel.app](https://allin-one-blog.vercel.app)
- **Backend API (Render)**: [https://allinoneblog.onrender.com](https://allinoneblog.onrender.com)
- **Swagger UI (OpenAPI)**: [https://allinoneblog.onrender.com/apidocs/](https://allinoneblog.onrender.com/apidocs/)
- **MCP Server Endpoint**: `https://allinoneblog.onrender.com/mcp`
- **RSS Feed**: [https://allin-one-blog.vercel.app/rss.xml](https://allin-one-blog.vercel.app/rss.xml)
- **Sitemap**: [https://allin-one-blog.vercel.app/sitemap.xml](https://allin-one-blog.vercel.app/sitemap.xml)

---

## Tính năng nổi bật

- **Portfolio & Hồ sơ chuyên nghiệp**: Giới thiệu bản thân, kỹ năng kỹ thuật, timeline học tập & làm việc, hỗ trợ nội dung song ngữ (VI/EN) cho Profile, Projects, Posts, Series, Albums và Videos.
- **Trang Chứng chỉ (Certifications)**: Trưng bày chứng chỉ (CKA, DEVOPS EDU, Google Coursera) kèm xem phóng to, liên kết xác thực online và tải/xem PDF.
- **Blog & Chuỗi bài viết (Series)**: Trình soạn thảo Notion-like WYSIWYG (Tiptap) + Markdown split-screen, ước tính thời gian đọc, mục lục tự động (TOC), chế độ đọc tập trung, nút Copy for LLM và SEO (OpenGraph, JSON-LD, RSS, Sitemap).
- **Tương tác xã hội & Bình luận**:
  - Biểu cảm bài viết (SVG custom), chia sẻ đa nền tảng (Facebook, X, LinkedIn, Telegram, Copy Link).
  - Bình luận đa cấp (Nested Replies) kèm tải ảnh lên Cloudinary.
- **Thư viện cá nhân (My Library)**: Lưu bài viết yêu thích (Bookmarks), lịch sử đã đọc (Reading History) và bài viết đã thích (Liked Posts).
- **Quản trị đa phương tiện & Album ảnh**: Quản lý video, album hình ảnh sự kiện, tích hợp Cloudinary (ảnh & PDF `resource_type="raw"`) và watermark tùy chọn.
- **MCP Server (72 tools)**: Hỗ trợ token theo từng tài khoản (`mcp_...`), phân quyền RBAC đồng bộ với Admin Workspace, upload media (Base64 lên Cloudinary), CRUD đầy đủ cho nội dung, tin nhắn và người dùng.
- **Hệ thống Quản trị Toàn diện (Admin Workspace)**:
  - **Phân trang phổ quát (Universal Pagination)**: Tùy chỉnh số dòng hiển thị trên toàn bộ các tab quản trị.
  - **Quản lý Thành viên & Phân quyền chi tiết**: Tạo user, phân quyền theo từng tab (`permissions_json`), xóa mềm (`is_deleted`), khóa/mở khóa tài khoản, reset mật khẩu kèm thu hồi phiên qua `token_version`, theo dõi online realtime (Socket.IO).
  - **Tin nhắn liên hệ 2 chiều**: Hỗ trợ đính kèm ảnh/file qua Cloudinary cho cả User và Admin, ghi chú nội bộ và trạng thái hội thoại.
  - **Bảo vệ L7 Anti-DDoS & Rate Limiting**: Nhận diện IP thực qua `ProxyFix`, rate limit theo `user_id`/IP, phản hồi `Retry-After` và ghi Audit Log.
- **Bảo mật & Tối ưu hóa**:
  - JWT Authentication, tự động đăng xuất & chuyển hướng `/login` khi token hết hạn (`401`).
  - Mã hóa Base64 nội dung bài viết khi gửi `POST`/`PUT` để tránh Cloudflare WAF chặn nhầm bài kỹ thuật.
  - Chống XSS (Bleach / DOMPurify), CSRF protection, bộ nhớ đệm tăng view chống đếm trùng.

---

## Công nghệ sử dụng

- **Frontend**: React 19, Vite 8, Tailwind CSS v4, Tiptap, Lucide Icons, Axios, React Router v7, Vercel.
- **Backend**: Python 3.11, Flask, Gunicorn (`gthread`), Flask-SocketIO, SQLAlchemy ORM, Flask-JWT-Extended, Flask-Limiter, Flasgger (Swagger), Pillow, Bleach, Render.
- **Cloud & Storage**: Cloudinary (Image, File & PDF storage).
- **Cơ sở dữ liệu**: Neon PostgreSQL (Production) / SQLite (Local).

---

## Cấu trúc nhánh Git (Branch Strategy)

- **`main`**: Nhánh production (Vercel và Render tự động deploy từ nhánh này).
- **`feat/terminal-ui` / `develop`**: Nhánh phát triển giao diện Terminal UI và tính năng mới.

---

## Hướng dẫn chạy thử dự án (Local Development)

```bash
# 1. Khởi chạy Backend (Flask)
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python run.py

# 2. Khởi chạy Frontend (Vite)
cd ../frontend
npm install
npm run dev
```

---

## Tác giả

**Đỗ Trí Kiên**  
*DevOps Engineer | Cloud & Infrastructure Specialist*  
- **Website**: [https://allin-one-blog.vercel.app](https://allin-one-blog.vercel.app)  
- **GitHub**: [@gk12355a](https://github.com/gk12355a)  
- **Email**: kiendotri@gmail.com
