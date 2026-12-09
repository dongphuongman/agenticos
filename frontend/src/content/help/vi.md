# Nexa – Hướng dẫn sử dụng

## 1. Giới thiệu và bố cục màn hình

Nexa là nền tảng AI agent của tổ chức, tại https://nexa.dxvn.tech. Mỗi agent là một trợ lý có hướng dẫn, model, công cụ và ngân sách riêng; bạn trò chuyện với agent, giao việc, duyệt các hành động quan trọng và để agent chạy tự động theo lịch.

**Đăng nhập**

1. Mở https://nexa.dxvn.tech trên trình duyệt (hoặc ứng dụng Nexa trên máy Mac).
2. Đăng nhập bằng tài khoản quản trị viên đã mời bạn vào tổ chức.
3. Sau khi đăng nhập, bạn vào thẳng màn hình Chat. Thanh bên trái là nơi đi tới mọi tính năng.

**Thanh bên trái** chia làm các nhóm:

| Nhóm | Mục | Dùng để |
| --- | --- | --- |
| Đầu trang | Chọn tổ chức (ví dụ OPC), **New chat**, tìm kiếm | Đổi tổ chức, mở chat mới, tìm nhanh |
| Làm việc hằng ngày | Overview, Chat, Inbox | Xem tổng quan, trò chuyện, xử lý việc chờ duyệt |
| Projects | Danh sách dự án, All projects | Gom file, hướng dẫn và chat theo dự án |
| Build & manage | Agents, Workflows, Routines, Event sources, Datasets, Apps | Tạo và vận hành agent, quy trình, lịch chạy |
| Kiến thức | Knowledge bases, Tables, Skills, Context, Documents | Tài liệu, bảng dữ liệu và kỹ năng cho agent |
| Theo dõi | Activity, Standup, Background work | Xem các lượt chạy và việc chạy nền |
| Kết nối | Integrations, Channels, Remote agents, Vault, Sandboxes | MCP, Telegram/Slack, khoá bí mật, máy ảo cho agent |
| Cuối trang | Chuông thông báo, phiên bản, tài khoản | Thông báo, cài đặt cá nhân, đăng xuất |

![Màn hình chính: thanh bên trái và ô chat](/help/guide/02-chat-new.webp)

*Hình 1. Màn hình chính: thanh bên trái, danh sách chat, ô nhập tin nhắn.*

Mẹo: bấm biểu tượng thu gọn cạnh logo để ẩn thanh bên; gõ `/` trong ô chat để mở lệnh nhanh.

## 2. Tổng quan (Overview)

Trang Overview cho biết agent của bạn đã chạy bao nhiêu lần, tỉ lệ thành công, việc đang chờ bạn duyệt và chi phí trong kỳ.

1. Bấm **Overview** ở thanh bên.
2. Chọn phạm vi ở các tab: **Me** (của bạn), **Organization** (cả tổ chức), **Deployment** (cả hệ thống, chỉ quản trị viên).
3. Đổi khoảng thời gian ở nút **Last 30 days** góc phải.
4. Đọc thẻ **Your period**: *Your runs* (số lượt chạy), *Finished* (tỉ lệ hoàn thành và số lượt lỗi), *Needs your review* (việc chờ duyệt), *Spent* (chi phí).
5. Làm các bước trong **Finish setup** để hoàn tất cài đặt tổ chức: ai được tham gia, bắt buộc xác thực hai bước, ngân sách tháng, thương hiệu…
6. Kéo xuống để xem **Briefing** (đề xuất chủ động của agent), các mẹo **Discover Nexa**, **Continue where you left off**, **Projects** và **Your agents**.

![Trang Overview](/help/guide/01-overview.webp)

*Hình 2. Trang Overview: thẻ Your period, Finish setup và Briefing.*

Nút **New chat** góc phải mở ngay một cuộc trò chuyện mới.

## 3. Chat với agent

