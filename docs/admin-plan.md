# Kế hoạch trang quản trị (`/admin`)

Trạng thái: **Giai đoạn 0–4 đã xong** và đã lên production. Giai đoạn 5 là tùy chọn.

## Quyết định đã chốt

| Vấn đề | Quyết định |
|---|---|
| Gói Vercel | **Hobby**: analytics chỉ giữ 1 tháng, 50K sự kiện/tháng, không có custom events, cron chạy tối đa 1 lần/ngày. |
| Cron | **Một cron mỗi ngày** tổng hợp dữ liệu thành một bản ghi `daily_snapshots`. Bạn tải dữ liệu về máy từ trang *Tải dữ liệu*. |
| Ngôn ngữ admin | Tiếng Việt |
| Thông báo | Hiện **ngay trong admin** (huy hiệu "mới kể từ lần vào trước"). Email tóm tắt hằng ngày là tùy chọn, gửi trong cùng lần chạy cron và chỉ gửi khi có gì mới. |
| Lưu log | Neon Postgres (cài qua Vercel Marketplace) + Drizzle ORM |
| Analytics | Vercel Web Analytics + Web Analytics API (`/v1/query/web-analytics/visits/aggregate`) |
| Đăng nhập | Username + mật khẩu băm bằng scrypt trong biến môi trường. Phiên là JWT (jose) trong cookie `HttpOnly`, `SameSite=Strict`, `Path=/admin`, hết hạn sau 8 giờ. |

## Kiến trúc

```
Khách ──► Site (Next 16, Vercel)
           ├─ /api/chat ─┐
           ├─ /api/match ├─► after() ghi log ─────────────► Postgres (Neon)
           ├─ /api/track ┘                                     ▲
           ├─ contact action ──────────────────────────────────┤
           └─ @vercel/analytics ─► Vercel Web Analytics        │
                                       │ REST API               │
Bạn ─► /admin/login ─► /admin ─────────┴────────────────────────┘
                         └─► Upstash Redis (rate limit, chi phí AI, công tắc, lần vào trước)
Vercel Cron (1 lần/ngày) ─► /api/cron/daily ─► daily_snapshots + xóa dữ liệu cũ + email tùy chọn
```

Nguyên tắc: việc ghi log **không bao giờ làm chậm hay làm hỏng request của khách**. Log được ghi trong `after()` và nuốt mọi lỗi. Không có `DATABASE_URL` thì site chạy y như cũ.

## Lộ trình

### ✅ Giai đoạn 0: Hạ tầng
- `lib/db/schema.ts`: các bảng `chat_sessions`, `chat_turns`, `feedback`, `match_runs`, `contact_messages`, `events`, `app_errors`, `daily_snapshots`, `audit_log`. Migration nằm trong `drizzle/`.
- `lib/db/index.ts`: client neon-http. Là `null` khi chưa có `DATABASE_URL`.
- `lib/privacy.ts`: băm IP bằng HMAC, phân loại thiết bị, lấy host của referrer.
- Lệnh: `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:studio`.

