# Nexa

Nexa là nền tảng AI agent tự host dành cho tổ chức. Mỗi tổ chức (tenant) có thành viên, agent, kiến thức, ngân sách và nhật ký riêng. Thành viên tạo agent ngay trên trình duyệt, giao cho agent hướng dẫn, mô hình và công cụ, rồi làm việc với agent qua chat, API HTTP và các kênh nhắn tin. Quản trị viên quyết định ai được dùng agent nào, agent được tiêu bao nhiêu và việc nào phải có người duyệt trước khi chạy.

- Bản đang chạy: [nexa.dxvn.tech](https://nexa.dxvn.tech)
- Giao diện: tiếng Việt và tiếng Anh

Nexa được xây dựng trên [AgenticOS](https://github.com/vstorm-co/agenticos), một nền tảng agent mã nguồn mở, và phát hành theo cùng giấy phép Apache 2.0 (xem phần Giấy phép bên dưới).

![Trang Tổng quan](frontend/public/help/guide/01-overview.webp)

_Trang Tổng quan: số lần chạy, tỷ lệ hoàn thành, việc đang chờ bạn duyệt và chi phí trong kỳ, cùng danh sách các bước thiết lập còn lại._

## Tính năng chính

### Chat với agent

Chọn agent và mô hình ngay trong ô soạn tin, đính kèm tệp, dùng lệnh gạch chéo và xem từng công cụ agent đã gọi. Agent có thể giao việc cho agent khác (subagent) và trả lại kết quả tổng hợp.

![Chat với agent](frontend/public/help/guide/06-chat-result.webp)

_Một cuộc chat: agent báo cáo từng công cụ đã chạy, chạy ở đâu và kết quả ra sao._

### Hộp thư và phê duyệt

Việc cần người quyết định được gom vào **Hộp thư**: yêu cầu phê duyệt, kết quả của routine và gợi ý. Người duyệt có thể chấp thuận, từ chối hoặc từ chối kèm góp ý. Sau khi bạn quyết định, lượt chạy trong chat web vẫn tiếp tục trên máy chủ kể cả khi bạn đã đóng tab.

![Hộp thư phê duyệt](frontend/public/help/guide/07-inbox.webp)

_Một yêu cầu phê duyệt trong Hộp thư: xem bản nháp thư trả lời khách hàng rồi chấp thuận hoặc từ chối._

### Agent

Mỗi agent là một bản đặc tả có phiên bản: hướng dẫn, mô hình (kèm mô hình dự phòng), bộ công cụ, máy chủ MCP, giới hạn ngân sách và phạm vi sử dụng. Bạn thử bản nháp ở khung **Test** bên cạnh, bấm **Publish** để phát hành phiên bản mới và có thể xuất đặc tả ra YAML.

![Xây dựng agent](frontend/public/help/guide/13-agent-build.webp)

_Trang xây dựng agent: các thẻ Build, Toolbox, MCP servers, Limits, Availability, Evals và khung thử bản nháp._

### Workflow

Trình soạn workflow dạng sơ đồ: kéo thả các bước như hỏi mô hình, phân loại bằng AI, chờ người duyệt, thông báo cho thành viên và trả kết quả. Workflow có bản nháp, chạy thử và phát hành giống như agent.

![Trình soạn workflow](frontend/public/help/guide/18-workflow-editor.webp)

_Workflow xử lý yêu cầu khách hàng: AI phân loại yêu cầu rồi rẽ nhánh sang soạn trả lời, chờ quản lý duyệt hoặc báo nhóm kinh doanh._

### Routine

Routine cho agent tự chạy theo lịch (hằng ngày, theo biểu thức cron, theo múi giờ) hoặc khi có sự kiện. Kết quả được gửi về Hộp thư. Routine có thể tạm dừng, chạy ngay hoặc sửa bất cứ lúc nào.

![Danh sách routine](frontend/public/help/guide/19-routines.webp)

_Hai routine: tổng hợp tin tức lúc 8 giờ sáng mỗi ngày và một routine theo cron đang tạm dừng._

### Kết nối: tích hợp, MCP và kênh nhắn tin

- **Tích hợp**: danh mục máy chủ MCP có sẵn (Google, Microsoft, Slack, GitHub, Notion, Linear, PostgreSQL...) và nút thêm máy chủ MCP tuỳ chỉnh. Kết nối cá nhân dùng tài khoản của chính người dùng.
- **Kênh**: cùng một agent trả lời trên Slack, Telegram, Google Chat, Microsoft Teams, Discord, Mattermost, WhatsApp, email và nhiều kênh khác.
- **API HTTP và widget nhúng website**.

![Tích hợp](frontend/public/help/guide/22-integrations.webp)

_Trang Tích hợp: tìm, lọc và kết nối các máy chủ MCP._

### Kiến thức

Tạo kho kiến thức, tải tài liệu lên và để agent tìm kiếm trong đó (RAG trên PostgreSQL + pgvector). Mỗi kho chọn được ai có quyền tìm kiếm: mọi người, chỉ mình bạn, hoặc một số phòng ban và người cụ thể. Ngoài ra còn có skill, tệp ngữ cảnh và bảng dữ liệu.

![Tạo kho kiến thức](frontend/public/help/guide/24-knowledge-new.webp)

_Tạo kho kiến thức: đặt tên, chọn ai được tìm kiếm và nhà cung cấp embedding._

### Nexa Standup

Bảng Standup cho thấy agent và các agent được giao việc đang làm gì, từng bước một. Có ba chế độ xem (Call, Tree, Sessions) và có thể đọc to từng dòng bằng giọng nói của trình duyệt.

![Nexa Standup](frontend/public/help/guide/32-standup.webp)

_Bảng Standup ở chế độ Call._

### Ứng dụng desktop

Ứng dụng desktop `Nexa.app` (Tauri, thư mục `desktop/`) mở bảng Standup trong một cửa sổ nổi và báo cho bạn khi có việc cần bạn phê duyệt, kể cả khi cửa sổ đang thu nhỏ vào khay hệ thống.

### Git cho GitHub

Capability `github_git` cho agent các công cụ `git_clone`, `git_fetch` và `git_push` trong sandbox, chạy dưới tài khoản GitHub của chính người dùng (kết nối GitHub trên trang máy chủ MCP). Mã nguồn đi thẳng qua git, không phải đi qua mô hình, nên đẩy được cả dự án lớn trong một lần gọi. Có thể giới hạn agent chỉ được dùng một số owner GitHub.

### Hướng dẫn sử dụng trong ứng dụng

Chọn **Hướng dẫn sử dụng** trong menu tài khoản ở cuối thanh bên, hoặc mở đường dẫn `/help`. Hướng dẫn có tiếng Việt và tiếng Anh, theo ngôn ngữ của giao diện.

## Kiến trúc

| Thành phần | Công nghệ |
|---|---|
| Backend | Python, FastAPI, Pydantic v2, Pydantic AI |
| Cơ sở dữ liệu | PostgreSQL với pgvector |
| Job nền | Hàng đợi trên PostgreSQL, chạy trong worker riêng |
| Lưu trữ khoá-giá trị tạm | Redis |
| Giao diện | Next.js, React, next-intl, bun |
| Ứng dụng desktop | Tauri |

Trong backend, route chỉ gọi service, service điều phối repository. Mọi thông tin bí mật (khoá API, token) được lưu trong vault của nền tảng.

## Chạy trên máy cá nhân

Cần Docker, `uv` và `bun`. Từ thư mục gốc của repo:

```bash
make install                                      # tạo backend/.env từ backend/.env.example, cài phụ thuộc backend
make dev                                          # khởi động postgres, redis, api, worker
make platform-bootstrap BOOTSTRAP_API_KEY=sk-...  # tạo tổ chức, chủ sở hữu, mô hình và một agent
make dev-frontend                                 # chạy giao diện
```

Sau đó mở http://localhost:3000 (API ở http://localhost:8000). `make help` liệt kê các lệnh khác.

## Triển khai

Nexa chạy trên Coolify bằng tệp [docker-compose.coolify.yml](docker-compose.coolify.yml) và build từ nhánh `main` của repo này. Việc merge không tự triển khai: người vận hành bấm **Redeploy** trong Coolify để triển khai mỗi lần.

## Đồng bộ với AgenticOS

1. Tạo nhánh mới từ `main` của Nexa.
2. Merge `main` của AgenticOS vào nhánh đó bằng `git merge`.
3. Giải quyết xung đột từng đoạn một. Trong các tệp bản dịch giao diện (`frontend/messages/*.json`), giữ khoá của cả hai bên.
4. Nếu Alembic có hai head, thêm một migration merge.
5. Merge pull request bằng merge commit, không squash: `gh pr merge --merge --admin`.

## Đóng góp

Pull request tính năng nhắm vào `main` và được squash khi merge. Trước khi sửa mã, đọc [AGENTS.md](AGENTS.md): quy ước kiến trúc, kiểm thử và commit. Bản sửa lỗi có ích cho mọi bản triển khai AgenticOS nên gửi cả lên upstream.

## Giấy phép

[Apache License 2.0](LICENSE), giống AgenticOS. Xem [NOTICE](NOTICE) và [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) về ghi công và các thành phần bên thứ ba. Tên và logo AgenticOS thuộc về chủ sở hữu và không nằm trong phạm vi giấy phép; Nexa không phải bản phát hành chính thức của AgenticOS.