Chat là nơi bạn giao việc cho agent bằng lời. Agent có thể tra cứu, viết, phân tích file, chạy code trong sandbox và giao việc cho agent khác.

### Bắt đầu một cuộc trò chuyện

1. Bấm **New chat** ở thanh bên.
2. Chọn agent ở nút tên agent dưới ô nhập (mặc định là **Nexa**, trợ lý chung của tổ chức).
3. Chọn model ở nút model bên phải (ví dụ claude-opus-5-5) nếu muốn khác model mặc định của agent.
4. Gõ yêu cầu vào ô **Message** rồi nhấn Enter. Dùng Shift+Enter để xuống dòng mà không gửi.
5. Hoặc bấm một gợi ý có sẵn bên dưới (Explain it in 3D, Compare then chart it, Make a calculator…).

### Đính kèm file, làm trong dự án, gọi thoại

Bấm nút **+** bên trái ô nhập:

- **Attach file**: gửi file (PDF, Excel, ảnh…) để agent đọc.
- **Work in a project**: chuyển chat vào một dự án để dùng file và hướng dẫn chung của dự án.
- **Call …**: nói chuyện bằng giọng nói, khi agent bật thẻ Voice.

![Menu nút +](/help/guide/03-chat-plus.webp)

*Hình 3. Menu nút +: Attach file, Work in a project, Call.*

Nút micro bên phải cho phép đọc thay vì gõ.

### Lệnh nhanh với dấu /

Gõ `/` ở đầu ô nhập để mở danh sách lệnh; dùng mũi tên và Enter để chạy, Esc để đóng.

| Lệnh | Tác dụng |
| --- | --- |
| `/clear` | Xoá màn hình |
| `/regen` | Trả lời lại |
| `/settings` | Mở cài đặt chat |
| `/summarize` | Tóm tắt cuộc trò chuyện |
| `/explain` | Giải thích câu trả lời gần nhất cho dễ hiểu |

![Danh sách lệnh /](/help/guide/04-chat-slash.webp)

*Hình 4. Gõ / để mở danh sách lệnh nhanh.*

Gõ `@` để nhắc tới một agent khác ngay trong tin nhắn.

### Chế độ phê duyệt

Bấm biểu tượng chiếc khiên cạnh nút model để chọn mức kiểm soát cho cuộc trò chuyện này:

| Chế độ | Khi nào dùng |
| --- | --- |
| **Follow the agent** (mặc định) | Theo quy tắc duyệt đã cấu hình trong agent |
| **Ask about everything** | Muốn duyệt từng lần agent dùng công cụ |
| **Approve everything** | Bỏ qua các lần duyệt không bắt buộc; lần duyệt bắt buộc vẫn hỏi |

![Chế độ phê duyệt](/help/guide/05-chat-approval-mode.webp)

*Hình 5. Ba chế độ phê duyệt của một cuộc trò chuyện.*

Khi agent cần duyệt (ví dụ trước khi `git_push` vào nhánh chính), một thẻ hiện ngay trong chat với nút **Approve** / **Reject**.

### Đọc kết quả và lịch sử

- Câu trả lời hiện dạng văn bản, bảng, code. Dòng *Talked it through with …* cuối câu trả lời cho biết agent đã giao việc cho agent nào; bấm vào để xem chi tiết.
- Cột **Chats** liệt kê các cuộc trò chuyện theo ngày. Các biểu tượng trên cột: tìm kiếm, lọc và sắp xếp, **Board** (xem chat dạng bảng theo trạng thái), tạo chat mới, thu gọn cột.
- Biểu tượng thư mục góc trên bên phải mở các file agent đã tạo trong cuộc trò chuyện.

![Kết quả một cuộc trò chuyện](/help/guide/06-chat-result.webp)

*Hình 6. Câu trả lời của agent, có bảng kết quả và dòng "Talked it through with…" khi agent giao việc cho agent khác.*