### ✅ Giai đoạn 1: Đăng nhập
- `pnpm admin:hash` in ra `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, `IP_HASH_SECRET`, `CRON_SECRET`.
- `proxy.ts` chuyển hướng sớm. Việc kiểm tra thật là `verifySession()` (`lib/admin/session.ts`), được gọi trong layout của panel và trong từng action.
- Giới hạn đăng nhập: 5 lần / 15 phút mỗi IP, 30 lần / giờ cho tất cả IP cộng lại. Ở production, không có Redis thì không cho đăng nhập.
- Đổi mật khẩu hoặc `SESSION_SECRET` sẽ đăng xuất mọi phiên.
- `/admin` có header `X-Robots-Tag: noindex` và `Cache-Control: no-store`. Trang Tổng quan hiện chi phí AI hôm nay và trạng thái các dịch vụ.

### ✅ Giai đoạn 2: Ghi log
- Chat: nhận `id` mà `useChat` đã gửi sẵn trong body. Ghi `chat_sessions` và `chat_turns` trong `onFinish` (`text`, `steps` → tools và sources, usage → chi phí, độ trễ). Các lượt bị rate limit hoặc hết ngân sách cũng được ghi.
- Match: ghi cả lượt trúng cache, lượt không có bằng chứng và lượt lỗi.
- Contact: lưu song song với việc gửi qua Resend, có cột `delivered`.
- `/api/track` (dùng `sendBeacon`, không cookie, có rate limit): `cv_download`, `chat_open`, `project_open`, `locale_switch`, `outbound`.
- Nút 👍/👎 trong chat dock gửi vào bảng `feedback`.
- Thông báo quyền riêng tư ở chat dock và form match, đủ 3 ngôn ngữ trong `messages/*.json`.
- Thêm `@vercel/analytics` vào layout của site công khai.
- Làm sớm từ Giai đoạn 4: cron `/api/cron/daily` (19:00 UTC) xóa nội dung của khách cũ hơn 90 ngày, đúng như thông báo đã ghi (`lib/admin/retention.ts`). Hộp thư và nhật ký thao tác giữ 365 ngày.
- E2E chạy với `DATABASE_URL` rỗng để không ghi vào log thật. Muốn test việc ghi log thì đặt `E2E_DATABASE_URL` trỏ tới một branch Neon riêng.

### ✅ Giai đoạn 3: Giao diện chính
- Tổng quan: các ô số liệu 7 ngày (visitors, pageviews, phiên chat, lượt match, tin nhắn, lỗi), biểu đồ theo ngày, top trang, nguồn truy cập, quốc gia, thiết bị. Lấy từ Vercel API, cache 10 phút. Dữ liệu cũ hơn 1 tháng lấy từ `daily_snapshots`.
- Hội thoại: danh sách có lọc (ngày, locale, quốc gia, trạng thái, 👎, không có nguồn) và tìm kiếm. Trang chi tiết phát lại hội thoại kèm tool calls, nguồn, token, chi phí.
- Phân tích JD: danh sách kèm điểm và trạng thái cache. Trang chi tiết hiện JD và đúng kết quả khách đã thấy.
- Hộp thư: tin nhắn liên hệ với trạng thái mới / đã đọc / đã trả lời.
- Hành vi: sự kiện theo loại và theo ngày.
- Thông báo trong admin: mốc thời gian lần vào trước lưu trong Redis (`admin:seen`). Huy hiệu ở thanh điều hướng đếm hội thoại, lượt match, tin nhắn và lỗi mới. Trang Tổng quan có dòng "Mới kể từ lần vào trước".
- Đã làm thêm: trang **Hệ thống** (trạng thái dịch vụ, lỗi gần đây, nhật ký đăng nhập), và mục "Yêu cầu hay bị thiếu" (30 ngày) trên trang Phân tích JD.
- Ghi chú: lượt xem trang Vercel tính theo ngày UTC. Hobby chỉ giữ 1 tháng, nên ở chế độ 30 ngày không có số "so với kỳ trước" cho lượt truy cập.

### ✅ Giai đoạn 4: Cron, tải dữ liệu, điều khiển
- `/api/cron/daily` (yêu cầu `Authorization: Bearer $CRON_SECRET`), cấu hình trong `vercel.json` `crons`, chạy 1 lần/ngày:
  1. Lấy số liệu Vercel Analytics của hôm qua: tổng lượt, theo trang, referrer, quốc gia, thiết bị.
  2. Đếm số dòng log của hôm qua theo từng bảng, cộng chi phí AI.
  3. Ghi một dòng vào `daily_snapshots`.
  4. ✅ Xóa log cũ hơn 90 ngày (đã có). Snapshot thì giữ lại.
  5. Nếu đã bật trong Cài đặt và có gì mới: gửi một email tóm tắt qua Resend.
- Tải dữ liệu: chọn khoảng ngày, tải **một file** (JSON hoặc ZIP chứa các file CSV) gồm snapshots cùng dữ liệu thô của chats, matches, events và contact.
- Cài đặt: công tắc tắt/mở chat và match (cờ trong Redis, có hiệu lực ngay), ngân sách AI theo ngày, xóa cache match, bật/tắt email tóm tắt, xem nhật ký thao tác.
- Insights: các câu hỏi không tìm được nguồn hoặc bị 👎, các câu hỏi lặp lại, các yêu cầu JD hay bị đánh "none". Đây là gợi ý nên viết thêm nội dung gì.
- Cài đặt nằm trong Redis hash `admin:settings` (`lib/settings.ts`). Local và production **dùng chung** Redis, nên đổi cài đặt ở máy cũng đổi trên site thật.
- Trang Cài đặt có thêm: gửi thử email tóm tắt, chụp số liệu hôm qua ngay. Mọi thao tác đều ghi vào `audit_log` và hiện ở trang Hệ thống.
- Cookie phiên dùng `SameSite=Lax` (không phải Strict) để link `/admin` trong email tóm tắt không bắt đăng nhập lại.

### Giai đoạn 5 (tùy chọn)
2FA bằng TOTP. Nút tạo bản nháp bài viết (GitHub Action → PR với `draft: true`). Biến hội thoại lỗi thành ca kiểm thử agent.

## Cài đặt

1. Vercel → Storage → Marketplace → **Neon** → kết nối với project. `DATABASE_URL` sẽ được thêm tự động. Kéo về máy: `vercel env pull .env.local`, hoặc chép tay.
2. `pnpm db:migrate`
3. `pnpm admin:hash`, rồi dán kết quả vào `.env.local` và Vercel → Settings → Environment Variables.
4. Từ Giai đoạn 3: tạo `VERCEL_TOKEN` (có hạn dùng, giới hạn đúng team) và lấy `VERCEL_PROJECT_ID` trong Project Settings. Bật Web Analytics cho project.
5. Deploy, rồi vào `/admin`.
