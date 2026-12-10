<!-- source_sha: e29d1bcf462f -->

# Nexa

<p>
  <a href="README.md">English</a> &middot;
  <a href="README.pl.md">Polski</a> &middot;
  <a href="README.de.md">Deutsch</a> &middot;
  <a href="README.es.md">Español</a> &middot;
  <a href="README.tr.md">Türkçe</a> &middot;
  <b>Tiếng Việt</b>
</p>

Nexa là nền tảng agent AI tự lưu trữ dành cho các đồng đội AI của một công ty. Thành viên tạo agent ngay trên trình duyệt, cấp cho agent chỉ dẫn, mô hình và công cụ, rồi dùng agent trong chat chung, qua HTTP API và trên các kênh nhắn tin. Quản trị viên quyết định ai được dùng từng agent, agent được chi bao nhiêu và hành động nào cần một người phê duyệt.

## Nexa là gì

Nexa là một bản triển khai và fork của [AgenticOS](https://github.com/vstorm-co/agenticos), nền tảng agent mã nguồn mở do Vstorm duy trì. Nexa theo các bản phát hành upstream và hiện đã đồng bộ với AgenticOS 1.118.1. Nexa giữ nguyên kiến trúc upstream, bổ sung một số tính năng riêng và cung cấp console bằng tiếng Anh và tiếng Việt.

Tên và logo AgenticOS thuộc về chủ sở hữu của chúng và không nằm trong phạm vi giấy phép. Nexa không phải là bản phát hành chính thức của AgenticOS.

## Bản triển khai đang chạy

| | |
|---|---|
| Console | [nexa.dxvn.tech](https://nexa.dxvn.tech) |
| API | [nexa-api.dxvn.tech](https://nexa-api.dxvn.tech) |

## Tính năng

### Từ AgenticOS

- **Agent là spec có phiên bản.** Cấu hình chỉ dẫn, mô hình, capability và ngân sách trong console, xuất bản một phiên bản và xuất ra YAML.
- **Một agent, mọi bề mặt.** Chat web, HTTP API, widget nhúng website và các kênh như Slack, Telegram và Google Chat.
- **Tri thức và skill.** Tài liệu tra cứu được (RAG với pgvector), tệp ngữ cảnh và skill dùng lại được.
- **Công cụ.** Kết nối MCP, sandbox cho mã và tệp, trình duyệt thật, subagent và nhóm agent.
- **Quản trị.** Vai trò, nhóm và quyền trên tài nguyên, ngân sách, phê duyệt và nhật ký kiểm toán của mọi lần chạy.
- **Dự án, workflow, bảng ảo và trang đã xuất bản.**

[Tài liệu AgenticOS](https://vstorm-co.github.io/agenticos/) mô tả tất cả những điều trên. Tài liệu có bằng tiếng Anh, Ba Lan, Đức và Tây Ban Nha; chưa có bản tiếng Việt nên các liên kết tài liệu trong README này dẫn tới bản tiếng Anh.

### Bổ sung của Nexa

- **Git cho GitHub.** Capability `github_git` cho agent dùng `git_clone`, `git_fetch` và `git_push` trong sandbox của nó, với danh nghĩa người mà agent đang làm việc cho. Có thể giới hạn agent chỉ dùng những owner GitHub được phép, và token không được gửi tới remote bị chuyển hướng.
- **Nexa Standup.** Bảng standup thay cho văn phòng 3D. Bảng cho thấy từng bước mỗi lần chạy và các agent được giao việc đang làm gì, và có thể đọc to các dòng bằng giọng của trình duyệt.
- **Ứng dụng desktop.** Ứng dụng desktop được build thành `Nexa.app`, mở bảng standup trong một cửa sổ nổi và thông báo các phê duyệt của chính bạn, kể cả khi cửa sổ đang ẩn trong khay hệ thống.
- **Agent khởi đầu `@nexa`.** Agent khởi đầu lấy handle theo tên của bản triển khai.
- **Phê duyệt trong chat web tiếp tục trên máy chủ.** Sau khi có quyết định phê duyệt, lần chạy của chat web vẫn tiếp tục kể cả khi tab trình duyệt đã đóng.
- **Danh sách lần chạy nhanh hơn.** Danh sách lần chạy bỏ qua lịch sử đã cất, và có chỉ mục cho các khóa ngoại phục vụ lưu giữ dữ liệu và cho tổng ngân sách.
- **Tiếng Anh và tiếng Việt.** Console có tiếng Anh và tiếng Việt.
- **Hướng dẫn sử dụng trong ứng dụng.** Console có sẵn hướng dẫn sử dụng song ngữ.

## Hướng dẫn sử dụng

Chọn **Hướng dẫn sử dụng** trong menu tài khoản ở cuối thanh bên, hoặc mở `/help` trong console. Hướng dẫn có bằng tiếng Anh và tiếng Việt, theo ngôn ngữ của console.

## Phát triển cục bộ

Bạn cần Docker, `uv` và `bun`. Tại thư mục gốc của repository:

```bash
make install                                      # create backend/.env from backend/.env.example
make dev                                          # postgres, redis, api, worker, frontend
make platform-bootstrap BOOTSTRAP_API_KEY=sk-...  # an org, an owner, a model, an agent
```

Sau đó mở http://localhost:3000. `make help` liệt kê các target còn lại. Trước khi sửa mã, hãy đọc [AGENTS.md](AGENTS.md). Để cài đặt chỉ bằng Docker, xem [hướng dẫn cài đặt AgenticOS](https://vstorm-co.github.io/agenticos/install/).

## Triển khai và đồng bộ upstream

### Triển khai

Nexa chạy trên Coolify với [docker-compose.coolify.yml](docker-compose.coolify.yml). Bản triển khai được build từ `main`. Merge không tự triển khai: người vận hành khởi động từng lần triển khai thủ công bằng **Redeploy** trong Coolify.

### Đồng bộ upstream

1. Tạo một nhánh từ `main`.
2. Merge `main` của AgenticOS upstream vào nhánh đó bằng `git merge`.
3. Giải quyết từng xung đột theo từng hunk. Trong các catalog thông điệp của frontend, giữ khóa của cả hai phía.
4. Nếu sau đó Alembic có hai head, thêm một migration hợp nhất.
5. Merge pull request bằng merge commit thật, không squash: `gh pr merge --merge --admin`.

## Đóng góp

Pull request tính năng nhắm vào `main` và được squash merge. Bản sửa có ích cho mọi bản triển khai AgenticOS cũng nên gửi lên upstream, `vstorm-co/agenticos`. Xem quy ước trong [CONTRIBUTING.md](CONTRIBUTING.md).

## Giấy phép

[Apache License 2.0](LICENSE), giống AgenticOS. Xem [NOTICE](NOTICE) và [thông báo bên thứ ba](THIRD_PARTY_NOTICES.md) để biết ghi công và các thành phần đi kèm.