## 4. Inbox: duyệt việc agent đề xuất

Inbox gom mọi việc cần bạn quyết định: yêu cầu phê duyệt, kết quả routine, đề xuất của agent. Số bên cạnh chữ Inbox ở thanh bên là số việc đang chờ.

1. Bấm **Inbox** ở thanh bên.
2. Lọc theo tab: **All**, **Urgent** (gấp), **Routine results** (kết quả chạy định kỳ), **Suggestions** (đề xuất), **Done** (đã xử lý).
3. Đọc thẻ yêu cầu: tên bước cần duyệt, nội dung agent soạn, workflow nguồn, ngày và người được chỉ định duyệt.
4. Sửa trực tiếp nội dung trong ô soạn thảo nếu cần. **Show changes** cho xem phần bạn đã sửa, **Restore original** trả lại bản của agent.
5. Chọn một trong ba nút:
   - **Approve**: chấp nhận, quy trình chạy tiếp.
   - **Reject**: từ chối, quy trình dừng.
   - **Reject with feedback**: từ chối kèm góp ý để agent làm lại.
6. **Open approvals** mở danh sách đầy đủ các yêu cầu phê duyệt; **Inbox preferences** chọn loại thông báo bạn muốn nhận.

![Inbox](/help/guide/07-inbox.webp)

*Hình 7. Một yêu cầu phê duyệt trong Inbox, với các nút Approve, Reject, Reject with feedback.*

## 5. Projects: dự án

Một dự án gom file, hướng dẫn và các cuộc trò chuyện của một việc kéo dài. Mọi chat trong dự án đều đọc hướng dẫn của dự án và làm việc trên file của nó.

### Tạo dự án

1. Bấm **All projects** ở thanh bên, rồi **New project** (hoặc dấu **+** cạnh chữ Projects).
2. Nhập **Name** (tên dự án).
3. Chọn **Project sandbox**:
   - **Stored files only**: agent đọc và ghi file nhưng không chạy code.
   - Một sandbox chạy được code, khi dự án cần build hay chạy chương trình.
4. Chọn **Who works in it**: **Everyone** (cả tổ chức), **Only me** (chỉ bạn và người được chia sẻ sau), hoặc **Some people** (phòng ban và người bạn chọn).
5. Mở **Instructions and defaults** để viết hướng dẫn chung và chọn agent mặc định.
6. Bấm **Create**.

![Tạo dự án](/help/guide/10-project-new.webp)

*Hình 8. Hộp thoại New project.*

### Làm việc trong dự án

Trang dự án có các tab:

| Tab | Nội dung |
| --- | --- |
| **Chats** | Các cuộc trò chuyện trong dự án; **New chat** để mở chat mới |
| **Tasks** | Danh sách việc của dự án |
| **Resources** | Tài nguyên dùng chung (agent, knowledge base…) |
| **Files** | File dùng chung; tải lên hoặc xem file agent tạo |
| **Apps** | Ứng dụng agent dựng từ câu trả lời |
| **Workflow runs** | Các lượt chạy workflow của dự án |
| **Settings** | Tên, hướng dẫn, quyền truy cập, sandbox |

![Trang dự án](/help/guide/09-project-detail.webp)

*Hình 9. Trang một dự án với các tab Chats, Tasks, Resources, Files, Apps, Workflow runs, Settings.*

- **Share**: mời người khác vào dự án.
- **Automate task updates**: để agent tự cập nhật tiến độ các task.

Lưu ý: chat trong dự án không được `git_push` lên GitHub. Việc cần đẩy code lên GitHub nên làm trong chat thường.

## 6. Agents: tạo và cấu hình agent

Mỗi agent là một bản cấu hình có phiên bản: hướng dẫn, model, công cụ, giới hạn chi phí. Bạn sửa bản nháp, thử, rồi **Publish** để mọi người dùng bản mới.

### Xem danh sách agent

1. Bấm **Agents** ở thanh bên.
2. Tìm theo tên ở ô **Search agents**; lọc theo **Projects**, phạm vi (**All**) hoặc **Filters** (tag).
3. Mỗi thẻ cho biết tên, phạm vi (Organization), mô tả và ngày sửa. Dấu chấm than màu cam nghĩa là agent cần chú ý (ví dụ có lượt chạy lỗi).
4. Bấm biểu tượng bút chì để sửa, dấu **…** để xem thêm thao tác.

![Danh sách agent](/help/guide/11-agents.webp)

*Hình 10. Trang Agents.*

### Tạo agent mới

1. Bấm **New agent**.
2. Nhập **Name**. Tên tạo ra handle `@ten-agent`, dùng khi nhắc trong chat, Slack và API; handle không đổi được sau khi tạo.
3. Chọn **Who can find it**: Everyone, Only me hoặc Some people.
4. Bấm **Create** để tạo bản nháp với 21 công cụ khuyến nghị, hoặc **Create with Agent Builder** để mô tả bằng lời và để Agent Builder dựng giúp.

![Tạo agent](/help/guide/12-agent-new.webp)

*Hình 11. Hộp thoại New agent.*

Cách khác: **Agent templates** (tạo từ mẫu có sẵn) hoặc **Import agent** (nhập file YAML xuất từ Nexa khác).

### Cấu hình agent

Trang agent có các tab sau; khung **Test** bên phải cho trò chuyện thử với bản nháp (vẫn tính phí như lượt chạy thường).

| Tab | Việc cần làm |
| --- | --- |
| **Build** | Viết **Instructions** (hướng dẫn cho agent, có thể dùng biến như `{{agent_name}}`); chọn **Model**, provider và model dự phòng |
| **Toolbox** | Bật/tắt từng **capability** theo nhóm (Everyday work, Knowledge and memory…); biểu tượng cài đặt trên mỗi thẻ để cấu hình và đặt mức duyệt |
| **MCP servers** | Gắn các kết nối MCP (GitHub, Google Drive…) cho agent |
| **Limits** | **Monthly (USD)** (ngân sách tháng), **Max steps per run**, chống lặp vòng gọi tool, **Code mode** |
| **Availability** | Nơi người ta gặp agent: **Website widget**, **Hosted page**, **Raw WebSocket**, **Public API**, và **Chat apps** (Telegram, Slack…) |
| **Evals** | Chạy bộ kiểm thử để so sánh chất lượng giữa các phiên bản |
| **Knowledge gaps** | Câu hỏi agent không trả lời được từ tài liệu |
| **History** | Các phiên bản đã publish, khôi phục bản cũ |

![Tab Build](/help/guide/13-agent-build.webp)

*Hình 12. Tab Build: Instructions, Model, và khung Test bên phải.*

![Tab Toolbox](/help/guide/14-agent-toolbox.webp)

*Hình 13. Tab Toolbox: bật/tắt capability theo nhóm.*

![Tab Limits](/help/guide/15-agent-limits.webp)

*Hình 14. Tab Limits: ngân sách tháng, số bước tối đa, chống lặp vòng.*

![Tab Availability](/help/guide/16-agent-availability.webp)

*Hình 15. Tab Availability: nơi người dùng gặp agent.*

### Thử và publish

1. Gõ câu hỏi vào khung **Test**, hoặc bấm một gợi ý (What it is for, Something outside its job, Who it says it is).
2. Khi ưng ý, bấm **Publish**. Nhãn dưới tên (ví dụ *Up to date with agent v23*) cho biết bản nháp đã trùng bản publish chưa.
3. **Open in chat** mở ngay một cuộc trò chuyện thật với agent.

## 7. Workflows: quy trình tự động

Workflow là chuỗi bước nối nhau trên một bản vẽ: bước kích hoạt, bước AI, bước chờ người duyệt, bước gửi thông báo. Dùng khi việc lặp lại theo cùng một trình tự, ví dụ xử lý khiếu nại khách hàng.

### Tạo workflow

1. Bấm **Workflows** ở thanh bên, rồi **New workflow** (hoặc **Workflow templates** để bắt đầu từ mẫu, **Import** để nhập file).
2. Trên bản vẽ, bấm **Add step** và chọn bước bắt đầu trong nhóm **START** (13 loại kích hoạt: chạy tay, theo lịch, khi có sự kiện…).
3. Bấm dấu **+** ở cổng ra của mỗi bước để thêm bước tiếp theo. Bảng chọn bước có ô **Search steps** và các nhóm:
   - **AI**: Run an agent, Models, Decision models, Knowledge.
   - **FLOW**: rẽ nhánh, vòng lặp, chờ, workflow con, xử lý lỗi, **Ask for approval** (chờ người duyệt, có hai lối ra Approved/Rejected), Finish.
   - **DATA**: Tables, Data, Transform, Files, Code (Python/JS).
   - **APPS AND THE WEB**: Gmail, Google Calendar, Drive, Docs, Sheets, Outlook, OneDrive, Excel, Word, Teams…
4. Bấm vào một bước để cấu hình nó ở bảng bên phải. Dòng kiểm tra phía dưới báo **No problems** khi workflow hợp lệ.
5. Bấm **Test draft** để chạy thử bản nháp.
6. Bấm **Publish** để đưa vào sử dụng. Nhãn *Draft, not published* biến mất sau khi publish.

![Danh sách workflow](/help/guide/17-workflows.webp)

*Hình 16. Trang Workflows.*

![Trình chỉnh sửa workflow](/help/guide/18-workflow-editor.webp)

*Hình 17. Bản vẽ workflow với các bước AI, duyệt và thông báo.*

![Bảng chọn bước](/help/guide/18-workflow-palette.webp)

*Hình 18. Bảng Add step với các nhóm START, AI, FLOW, DATA, APPS.*

Thanh công cụ dưới bản vẽ có thu phóng, công cụ kéo/chọn, **fit view** và lưới. Trên trang danh sách, mỗi thẻ có **Runs** (lịch sử chạy), **Duplicate** và menu **…**.

Bước **Ask for approval** sẽ gửi yêu cầu vào **Inbox** của người duyệt (xem mục 4).

## 8. Routines: cho agent chạy theo lịch

Routine gửi một tin nhắn cố định cho agent theo lịch hoặc khi có sự kiện, ví dụ "Tổng hợp tin 8h sáng hằng ngày". Kết quả về **Inbox → Routine results**.

### Tạo routine chạy theo lịch

1. Bấm **Routines** ở thanh bên, rồi **New routine** và chọn một kiểu:
   - **Run on a schedule**: chạy theo lịch.
   - **Run when an event arrives**: chạy khi một nguồn sự kiện (mục 9) nhận dữ liệu.
   - **Monitor and inform**: theo dõi và báo tin; cần quản trị viên bật *Allow read-only monitoring routines* trong cài đặt tổ chức.
2. Chọn **Agent** sẽ chạy.
3. Nhập **Name** (không bắt buộc) và **Message**: câu lệnh agent nhận mỗi lần chạy. **Preview** để xem trước.
4. Chọn **How often**: Every 15 min, Hourly, Every 6 hours, Daily, Weekdays, Weekly hoặc Custom (biểu thức cron).
5. Chọn **Time** và **Time zone** (ví dụ Asia/Ho_Chi_Minh).
6. Mở **More options** / **Advanced options** nếu cần: lịch sử hội thoại dùng chung hay riêng từng lượt, **Version policy** (luôn dùng bản agent mới nhất hay giữ bản cố định).
7. Bấm **Create**. Hoặc dùng **Start from a template**.

![Tạo routine](/help/guide/19-routines-new.webp)

*Hình 19. Hộp thoại tạo routine theo lịch.*

### Quản lý routine

Mỗi dòng routine có các nút:

| Nút | Tác dụng |
| --- | --- |
| **Run now** | Chạy ngay một lần |
| **Edit** | Sửa tin nhắn, lịch, múi giờ |
| **Pause** / **Resume** | Tạm dừng hoặc chạy lại |
| Biểu tượng khiên | Xem quyền routine được dùng |
| **Delete** | Xoá routine |

![Danh sách routine](/help/guide/19-routines.webp)

*Hình 20. Trang Routines với các nút Run now, Edit, Pause/Resume.*

Mục **Background work** ở thanh bên cho thấy các việc đang chạy nền (tab *In progress*) và đã xong (*History*).

## 9. Kết nối: Integrations, Channels, Event sources, Remote agents

### Integrations (MCP): cho agent dùng công cụ bên ngoài

Trang **Integrations** có 183 kết nối: Google, Microsoft, Slack, GitHub, Linear, Notion, Odoo, PostgreSQL…

1. Bấm **Integrations** ở thanh bên.
2. Tìm dịch vụ ở ô **Search integrations** hoặc lọc bằng **Filters**.
3. Bấm **Connect** trên thẻ dịch vụ và đăng nhập tài khoản của dịch vụ đó. Với GitHub, kết nối bằng tài khoản của chính bạn thì agent mới `git_clone`/`git_push` được thay bạn.
4. Gắn kết nối vào agent ở tab **MCP servers** của agent (mục 6).

![Integrations](/help/guide/22-integrations.webp)

*Hình 21. Trang Integrations: tìm dịch vụ và bấm Connect.*

Máy chủ MCP riêng: bấm **Add a custom server**, nhập **Name**, **Tool prefix**, **Server URL**, chọn dùng chung một tài khoản hay mỗi người tài khoản riêng, ai được dùng, kiểu xác thực (None / API token / OAuth), rồi **Connect & check**.

### Channels: đưa agent lên ứng dụng chat

1. Bấm **Channels**, rồi **Add channel**.
2. Chọn **Platform**: Telegram, Slack, Microsoft Teams, Google Chat, Discord, Mattermost, Matrix, WhatsApp, Email, SMS (Twilio), iMessage.
3. Chọn **Manual setup** và nhập thông tin bot của nền tảng (tên, bot token, địa chỉ máy chủ…), rồi **Register**.
4. Mở agent → tab **Availability** → **Chat apps** để cho agent trả lời trên kênh đó.

![Thêm kênh](/help/guide/23-channels-new.webp)

*Hình 22. Hộp thoại Add channel: chọn nền tảng chat.*

### Event sources: nhận sự kiện từ hệ thống khác

Nguồn sự kiện là một webhook URL; hệ thống khác gửi JSON vào đó để kích hoạt routine hoặc workflow.

1. Bấm **Event sources**, rồi tạo nguồn mới.
2. Nhập **Name**, chọn **Provider** (Custom webhook, GitHub, Linear, HubSpot, Zendesk).
3. Chọn **Authentication** (HMAC SHA-256, Basic Auth, API Key, Standard Webhooks) và **Secret** để xác thực người gửi.
4. Bấm **Create source**, sao chép webhook URL vào hệ thống gửi.
5. Tạo routine kiểu **Run when an event arrives** (mục 8) hoặc bước START tương ứng trong workflow.

![Tạo nguồn sự kiện](/help/guide/21-event-sources-new.webp)

*Hình 23. Hộp thoại tạo nguồn sự kiện (webhook).*

### Remote agents

Đăng ký agent ở hệ thống khác theo chuẩn A2A: bấm **Register a remote agent**, nhập **Agent card address** (URL có `/.well-known/agent-card.json`), rồi **Register an agent**. Agent của Nexa có thể giao việc cho agent đó.

### Vault và Sandboxes (quản trị viên)

- **Vault** giữ khoá API và token đã mã hoá: **Add key**, **Connect account**; mỗi khoá có **Manage access**, **Rotate**, **Delete**. Giá trị khoá không bao giờ hiện lại.
- **Sandboxes** là máy ảo nơi agent chạy code: tab **Connections** (nơi chạy sandbox) và **Running** (sandbox đang chạy, giới hạn số lượng).

## 10. Kiến thức và dữ liệu cho agent

| Mục | Dùng để | Cách tạo |
| --- | --- | --- |
| **Knowledge bases** | Agent trả lời từ tài liệu của tổ chức, có trích nguồn | **Create knowledge base**: tên, ai được tìm, provider embedding, cách đọc tài liệu (PyMuPDF, LlamaParse, LiteParse, Docling) → **Create**, rồi tải file lên |
| **Tables** | Bảng dữ liệu có cột kiểu rõ ràng mà agent đọc và ghi | **New table**: tên, ai được xem, cột và kiểu cột, hoặc **Start from a CSV file** → **Create table** |
| **Skills** | Cách làm việc chuẩn của nhóm (review code, viết trang…) | **New skill**, **Skill gallery** hoặc **Import package**; trên thẻ bấm **Add to an agent** |
| **Context** | Kiến thức nền luôn gắn với agent (sơ đồ sản phẩm, quy định…) | **New context file** → **Add to an agent** |
| **Documents** | Mọi file agent đã tạo, nhóm theo cuộc trò chuyện | Không tạo tay; tìm, lọc, **Download**, **Open folder** |
| **Datasets** | Bộ câu hỏi mẫu để kiểm thử agent (Evals) | **New dataset** → thêm câu hỏi (Cases), cách chấm (Grading), rồi chạy **Evals** ở trang agent |
| **Apps** | Ứng dụng nhỏ agent dựng từ câu trả lời | Agent có capability Apps tự publish; app riêng tư cho đến khi bạn chia sẻ |

**Quy trình gợi ý để agent trả lời từ tài liệu:**

1. Vào **Knowledge bases** → tạo knowledge base → tải tài liệu lên; **Parse** để xem trước cách Nexa cắt tài liệu, **Index** để đưa vào tìm kiếm.
2. Mở agent → tab **Toolbox** → bật capability tìm kiếm kiến thức và chọn knowledge base vừa tạo.
3. **Publish** agent và hỏi thử trong chat.
4. Xem tab **Knowledge gaps** của agent để biết câu nào chưa có tài liệu trả lời.

![Tạo knowledge base](/help/guide/24-knowledge-new.webp)

*Hình 24. Hộp thoại Create knowledge base.*

![Tạo bảng](/help/guide/25-tables-new.webp)

*Hình 25. Hộp thoại New table.*

![Skills](/help/guide/26-skills.webp)

*Hình 26. Trang Skills với nút Add to an agent trên mỗi thẻ.*

## 11. Cài đặt cá nhân và quản trị tổ chức

### Cài đặt cá nhân

1. Bấm tên của bạn ở cuối thanh bên. Menu có **Appearance**, **Language**, **Profile & settings**, **Admin** (chỉ quản trị viên) và **Log out**.
2. Chọn **Profile & settings**. Các tab: **Profile**, **Account & security**, **Subscriptions**, **Memory**, **Browser sign-ins**, **Notifications**, **Slash commands**, **API & MCP**.
3. Trong **Profile**, điền **What your agents know about you**: vai trò, múi giờ, việc đang làm, ngày và giờ làm việc. Agent dùng thông tin này để trả lời sát hơn.
4. Đổi giao diện sáng/tối và chủ đề (Standard, Glass, Graphite, Midnight, Paper) ở phần Appearance.
5. **Memory** cho xem và xoá những gì agent ghi nhớ về bạn; **Account & security** để đổi mật khẩu và bật xác thực hai bước.

![Cài đặt cá nhân](/help/guide/37-settings-profile.webp)

*Hình 27. Profile & settings: thông tin cá nhân và "What your agents know about you".*

### Quản trị tổ chức (chủ sở hữu và quản trị viên)

1. Bấm tên tổ chức ở đầu thanh bên (ví dụ **OPC**) → **Manage organizations**, rồi mở tổ chức. Tại đây cũng chuyển giữa các tổ chức hoặc tạo tổ chức mới.
2. Dùng các tab:

| Tab | Việc cần làm |
| --- | --- |
| **Members** | **Invite teammate** hoặc **Invite link** để mời người; xem vai trò, trạng thái 2FA |
| **Roles** | Vai trò và quyền của từng vai trò |
| **Groups** / **Directory** | Phòng ban, đồng bộ thư mục người dùng |
| **Budget and approvals** | Ngân sách tháng và quy tắc phê duyệt |
| **Security** | Bắt buộc xác thực hai bước, chính sách đăng nhập |
| **Account activity** | Nhật ký hoạt động (audit) |
| **Data retention** | Thời gian lưu dữ liệu |
| **AI & services** | Bật AI Architect, Daily briefing & suggestions, routine theo dõi, giọng nói, giới hạn chi tiêu tháng, đơn vị tiền tệ |

![Cài đặt tổ chức](/help/guide/38-org-settings.webp)

*Hình 28. Cài đặt tổ chức, tab AI & services.*

### Theo dõi hoạt động và chi phí (Activity)

1. Bấm **Activity** ở thanh bên.
2. Tab **Runs**: mọi lượt chạy với trạng thái, agent, người hỏi, kênh, model, chi phí, thời gian. Lọc bằng **Filters**, chọn cột bằng **Columns**, xuất bằng **Export CSV**.
3. Tab **Approvals**: các bước đang chờ bạn duyệt và lịch sử đã duyệt.
4. Tab **Spend**: tổng chi, chi từ đầu tháng, chi phí mỗi lượt chạy, biểu đồ chi theo thời gian và phân bổ theo agent/model.

![Chi phí](/help/guide/31-activity-spend.webp)

*Hình 29. Activity → Spend: tổng chi và biểu đồ chi theo thời gian.*

## 12. Standup, ứng dụng desktop và mẹo

### Standup

Trang **Standup** cho thấy các agent đang làm gì theo thời gian thực, như một cuộc họp nhóm. Chuyển cách xem bằng **Call** (khung hình từng agent), **Tree** (cây giao việc) hoặc **Sessions**; bấm **Turn on sound** để nghe.

![Standup](/help/guide/32-standup.webp)

*Hình 30. Trang Standup.*

### Ứng dụng Nexa trên desktop

- Cài ứng dụng Nexa, đăng nhập cùng tài khoản web.
- Ứng dụng chạy dưới thanh menu, báo thông báo macOS khi có việc cần bạn duyệt, kể cả khi cửa sổ đang ẩn.
- Bảng Standup mở được trong một cửa sổ nổi nhỏ riêng.
- Lần đầu, cho phép Nexa gửi thông báo trong System Settings → Notifications.

### Mẹo dùng hiệu quả

- Giao việc cụ thể: nêu kết quả mong muốn, định dạng, giới hạn ("không push vào main").
- Viết nhiều bước trong một tin nhắn thì xuống dòng bằng Shift+Enter; Enter sẽ gửi ngay.
- Việc dài ngày: đặt trong Project và dùng Routine để agent tự làm tiếp theo giờ.
- Đặt **Monthly (USD)** cho từng agent để không vượt ngân sách; theo dõi ở **Activity → Spend**.
- Bật duyệt (**Ask about everything** hoặc duyệt riêng từng công cụ) cho hành động có tác động ra ngoài: gửi email, push code, ghi dữ liệu.
