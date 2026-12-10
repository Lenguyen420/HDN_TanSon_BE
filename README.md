# Backend Hội Doanh nghiệp Phường Tân Sơn

## Giấy phép kinh doanh bắt buộc khi đăng ký trên Mini App

`POST /api/v1/public/registrations` yêu cầu `businessLicenseImage` dạng data URL JPG/PNG/WebP. Ảnh sau xử lý tối đa 1 MiB, request JSON tối đa 2 MiB; backend kiểm tra chữ ký ảnh, lưu vào GridFS `registration_documents` và chỉ lưu ID file trong hồ sơ. Nếu ghi hồ sơ thất bại, ảnh được dọn. Ảnh không được đưa vào danh bạ, thông báo hoặc hồ sơ công khai.

Admin đọc ảnh bằng `GET /api/v1/admin/registrations/:id/business-license` với Bearer token hợp lệ; response là ảnh và `Cache-Control: private, no-store`. Danh sách/chi tiết hồ sơ admin có `hasBusinessLicense`; không trả ID GridFS hoặc base64. Hồ sơ cũ và công cụ nhập/sửa dữ liệu admin được giữ tương thích. Deploy backend trước, sau đó admin và Mini App mới để áp dụng trường bắt buộc.

## Sinh nhật doanh nghiệp trong thông báo chung

Feed `/api/v1/public/notification-feed` tự hiển thị lời chúc kỷ niệm thành lập vào đúng ngày theo giờ Việt Nam, lấy `companyFoundedAt` từ hội viên đang hoạt động, chưa xóa. Không sử dụng ngày sinh cá nhân hoặc hồ sơ đăng ký chưa được duyệt. Các hội viên cùng tên doanh nghiệp/ngày thành lập được gộp một thông báo; ID ổn định theo doanh nghiệp, ngày thành lập và năm kỷ niệm. Chỉ hiển thị từ kỷ niệm một năm trở đi, bỏ ngày thiếu/sai/tương lai. Ngày 29/2 được tính vào 28/2 khi năm hiện tại không nhuận.

Thông báo có `scope: "public"`, `source: "company-anniversary"`, `company`, `companyFoundedAt`, `anniversaryYears`; không trả tên cá nhân, số điện thoại hoặc email. Dùng `?source=company-anniversary` để lọc. Thông báo xuất hiện trong hộp thư chung vào ngày kỷ niệm và tự cập nhật khi Mini App mở; không cần OA, tác vụ cron hoặc tin nhắn đẩy ngoài ứng dụng. Cần deploy backend mới lên Vercel để áp dụng.

Điểm danh sự kiện: `POST /api/v1/public/events/:id/check-in` nhận `{token}` từ mã theo dõi đăng ký tham gia. Backend lấy họ tên/đơn vị đã lưu, không cần nhập lại; mã chưa đăng ký bị từ chối. Lịch mở điểm danh và chống ghi nhận trùng vẫn giữ nguyên. Payload có họ tên của client cũ vẫn được hỗ trợ để tương thích, nhưng không ghi đè thông tin đã đăng ký.

Admin và Mini App hiện kết nối backend Vercel tại `https://behdntanson.vercel.app/api/v1`. Không cần chạy backend local. Các lệnh local bên dưới chỉ dùng khi chủ động chuyển cấu hình để phát triển. Thay đổi backend trong repo cần được deploy lên Vercel trước khi frontend dùng được API mới; lưu video vào thư mục uploads yêu cầu máy chủ có ổ đĩa bền vững và không hỗ trợ trên Vercel.

## Thông báo công khai và thông báo riêng

`GET /api/v1/public/notification-feed?page=1&limit=20` trả hộp thư công khai gồm thông báo Hội đã xuất bản và thông báo tự suy ra từ tin tức/sự kiện đã xuất bản, đúng lịch công bố. Không yêu cầu OA, Zalo token hoặc đăng nhập. Có thể lọc `source=announcement|news|events` và tìm `search`. Mỗi mục có `scope: "public"`; tin tức/sự kiện có `related: {category, articleId}` để mở nội dung. ID ổn định nên sửa bài không tạo thông báo trùng hoặc làm mất trạng thái đã đọc. Chuyển về bản nháp/xóa bài thì thông báo tương ứng biến mất. Sự kiện được thông báo theo ngày xuất bản bài, không đợi đến ngày diễn ra.

Thông báo riêng giữ logic cũ: kết quả đăng ký hội viên và tham gia sự kiện chỉ trả qua mã theo dõi bí mật của hồ sơ; inbox quản trị yêu cầu admin; thông báo giao thương vẫn yêu cầu phiên giao thương và kiểm tra người nhận. Feed công khai không đọc hoặc hợp nhất dữ liệu từ các collection riêng này. Endpoint CRUD `/admin/notifications` và `/public/notifications` cũ vẫn hoạt động. Mini App cập nhật hộp thư khi đang mở, không gửi tin nhắn OA hay push khi đóng ứng dụng.

## Chạy local trước khi deploy

Trong thư mục backend, chạy `npm install` nếu chưa cài dependency, sau đó:

```powershell
npm run dev
```

Sổ quỹ Admin sử dụng MongoDB replica set hoặc Atlas. Xem [API Contract quản lý thu chi](docs/finance-api.md) để tích hợp và đối soát số dư khi mở sổ.

Backend chạy ở `http://localhost:4000`, tự khởi động lại khi sửa source hoặc `.env`. Muốn chạy không theo dõi thay đổi, dùng `npm run start:local`. Hai lệnh dùng MongoDB và JWT_SECRET đã cấu hình trong `.env`, không cần deploy trước. Chế độ local bỏ cờ Vercel để lưu video vào thư mục `uploads/introduction-videos/` trên máy.

Kiểm tra `GET http://localhost:4000/api/v1/health`; kết quả đúng là `{"status":"ok","service":"tanson-backend"}`. Nếu dùng Atlas, vẫn cần Internet và IP được cho phép kết nối database.

Mở hai terminal khác để chạy các ứng dụng:

```powershell
# Terminal admin
cd D:\HDN_TanSon_Admin\admin-dashboard
npm run dev

# Terminal Mini App
cd D:\HDN_TanSon\hdntanson
npm start
```

Admin dùng `ASSOCIATION_API_URL=http://localhost:4000/api/v1` trong `.env.local`. Mini App dùng `VITE_API_BASE_URL=/api/v1`, proxy `/api` và `/uploads` tới `http://localhost:4000`. Cần khởi động lại frontend sau khi đổi biến môi trường. Để kiểm tra upload video, mở admin ở `http://localhost:3003`, chọn video và bấm Lưu rồi mở trang Giới thiệu trên Mini App web.

Localhost dùng cho trình duyệt trên cùng máy. Chạy trên điện thoại/Zalo cần địa chỉ backend mà thiết bị truy cập được; localhost trên điện thoại không trỏ về máy tính. `npm start` vẫn là lệnh chạy máy chủ production.

## Video giới thiệu lưu trong uploads

Khi người dùng bấm Lưu, frontend gửi file video bằng FormData tới POST /api/v1/admin/introduction-videos/upload. Backend lưu file vào uploads/introduction-videos/ và cập nhật đường dẫn trong MongoDB. Xem [hướng dẫn tích hợp và triển khai](docs/introduction-video-local.md).

## Ảnh đại diện Hội viên và Ban chấp hành

Hội viên và hồ sơ đăng ký lưu trường `avatar` (URL HTTP(S) hoặc đường dẫn ảnh `uploads/...`). API danh bạ công khai/riêng trả trường ảnh; admin lưu ảnh qua trường URL ảnh đại diện. Ảnh được Mini App gửi cùng đăng ký từ thông tin SDK đã được người dùng cấp quyền và được sao chép sang hội viên khi duyệt.

`PUT /api/v1/public/registration-avatar/:id`, body `{tokens: [...], avatar: "https://..."}`, đồng bộ ảnh còn trống của hồ sơ đăng ký và hội viên tương ứng bằng mã theo dõi. Không tìm hoặc ghép người theo tên/điện thoại, không cấp quyền Zalo, không ghi đè ảnh đã có. Mini App thử đồng bộ khi cả hồ sơ theo dõi và ảnh SDK đã tải xong. Hồ sơ cũ không có ảnh hoặc mã theo dõi phải được admin bổ sung URL ảnh. Không nhận base64 trong trường URL này.

## Tự cập nhật hồ sơ cá nhân

`PUT /api/v1/public/registration-profile/:id` nhận body gồm `tokens` (mã theo dõi trên thiết bị, tối đa 20) và các trường `fullName`, `company`, `phone`, `email`, `birthDate`, `jobTitle`, `companyAddress`, `taxCode`. Chỉ người sở hữu mã theo dõi tương ứng sửa được hồ sơ. Backend từ chối trường ngoài schema, ngày sinh tương lai hoặc mã không khớp.

Nếu hồ sơ đã duyệt, tên/thông tin liên hệ/doanh nghiệp được cập nhật đồng thời vào đúng hội viên tạo từ hồ sơ đó trong transaction. Mã số thuế giữ tại hồ sơ đăng ký. Trạng thái, ngày gia nhập, vai trò, Ban chấp hành và mã hội viên không được sửa bằng API này. Sửa hồ sơ bị từ chối không tự đổi thành pending hoặc approved. Nếu cập nhật hội viên thất bại, thay đổi đăng ký được hoàn tác. API trả lại thông báo và profiles sau khi lưu thành công; Mini App dùng để cập nhật trang Cá nhân ngay.

## Thông báo xét duyệt đăng ký

- `GET /api/v1/admin/registration-inbox?page=1&limit=100`: yêu cầu admin Bearer token, trả thông báo hồ sơ đăng ký và tổng hồ sơ chờ duyệt, có phân trang.
- `POST /api/v1/public/registration-notifications`: body `{tokens: [<mã theo dõi 64 ký tự hex>]}`, tối đa 20 mã; chỉ trả thông báo cho các hồ sơ sở hữu mã tương ứng. Không có API truy cập kết quả bằng ID Zalo chưa xác minh.

Response kết quả trả thêm `profiles` gồm các trường đăng ký, kết quả/lý do xét duyệt và thông tin hệ thống của hội viên tạo từ đúng hồ sơ đó. Mã theo dõi hợp lệ mới đọc được dữ liệu cá nhân; không trả hash, mã theo dõi, ID Zalo hoặc tài khoản người duyệt. Các trường hội viên được đọc lại từ database nên thay đổi của admin được cập nhật ở trang Cá nhân. Việc xem hồ sơ qua mã theo dõi không tạo quyền đăng nhập hoặc tự liên kết tài khoản Zalo. Lý do từ chối hiện là trường tùy chọn, tối đa 1000 ký tự.
- `POST /api/v1/public/registrations` nhận thêm `notificationToken` tùy chọn. Mini App sinh mã bằng CSPRNG và lưu trên thiết bị trước khi gửi; backend chỉ lưu SHA-256 trong trường ẩn `notificationTokenHash`. Không trả mã/hash cho admin hay API công khai khác.

Thông báo được suy ra trực tiếp từ bản ghi đăng ký đã commit, gồm sự kiện tiếp nhận và duyệt/từ chối. Approval dùng transaction hiện tại nên lỗi tạo hội viên không sinh thông báo duyệt giả; callback lặp không tạo sự kiện trùng. Các ID sự kiện ổn định để frontend lưu trạng thái đã đọc. Backend không tự gán quyền hội viên cho hồ sơ SDK chưa xác minh.

Admin và Mini App polling mỗi 5 giây khi ứng dụng hiển thị, cập nhật ngay khi quay lại tab; đây là cập nhật trong ứng dụng, chưa có push khi đóng Zalo. Không cần WebSocket hoặc tiến trình nền thường trực trên Vercel. Mã theo dõi là bí mật đọc kết quả, gửi trong body POST, không đặt trong URL. Giữ bí mật trên thiết bị; xóa bộ nhớ/đổi thiết bị mất khả năng theo dõi. Hồ sơ cũ không có token không tự nhận kết quả theo luồng này. Triển khai backend trước, sau đó admin và Mini App.

## Webhook Zalo Mini App

Backend nhận `POST /api/v1/webhooks/zalo-mini-app` từ Zalo Open APIs. Đặt `ZALO_MINI_APP_API_KEY` bằng API Key của Mini App trên môi trường backend. Backend dùng ID mặc định của Mini App Tân Sơn là `629753398902689039` khi `ZALO_MINI_APP_ID` trống hoặc sai định dạng. `ZALO_APP_ID` và `ZALO_APP_SECRET` hiện dùng cho các luồng xác thực riêng. Sau khi triển khai backend, chọn ứng dụng tương ứng trong Mini App Center, vào **Open APIs → Quản lý APIs** và lưu Webhook URL `https://behdntanson.vercel.app/api/v1/webhooks/zalo-mini-app`. [Hướng dẫn cấu hình webhook của Zalo](https://docs.zaloplatforms.com/docs/MA/openApis/open/webhook/intergration-webhook).

Webhook xác minh `X-ZEvent-Signature` theo đặc tả của Zalo và đối chiếu Mini App ID. Với `user.revoke.consent`, backend xóa hồ sơ SDK thuộc cặp Mini App ID và User ID nếu lần lưu hồ sơ diễn ra trước hoặc đúng thời điểm rút quyền. Zalo có thể gửi lại cùng sự kiện. Các bản ghi cũ chưa gắn Mini App ID, hồ sơ xác thực Zalo, hồ sơ đăng ký và hội viên vẫn theo các luồng quản lý dữ liệu tương ứng. Các sự kiện khác có chữ ký hợp lệ được xác nhận đã nhận. [Đặc tả sự kiện rút quyền](https://docs.zaloplatforms.com/docs/MA/openApis/open/webhook/eventRevokeAndRemoveUserData).

## Mini App: lưu tên/ảnh SDK chưa xác minh

Các bản Mini App cũ gọi `POST /api/v1/public/zalo-profiles` sau khi người dùng cho phép `scope.userInfo`. Body nhận `{miniAppId, zaloUserId, name, avatar}`. Backend đối chiếu `miniAppId` với cấu hình và upsert theo cặp Mini App ID và User ID trong collection `zalo_sdk_profiles`. Endpoint vẫn chấp nhận body thiếu `miniAppId`. Hồ sơ có `verificationStatus=unverified`, `source=mini-app-sdk` và thời điểm báo cấp quyền.

Endpoint không xác thực quyền sở hữu ID hoặc chứng minh việc cấp quyền; dữ liệu client gửi là thông tin tham khảo có thể bị giả mạo, không được dùng để xác thực, liên kết hội viên hoặc cấp quyền admin. Không lưu chung/ghi đè collection `zalo_users` đã xác minh. Endpoint không công khai đọc danh sách hồ sơ, từ chối trường ngoài schema và giới hạn tần suất ghi. Lần cấp quyền tiếp theo cập nhật tên/ảnh cùng ID báo cáo. Ảnh lưu dưới dạng URL, không tải file ảnh về backend. Backend chỉ báo thành công sau khi MongoDB ghi xong.

Không cần chuyển VPS để dùng chế độ lưu SDK này. Deploy lại cả backend và Mini App; kiểm tra request `/public/zalo-profiles` trả HTTP 200, `verificationStatus: unverified`, `linked: false`, `member: null` và bản ghi trong Atlas → `zalo_sdk_profiles`.

Mini App hiện dùng `POST /api/v1/public/zalo-profiles/me` sau khi SDK xác nhận quyền `scope.userInfo`. Body nhận `{zaloUserId, name, avatar}`. Header `Authorization: Bearer <mã thiết bị>` chứa mã ngẫu nhiên 32 byte dưới dạng 64 ký tự hex. Backend dùng cùng Mini App ID với webhook và lưu theo Mini App ID, Zalo User ID và giá trị băm của mã thiết bị.

`PATCH /api/v1/public/zalo-profiles/me` dùng cùng mã và nhận `{zaloUserId, name?, avatar?}`. Có thể cập nhật từng trường. Ảnh mới là JPEG dạng data URL tối đa 200.000 ký tự. Khi SDK gửi lại tên và ảnh Zalo, API vẫn trả tên và ảnh đã chỉnh sửa nếu có. Mất mã khi xóa dữ liệu Mini App hoặc chuyển thiết bị sẽ tạo hồ sơ riêng. Webhook rút quyền xóa các bản ghi tương ứng của người dùng trên các thiết bị theo thời điểm sự kiện.

Khi đổi ảnh và thiết bị có mã theo dõi của hồ sơ hội viên đang hoạt động, Mini App gửi thêm `memberRegistration: {id, tokens}` trong cùng yêu cầu. Backend lưu ảnh cho hồ sơ cá nhân, hồ sơ đăng ký và danh bạ hội viên trong cùng giao dịch. Phản hồi có `memberAvatar: {registrationId, memberId, avatar}`, trong đó `avatar` là đường dẫn ảnh trên máy chủ. Tên hiển thị do người dùng chỉnh sửa chỉ áp dụng cho hồ sơ cá nhân.

## Lỗi Zalo -501 và triển khai backend tại Việt Nam

Mã `-501` từ `graph.zalo.me` nghĩa là Zalo hạn chế thông tin cá nhân vì IP gọi API không nằm trong Việt Nam, không phải token người dùng hết hạn. Backend trả HTTP 503 với hướng dẫn phù hợp và không ghi hồ sơ chưa xác minh. Nguồn: https://stc-developers.zdn.vn/docs/v2/social-api/tham-khao/ma-loi.

Để lấy tên/ảnh/số điện thoại và lưu MongoDB, chạy backend trên VPS có IP Việt Nam. Đổi Vercel từ Mỹ sang Singapore/Hong Kong vẫn không phải IP Việt Nam. Không dùng dữ liệu tên/ảnh/ID do client tự gửi thay cho bước xác minh. Cấu hình bên dưới di chuyển toàn bộ backend, admin và Mini App vẫn giữ nơi triển khai hiện tại.

1. Tạo VPS Linux Ubuntu có IPv4 public **tại Việt Nam**; cấu hình khởi đầu 2 vCPU, 2 GB RAM. Xác nhận vị trí IP với nhà cung cấp và thử lời gọi Zalo thật sau khi triển khai. Cài Docker Engine và Compose plugin theo https://docs.docker.com/engine/install/ubuntu/.
2. Chọn domain backend thuộc quyền quản lý của bạn, ví dụ `api.tenmiencuaban.vn`. Tạo bản ghi DNS A trỏ domain tới IPv4 VPS. Trong firewall, cho phép TCP 80/443 và SSH từ IP quản trị; không mở cổng 4000. Docker có thể quản lý firewall riêng, nên ưu tiên quy tắc firewall của nhà cung cấp. `behdntanson.vercel.app` là domain Vercel cấp, không thể chuyển DNS của nó tới VPS.
3. Clone repo trên VPS, vào thư mục backend chứa `package.json`, sao chép `.env.example` thành `.env` và điền các giá trị thật. Chỉ file `.env` trên máy chủ giữ bí mật; không commit vào Git.

~~~env
BACKEND_DOMAIN=api.tenmiencuaban.vn
MONGODB_URI=<URI Atlas hiện tại>
JWT_SECRET=<giữ nguyên khóa hiện tại nếu muốn giữ phiên>
ADMIN_USERNAME=<tên admin hiện tại>
ADMIN_PASSWORD=<mật khẩu cấu hình, ít nhất 12 ký tự>
ADMIN_NAME=Quản trị viên Tân Sơn
CORS_ORIGINS=https://<domain-admin>,https://h5.zdn.vn
ZALO_APP_ID=<Zalo App ID>
ZALO_APP_SECRET=<App Secret cùng ứng dụng>
ZALO_REDIRECT_URI=https://api.tenmiencuaban.vn/api/v1/auth/zalo/callback
~~~

Các giá trị trong dấu `<...>` phải được thay bằng dữ liệu thật. CORS phải là origin thật đang chạy Mini App, xem Origin trong request; có thể thêm origin dev khi cần. Không đưa `VERCEL=1` vào `.env` VPS. Trong Atlas Network Access, thêm IPv4 VPS dạng `/32` và kiểm tra Database User có quyền đọc/ghi database hiện tại.

4. Chạy tại gốc repo:

~~~bash
docker compose --env-file .env -f deploy/vietnam/compose.yaml up -d --build
docker compose --env-file .env -f deploy/vietnam/compose.yaml ps
docker compose --env-file .env -f deploy/vietnam/compose.yaml logs --tail=100 backend caddy
~~~

Dockerfile chạy Node.js 22 với user thường. Compose dùng Caddy tự cấp HTTPS cho domain hợp lệ; backend chỉ mở trong mạng Docker. Caddy là một proxy hop; `TRUST_PROXY_HOPS=1` do Compose đặt. Nếu tự chạy thêm proxy khác cần cấu hình đúng số hop, không đặt trust proxy=true. `Forwarded` không được dùng để nhận dạng client; dùng `X-Forwarded-For` theo chuỗi proxy tin cậy. Trên Vercel, app tự đặt một hop vì Vercel ghi lại header này. Bộ đếm rate limit hiện nằm trong từng instance.

Compose đặt `IMAGE_STORAGE=mongodb`, ảnh mới lưu GridFS trong Atlas nên không cần ổ uploads trên VPS. Ảnh cũ đã nằm GridFS vẫn đọc được khi dùng cùng database. Nếu còn ảnh local uploads thì cần chuyển lên GridFS trước khi tắt máy chủ cũ. Caddy giữ chứng chỉ trong Docker volume.

5. Mở `https://api.tenmiencuaban.vn/api/v1/health`, phải nhận HTTP 200 và `status: ok`. Health xác nhận MongoDB, chưa xác nhận IP có được Zalo chấp nhận.
6. Đổi `ASSOCIATION_API_URL` của admin và `VITE_API_BASE_URL` của Mini App sang `https://api.tenmiencuaban.vn/api/v1`, build/deploy lại. Nếu chạy Mini App local, đổi `target` trong `vite.config.mts` sang host backend mới. Cho phép domain backend mới trong cấu hình mạng Zalo Mini App và cập nhật callback Web OAuth trên Zalo Developers.
7. Trên điện thoại, chọn Cá nhân/Đăng kí và cấp quyền. Kiểm tra request `/api/v1/member/session` trả 200 và bản ghi được upsert vào collection `zalo_users`. Từ chối số điện thoại vẫn có thể lưu tên/ảnh; lấy số thật cần App Secret hợp lệ. Không cần gửi token hoặc bí mật lên chat. Chỉ ngừng backend cũ sau khi đã kiểm tra admin, Mini App, ảnh và database trên máy chủ mới.

Máy phát triển hiện không có Docker nên cấu hình container chưa được chạy thử tại đây. Không có VPS/IP Việt Nam thì chưa thể xác nhận việc lấy thông tin Zalo thật đã hoạt động.

## Đăng nhập Zalo OAuth trên web

Backend Express hỗ trợ OAuth v4 theo mẫu controller Zalo với PKCE SHA-256. Tài liệu giao thức: https://docs.zaloplatforms.com/docs/Social/social-api/tham-khao/user-access-token-v4.

Thêm Environment Variables trên Vercel backend:

~~~env
ZALO_APP_ID=<App ID của ứng dụng Zalo Social Login>
ZALO_APP_SECRET=<App Secret của cùng ứng dụng>
ZALO_REDIRECT_URI=https://behdntanson.vercel.app/api/v1/auth/zalo/callback
~~~

Giữ `JWT_SECRET` ít nhất 32 ký tự; khóa này cũng được dùng để dẫn xuất khóa mã hóa token Zalo. Đổi khóa sẽ vô hiệu các phiên OAuth đang có. Trong Zalo Developers → ứng dụng → Đăng nhập → Web, đăng ký chính xác callback URL trên rồi redeploy backend. Không dùng ID Official Account thay App ID. Không đưa App Secret vào frontend.

| Method | Đường dẫn | Chức năng |
| --- | --- | --- |
| GET | `/api/v1/auth/zalo/login` | Mở bằng điều hướng trình duyệt để chuyển sang trang cấp quyền Zalo |
| GET | `/api/v1/auth/zalo/callback` | Zalo trả code/state, backend đổi code và xác minh hồ sơ, trả JSON người dùng/hội viên và đặt cookie phiên |
| GET | `/api/v1/auth/zalo/me` | Kiểm tra danh tính hiện tại bằng cookie phiên |
| POST | `/api/v1/auth/zalo/logout` | Thu hồi phiên và xóa cookie |

State/verifier lưu trong MongoDB, ràng buộc cookie trình duyệt, hết hạn sau 10 phút và chỉ được sử dụng một lần. Phiên cookie HttpOnly, SameSite=Lax, Secure trên HTTPS sống tối đa 15 phút (không vượt thời hạn token Zalo). MongoDB chỉ giữ hash mã phiên và token Zalo được mã hóa AES-256-GCM; không trả access/refresh token ra JSON hoặc URL. Không tự làm mới token; hết phiên thì đăng nhập lại. Callback hiện trả JSON, chưa chuyển về một trang frontend cụ thể.

Các API `/member/identity`, `/member/members` và `/member/session` nhận cookie OAuth hoặc Bearer token từ Mini App. Kiểm tra hội viên đang hoạt động ở mỗi yêu cầu; đăng nhập Zalo không tạo quyền admin hay tự tạo hồ sơ hội viên. OAuth web không tự cung cấp số điện thoại; luồng Mini App xin quyền tên/ảnh/số điện thoại bằng SDK vẫn giữ nguyên. Không giả định ID từ hai ứng dụng Zalo khác nhau tương đương: phải dùng đúng ứng dụng đã cấu hình.

Cookie SameSite=Lax dùng cho web cùng site; frontend khác site cần một luồng chuyển tiếp cùng origin trước khi dùng cookie. Không chỉ thêm `credentials: include` để vượt giới hạn cookie cross-site. Khi phát triển localhost có thể dùng callback HTTP localhost với cùng đường dẫn nếu môi trường không phải production và đã đăng ký callback tương ứng trên Zalo.

Kiểm thử OAuth dùng MongoDB tạm và giả lập phản hồi máy chủ Zalo: PKCE, chống CSRF, state một lần, token mã hóa, phiên qua instance, thu hồi/hết hạn và phân quyền. Đăng nhập Zalo thật cần cấu hình ứng dụng và thử bằng tài khoản đã cấp quyền.

Express 5 + JavaScript ES Modules + Mongoose + MongoDB, cùng công nghệ chính với dự án job-portal/server. Mã nguồn ở thư mục hdn_tanson_be; frontend Next.js ở D:\HDN_TanSon_Admin\admin-dashboard.

## Chạy với MongoDB Atlas

1. Mở file .env có sẵn. Điền MONGODB_URI bằng URI Atlas có database riêng, ví dụ tanson_association. URI không được bắt đầu bằng dấu #, phải có dạng mongodb+srv://.../tanson_association?... (không dùng nguyên dấu ...).
2. Trong Atlas, tạo Database User có quyền readWrite trên database này và cho phép địa chỉ IP của máy chạy backend. Mật khẩu có ký tự đặc biệt phải được mã hóa URL trong URI.
3. Kiểm tra ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_NAME trong .env. ADMIN_PASSWORD tối thiểu 12 ký tự. JWT_SECRET đã được tạo ngẫu nhiên; không đưa .env lên Git.
4. Chạy các lệnh tại thư mục này:

~~~powershell
npm install
npm run start:dev
~~~

Backend mặc định chạy ở http://127.0.0.1:4000/api/v1. GET /api/v1/health trả ok khi MongoDB đang kết nối; trả HTTP 503 nếu mất kết nối.

Lần chạy đầu tạo tài khoản quản trị nếu username chưa có. Việc đổi ADMIN_PASSWORD trong .env không đặt lại mật khẩu tài khoản đã tồn tại. Không có API đăng ký quản trị công khai. JavaScript chạy trực tiếp. npm run build kiểm tra cú pháp; production chạy npm start; cấu hình database và JWT_SECRET riêng theo môi trường.

## Deploy backend lên Vercel

`vercel.json` chọn framework Express, giữ bước kiểm tra cú pháp và để Vercel tự xác định output. `src/index.js` export Express app cho Vercel; MongoDB chỉ kết nối khi có request đầu tiên, dùng lại app/kết nối cho các request tiếp theo trong cùng instance. `npm start` vẫn dùng `src/main.js` khi chạy máy chủ thông thường.

Trong Vercel Project → Settings → Build and Deployment:

1. Root Directory phải trỏ tới thư mục chứa `package.json` và `vercel.json` của backend này.
2. Chọn Framework Preset **Express**; tắt override Output Directory đang đặt `public`. Không tạo `public` hoặc đổi output thành `dist`: backend không sinh website tĩnh.
3. Thêm Environment Variables theo `.env.example`: `MONGODB_URI`, `JWT_SECRET` (ít nhất 32 ký tự), `ADMIN_USERNAME`, `ADMIN_PASSWORD` (ít nhất 12 ký tự), `ADMIN_NAME`, `CORS_ORIGINS` (origin frontend thật). Thêm `ZALO_APP_SECRET` nếu dùng xác thực Mini App. Cấu hình Atlas cho phép backend kết nối.
4. Push mã nguồn đã sửa và Redeploy. Kiểm tra `https://<backend-domain>/api/v1/health`. Đường dẫn `/` trả 404 vì không có API tại đó. Đặt `ASSOCIATION_API_URL=https://<backend-domain>/api/v1` trên frontend rồi redeploy frontend.

Các cảnh báo `npm fund`, `cache-dir` và install scripts trong log không phải nguyên nhân của `STATIC_BUILD_NO_OUT_DIR`. Nếu có lỗi bcrypt khi chạy thật, xem lại quyền chạy install script của `bcrypt`; `mongodb-memory-server` chỉ dùng khi kiểm thử.

**Lưu ảnh trên Vercel:** Backend tự lưu ảnh mới trong MongoDB GridFS (bucket `images`), dùng chung `MONGODB_URI`. API `/uploads/{folder}/{filename}` đọc ảnh từ MongoDB, giữ nguyên đường dẫn trong nội dung. Không cần khóa dịch vụ lưu trữ ngoài. Local mặc định dùng ổ đĩa; đặt `IMAGE_STORAGE=mongodb` để dùng GridFS khi chạy local.

## Cấu trúc

Giữ các thư mục trong src như trước, chuyển toàn bộ mã thực thi sang JavaScript ES Modules:

~~~text
src/
  config/
    database.js              # Kết nối, DNS và log MongoDB
    environment.js           # Đọc và kiểm tra .env
    jwt.js                   # Ký/xác minh JWT với jsonwebtoken
  controllers/
    authController.js
    memberController.js
    registrationController.js
    healthController.js
  models/
    AdminUser.js
    AuthSession.js
    Member.js
    Registration.js
  routers/
    appRouter.js             # Ghép Express Router dưới /api/v1
    authRouter.js
    memberRouter.js
    registrationRouter.js
  services/
    authService.js
    memberService.js
    registrationService.js
  middlewares/
    authAdmin.js             # Xác thực và phân quyền
    errorMiddleware.js       # JSON lỗi dùng chung
    validateRequest.js       # Kiểm tra body/query
    rateLimit.js             # Giới hạn tần suất request
  dto/
    auth.dto.js              # Schema Zod
    member.dto.js
    registration.dto.js
  utils/
    password.js              # bcrypt và tương thích mật khẩu cũ
    httpError.js
  main.js                    # Tạo app Express và khởi động server
test/
  api.test.cjs
scripts/
  check.cjs                  # Kiểm tra cú pháp JavaScript
nodemon.json
~~~

Luồng xử lý: request → routers → middleware → controllers → services → models → MongoDB. Routes được khai báo bằng Express Router. Controller chuyển request/response, service xử lý nghiệp vụ, schema Mongoose giữ cấu trúc collection và index. DTO dùng Zod để từ chối dữ liệu sai hoặc trường không được phép.

Không còn dependency NestJS, TypeScript hay decorator trong mã đang chạy. Bản NestJS trước khi chuyển công nghệ nằm tại .reference/nestjs-before-express, được Git/nodemon bỏ qua; không chứa .env. Dự án mẫu job-portal/server không bị chỉnh sửa.

Chạy phát triển bằng npm run start:dev hoặc npm run server; cả hai dùng nodemon. npm start chạy node src/main.js. Chỉ chạy một backend ở cổng 4000. Nodemon tự tải lại khi sửa file .js trong src hoặc .env.

Collection, id, JWT_SECRET và đường dẫn /api/v1 được giữ nguyên. Mật khẩu mới dùng bcrypt. Tài khoản scrypt có sẵn vẫn đăng nhập được; hash được nâng cấp sau lần xác thực thành công, không đặt lại mật khẩu và không thu hồi phiên cũ. Mật khẩu dài hơn 72 byte được SHA-256 trước khi băm bcrypt và đánh dấu định dạng để giữ toàn bộ mật khẩu. Refresh token vẫn lưu dưới dạng SHA-256 như trước.

## API

Tất cả đường dẫn bên dưới có tiền tố /api/v1. Các API hội viên và /auth/me yêu cầu Authorization: Bearer <accessToken>.

| Method | Đường dẫn | Chức năng |
| --- | --- | --- |
| POST | /auth/admin-login | Body username, password |
| POST | /auth/refresh | Body refreshToken, xoay refresh token |
| POST | /auth/logout | Body refreshToken, thu hồi phiên |
| GET | /auth/me | Tài khoản đang đăng nhập |
| GET | /admin/members | Danh sách, tìm kiếm, lọc, phân trang |
| GET | /admin/members/:id | Chi tiết hội viên |
| POST | /admin/members | Tạo hội viên |
| PUT | /admin/members/:id | Cập nhật đầy đủ các trường hồ sơ |
| DELETE | /admin/members/:id | Xóa mềm hội viên |
| POST | /admin/members/import | Chuyển danh sách cũ, giữ mã, bỏ qua mã đã tồn tại |

GET /admin/members nhận page (mặc định 1), limit (mặc định 20, tối đa 100), search, status=active|inactive, isBoard=true|false.

Body hội viên:

~~~json
{
  "name": "Nguyễn Văn Mẫu",
  "company": "Công ty TNHH Mẫu",
  "phone": "0900000001",
  "email": "mau@example.com",
  "birthDate": "1990-01-15",
  "joinedAt": "2026-11-11",
  "jobTitle": "Giám đốc",
  "companyAddress": "Địa chỉ minh họa",
  "status": "active",
  "isBoard": false,
  "position": "Hội viên"
}
~~~

id có thể bỏ trống khi tạo để backend sinh UUID. Khi chuyển dữ liệu cũ phải có id. API import nhận {"members":[...]} tối đa 100 hồ sơ mỗi yêu cầu; mã đã tồn tại (kể cả đã xóa mềm) không bị ghi đè. Nếu lỗi database giữa batch, các hồ sơ trước đó có thể đã được thêm; có thể thử lại do import giữ tính lặp an toàn theo id.

Ngày dùng YYYY-MM-DD. Backend từ chối ngày không tồn tại, ngày sinh tương lai, giá trị trạng thái sai và trường ngoài DTO. isBoard chỉ là thông tin Ban chấp hành, không cấp quyền quản trị.

Response danh sách: {"data":[...],"pagination":{"page":1,"limit":20,"total":0}}. Tạo/sửa/chi tiết trả {"data":{...}}. Lỗi trả {"statusCode":400,"message":"..."} (message có thể là mảng).

Access token sống 15 phút, session sống tối đa 7 ngày. Refresh token được lưu dưới dạng hash và xoay khi dùng. Guard kiểm tra session nên đăng xuất thu hồi cả quyền dùng access token còn hạn. Hai role quản trị hiện hỗ trợ là SUPER_ADMIN và STAFF. Login giới hạn 10 yêu cầu/phút/IP, toàn bộ API mặc định 120/phút/IP. Nếu deploy nhiều instance cần chuyển bộ đếm giới hạn tần suất sang kho dùng chung.

## Nối frontend

.env.local của Next.js:

~~~env
ASSOCIATION_API_URL=http://127.0.0.1:4000/api/v1
~~~

Frontend gọi Next.js cùng origin, Next.js giữ token trong cookie HttpOnly và chuyển tiếp tới backend. Không đặt MongoDB URI hay JWT_SECRET trong NEXT_PUBLIC_*. Dữ liệu hội viên, Ban chấp hành, hồ sơ đăng ký, tin tức, sự kiện, thăm hội viên, thông báo, banner và thông tin Hội lấy từ backend. Hội phí, tài trợ và lịch sử tham gia còn lưu cục bộ. API không tự nạp dữ liệu mẫu hoặc tự chuyển nội dung cũ trong trình duyệt lên MongoDB.

Hồ sơ đăng ký đã có collection `registrations` và API quản trị riêng. Phần xác thực dùng cùng tài khoản backend; mật khẩu độc lập với Kidoedu cũ.

## Kiểm tra

~~~powershell
npm run build
npm test
npm run format:check
~~~

npm test tải MongoDB binary ở lần đầu và chạy database tạm, tự dọn khi kết thúc. Không dùng thông tin Atlas để kiểm thử. Kiểm thử Next.js tùy chọn: chạy bản frontend riêng trên cổng 3004 với ASSOCIATION_API_URL=http://127.0.0.1:4001/api/v1, rồi đặt TEST_FRONTEND_URL=http://localhost:3004 khi chạy npm test; cổng 4001 phải trống. Không dùng biến TEST_FRONTEND_URL khi chạy backend thật.

## Lỗi DNS Atlas trên máy phát triển

Nếu DNS mặc định trả `querySrv ECONNREFUSED`, có thể đặt `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8` trong `.env`. Thiết lập chỉ áp dụng cho tiến trình Node.js của backend; không thay đổi DNS Windows. Để trống biến này để dùng DNS mặc định.

## API hồ sơ đăng ký và xét duyệt

Tất cả đường dẫn dưới đây có tiền tố /api/v1.

| Method | Đường dẫn | Chức năng |
| --- | --- | --- |
| POST | /public/registrations | Mini App gửi hồ sơ mới, không cần token, giới hạn 5 yêu cầu/phút/IP |
| GET | /admin/registrations | Danh sách, page/limit/search/status |
| GET | /admin/registrations/:id | Chi tiết và kết quả xử lý |
| POST | /admin/registrations | Quản trị tạo hồ sơ chờ duyệt |
| PUT | /admin/registrations/:id | Chỉ sửa hồ sơ pending |
| DELETE | /admin/registrations/:id | Xóa mềm hồ sơ chưa duyệt; không xóa approved |
| POST | /admin/registrations/:id/approve | Body {}, duyệt và tạo hội viên bằng transaction |
| POST | /admin/registrations/:id/reject | Body {"reason":"Thiếu thông tin"}, từ chối hồ sơ pending |
| POST | /admin/registrations/import | Body {"registrations":[...]}, chuyển hồ sơ cũ, tối đa 100/lần |

Các API /admin yêu cầu token. Người gửi hồ sơ qua /public không được chỉ định id, date, status, memberId, isBoard hoặc thông tin duyệt. Backend tự đặt ngày đăng ký và pending, chỉ trả id/status khi tiếp nhận, không có API công khai liệt kê hồ sơ.

Body quản trị tạo/sửa:

~~~json
{
  "fullName": "Nguyễn Văn Mẫu",
  "company": "Công ty TNHH Mẫu",
  "phone": "0900000001",
  "email": "mau@example.com",
  "birthDate": "1990-01-15",
  "jobTitle": "Giám đốc",
  "companyAddress": "Địa chỉ minh họa",
  "taxCode": "",
  "date": "2026-11-11",
  "note": "Mong muốn tham gia Hội"
}
~~~

Body public giống các trường trên nhưng bỏ date. fullName/company/phone bắt buộc. Quản trị có thể cung cấp id khi tạo để phục vụ chuyển đổi. Không dùng PUT để đổi status; dùng approve/reject.

Duyệt dùng MongoDB transaction: cập nhật hồ sơ thành approved và tạo hội viên (isBoard=false, position=Hội viên) cùng một giao dịch. Nếu tạo hội viên lỗi, hồ sơ vẫn pending. Hai yêu cầu duyệt cùng lúc chỉ một yêu cầu thành công, yêu cầu còn lại trả 409. Tạo unique index có điều kiện trên members.sourceRegistrationId và registrations.memberId để giữ quan hệ một-một. Atlas hỗ trợ transaction; môi trường local cần replica set. Bộ test dùng MongoMemoryReplSet riêng và không tác động Atlas.

Hồ sơ được lưu reviewedBy, reviewedAt, rejectionReason và memberId. Hồ sơ approved/rejected không sửa lại nội dung hoặc quyết định. Xóa mềm vẫn giữ dữ liệu kiểm tra trên database. GET có thể lọc status=pending|approved|rejected; limit tối đa 100.

Import giữ trạng thái cũ, không ghi đè theo id và không tạo lại hồ sơ đã xóa mềm. Hồ sơ approved phải có memberId trỏ tới hội viên đã có (có thể đã xóa mềm để giữ lịch sử); chuyển hội viên trước khi chuyển hồ sơ đã duyệt. Không tự tạo hội viên trong thao tác import. Mỗi hồ sơ import dùng transaction riêng; response trả {data:{imported,skipped,failed:[{id,message}]}} để biết các hồ sơ chưa chuyển được. importedBy lưu người thực hiện import; không giả lập người hoặc thời điểm đã duyệt trước đây.

Frontend đã bỏ nút chuyển hồ sơ mẫu cũ. API import vẫn có thể dùng cho chuyển dữ liệu nghiệp vụ được chuẩn bị riêng. Trạng thái duyệt và số liệu chờ duyệt trên giao diện lấy từ API. Mini App chưa được sửa ở repository hiện tại; endpoint public sẵn sàng để nối ở giai đoạn sau.

## API nội dung và hoạt động

Đã nối đủ 5 màn hình trong nhóm **Nội dung & hoạt động** của admin-dashboard. Mỗi nhóm dùng collection MongoDB riêng: `news`, `events`, `member_visits`, `notifications`, `banners`. Không tự tạo nội dung mẫu.

Các đường dẫn có tiền tố `/api/v1`; thay `{collection}` bằng `news`, `events`, `member-visits`, `notifications` hoặc `banners`:

| Method | Đường dẫn | Chức năng |
| --- | --- | --- |
| GET | /admin/{collection} | Danh sách quản trị, gồm bản nháp |
| GET | /admin/{collection}/:id | Chi tiết |
| POST | /admin/{collection} | Tạo mới, trả HTTP 201 |
| PUT | /admin/{collection}/:id | Gửi đầy đủ nội dung để cập nhật |
| DELETE | /admin/{collection}/:id | Xóa mềm, giữ bản ghi trên MongoDB |
| GET | /public/{collection} | Danh sách nội dung đã công bố |
| GET | /public/{collection}/:id | Chi tiết đã công bố; nội dung ẩn trả 404 |

Mọi API `/admin` yêu cầu Bearer access token và kiểm tra phiên như API hội viên. Tạo mới có thể bỏ `id` để sinh UUID; mã không đổi khi sửa. Body chỉ nhận đúng các trường được khai báo; không nhận timestamps hoặc deletedAt từ client. Xóa mềm không cho sửa lại qua PUT.

Query: `page=1`, `limit=20` (tối đa 100), `search`, `status`; bài viết/sự kiện/thăm hội viên có thêm `topic`, thông báo có thêm `category`. `topic` và `category` lọc chính xác; tìm kiếm không phân biệt hoa/thường, ký tự regex được xử lý như văn bản. API công khai không nhận `status` và không cho ghi dữ liệu. Response giống API hội viên: danh sách `{data:[...],pagination:{page,limit,total}}`, chi tiết/tạo/sửa `{data:{...}}`, xóa `{success:true}`.

Body tin tức:

~~~json
{
  "title": "Kết nối doanh nghiệp Tân Sơn",
  "topic": "Hoạt động Hội",
  "publishedAt": "2026-11-11",
  "status": "draft",
  "image": "",
  "author": "Ban biên tập",
  "summary": "Nội dung tóm tắt chương trình.",
  "paragraphs": ["Đoạn thứ nhất.", "Đoạn thứ hai."]
}
~~~

Sự kiện dùng các trường tin tức và thêm `event` bắt buộc:

~~~json
{
  "date": "2026-11-20",
  "time": "08:00 - 11:00",
  "venue": "Hội trường",
  "address": "Phường Tân Sơn",
  "agenda": [{"time":"08:00","title":"Đón tiếp"}]
}
~~~

Thăm hội viên dùng các trường tin tức và thêm `visit` bắt buộc:

~~~json
{
  "company": "Công ty mẫu",
  "representative": "Nguyễn Văn A",
  "date": "2026-11-11",
  "address": "Phường Tân Sơn",
  "field": "Thương mại"
}
~~~

Body thông báo:

~~~json
{
  "title": "Thông báo sinh hoạt Hội",
  "category": "Hoạt động Hội",
  "date": "2026-11-11",
  "time": "08:00",
  "status": "draft",
  "description": "Nội dung tóm tắt.",
  "paragraphs": ["Nội dung thông báo."]
}
~~~

Body banner:

~~~json
{
  "image": "/association/banner.webp",
  "alt": "Hoạt động kết nối doanh nghiệp",
  "order": 1,
  "status": "inactive"
}
~~~

Ngày dùng YYYY-MM-DD có thật; giờ thông báo để trống hoặc HH:mm (24 giờ), giờ sự kiện/lịch trình là chuỗi để hỗ trợ khung giờ. `paragraphs` có ít nhất một đoạn không rỗng. Bài viết/thông báo mặc định `draft`; banner mặc định `inactive` khi bỏ status. Ảnh nhận URL HTTP(S), đường dẫn bắt đầu bằng `/`, hoặc data URL JPG/PNG/WebP base64 tối đa 1.400.000 ký tự, tương thích ImagePicker hiện tại. Không nhận SVG, javascript URL hoặc URL dạng `//host`. Body các API quản trị nội dung giới hạn 2 MiB; các API cũ vẫn 256 KiB. Chưa có endpoint upload file riêng.

API công khai chỉ trả `published` có ngày công bố không ở tương lai theo múi giờ Việt Nam; thông báo xét thêm giờ nếu có. Banner công khai chỉ trả `active`, sắp theo `order` tăng dần, mã làm khóa phụ ổn định. Sự kiện sắp theo ngày tổ chức giảm dần, chuyến thăm theo ngày thăm giảm dần, tin tức theo ngày công bố giảm dần. Thay đổi ngày tổ chức không thay đổi ngày công bố.

Dashboard đã có Axios service `api/contentApi.ts`, route chuyển tiếp cùng origin `/api/association/{collection}` và hook lấy dữ liệu từ backend. Lưu/sửa/xóa dùng cookie HttpOnly; lỗi API được hiển thị trên giao diện. Nội dung cũ trong localStorage được giữ lại nhưng không tự nhập vào MongoDB hoặc dùng làm dữ liệu thay thế khi API lỗi. Mini App chưa được sửa; có thể nối các endpoint public ở trên.

Kiểm thử nội dung nằm trong `test/content.test.cjs`, dùng MongoDB tạm riêng và không kết nối Atlas. Kiểm thử Next.js tùy chọn trong `test/api.test.cjs` bao gồm CRUD đủ năm nhóm nội dung, cookie HttpOnly, chặn origin lạ và đường dẫn sai.

### Lưu ảnh trong uploads

Ảnh người dùng chọn vẫn được trình duyệt thu nhỏ và gửi cùng body tạo/sửa nội dung. Backend giải mã ảnh JPG/PNG/WebP, kiểm tra chữ ký định dạng, sinh tên UUID và ghi file vào thư mục tương ứng:

~~~text
uploads/
  news/
  events/
  member-visits/
  banners/
~~~

Trường `image` lưu trong MongoDB và trả về API là đường dẫn tương đối, ví dụ `uploads/news/550e8400-e29b-41d4-a716-446655440000.webp`. Không lưu base64 của ảnh tải mới trong MongoDB. Khi sửa nội dung và giữ ảnh cũ, gửi lại nguyên đường dẫn; khi bỏ ảnh gửi chuỗi rỗng (banner vẫn bắt buộc có ảnh). Backend kiểm tra file của đường dẫn uploads tồn tại trước khi lưu. Nếu thao tác database thất bại, file mới được dọn lại; file cũ được giữ để không làm hỏng bản ghi khác hoặc lịch sử xóa mềm.

File được phục vụ qua `GET /uploads/{folder}/{filename}` ở gốc backend, ngoài tiền tố `/api/v1`. Dashboard có route cùng origin `/uploads/[...path]` để chuyển tiếp ảnh từ backend và hiển thị trong xem trước, bảng, chi tiết và tổng quan. Không cần thay trường image thành URL tuyệt đối trong DB. Đường dẫn ảnh tĩnh/HTTP(S) cũ tiếp tục được hỗ trợ; bản ghi base64 cũ chuyển thành file khi được lưu lại.

Các thư mục được tạo khi backend khởi động; Git chỉ giữ `.gitkeep`, bỏ qua file ảnh. Khi triển khai, giữ thư mục uploads trên ổ lưu trữ bền vững và sao lưu cùng database.

## API Thông tin Hội

Phần Cấu hình → Thông tin Hội của admin-dashboard đã nối backend cho ba nhóm: Giới thiệu Hội, Liên hệ & hỗ trợ, Trợ lý sự kiện. Dữ liệu nằm trong collection `association_settings`, với `_id` cố định `association`; không có danh sách nhiều cấu hình hoặc API xóa.

| Method | Đường dẫn (tiền tố /api/v1) | Quyền và kết quả |
| --- | --- | --- |
| GET | /admin/settings | Bearer token SUPER_ADMIN hoặc STAFF, lấy cấu hình và thông tin lần sửa |
| PUT | /admin/settings | Bearer token, tạo lần đầu hoặc cập nhật cấu hình chung, HTTP 200 |
| GET | /public/settings | Không cần token, Mini App đọc thông tin Hội; không trả người sửa hoặc timestamps |

Response `{data:{id:"association",...}}`. Bản quản trị có thêm `updatedAt` và `updatedBy`, backend tự ghi từ tài khoản đăng nhập. Các endpoint trả `Cache-Control: no-store`. GET không nhận query hoặc tham số id; PUT chỉ nhận body cấu hình, không nhận query.

Body PUT:

~~~json
{
  "name": "Hội Doanh nghiệp Phường Tân Sơn",
  "slogan": "Trách nhiệm - Sẵn sàng - Vươn mình",
  "introduction": "Giới thiệu Hội và các hoạt động chính.",
  "mission": "Kết nối và đồng hành cùng doanh nghiệp.",
  "department": "Ban thư ký",
  "address": "Địa chỉ liên hệ của Hội",
  "hours": "Thứ hai - thứ sáu, 08:00 - 17:00",
  "phone": "0900000001",
  "email": "contact@example.com",
  "zaloUrl": "https://zalo.me/123456789",
  "assistantGreeting": "Xin chào! Tôi có thể giúp gì cho bạn?",
  "assistantQuestions": "Đăng ký sự kiện ở đâu? | Tại mục Sự kiện.\nLiên hệ ai? | Ban thư ký."
}
~~~

`name` và `slogan` bắt buộc, không được chỉ có khoảng trắng. PUT gửi toàn bộ cấu hình; trường tùy chọn bỏ qua hoặc gửi chuỗi rỗng sẽ được xóa về `""`. `id` có thể bỏ qua hoặc bằng `association`; không thể thay mã. Các trường ngoài schema, kể cả `updatedBy`, `updatedAt`, `role`, `logo`, đều bị từ chối. Chưa bổ sung trường tải logo vì biểu mẫu hiện dùng logo nhận diện cố định.

Giới hạn: name 250 ký tự, slogan 500; introduction và mission mỗi trường 20.000; department 250; address 1.000; hours 500; phone 30; email 254; zaloUrl 2.048; assistantGreeting 5.000; assistantQuestions 30.000. Email phải hợp lệ hoặc trống, điện thoại dùng chữ số và dấu `+(). -`, liên kết Zalo là URL HTTPS không chứa tài khoản/mật khẩu hoặc để trống. Câu hỏi–trả lời lưu dưới dạng chuỗi theo biểu mẫu, tối đa 100 dòng có nội dung, mỗi dòng `câu hỏi | câu trả lời`; cho phép dòng trống và ký tự `|` bổ sung trong câu trả lời. Dữ liệu là văn bản, không phải HTML để thực thi.

Khi chưa lưu lần đầu, GET trả tên Hội và khẩu hiệu mặc định hiện có, các trường liên hệ và trợ lý trống; không ghi bản mặc định vào DB khi đọc. Lưu đồng thời lần đầu vẫn chỉ tạo một bản ghi; các lần lưu sau thay toàn bộ cấu hình theo yêu cầu hoàn tất cuối cùng. Không có cơ chế gộp chỉnh sửa đồng thời.

Frontend dùng `api/settingsApi.ts` và route `/api/association/settings` (GET, PUT), token nằm trong cookie HttpOnly. Form khóa thao tác khi đang lưu, hiển thị lỗi API và tải lại dữ liệu sau lưu thành công. Hook dữ liệu và bản xuất JSON sử dụng thông tin Hội lấy từ API. Cấu hình cũ trong localStorage không tự chuyển hoặc dùng thay thế khi API lỗi; không ghi đè dữ liệu MongoDB bằng dữ liệu trình duyệt. Mini App chưa được sửa, có thể nối `GET /api/v1/public/settings` để lấy cấu hình.

Kiểm thử tại `test/settings.test.cjs` dùng MongoDB tạm, bao gồm quyền truy cập, cấu hình mặc định, lưu đồng thời, lưu/xóa giá trị tùy chọn, kiểm tra dữ liệu, bảo vệ trường hệ thống và đọc lại sau khi khởi động lại app. Luồng cookie qua Next.js được kiểm tra tùy chọn trong `test/api.test.cjs` cùng các module khác.

## Chuyển ảnh local cũ lên Vercel

1. Kiểm tra `MONGODB_URI` trong môi trường chạy lệnh trỏ đúng database backend Vercel.
2. Chạy `npm run images:migrate` để xem số ảnh, chưa ghi database.
3. Chạy `npm run images:migrate -- --apply` để sao chép ảnh sang GridFS. Lệnh giữ nguyên file local và đường dẫn trong nội dung, bỏ qua ảnh đã có giống hệt; dừng nếu cùng đường dẫn nhưng khác nội dung. Không chạy đồng thời nhiều lần migration.
4. Deploy backend rồi kiểm tra URL `/uploads/banners/...` trả ảnh. Không cần sửa frontend hoặc trang quản trị.

Ảnh dùng dung lượng MongoDB và được sao lưu cùng database. Không tự xóa ảnh cũ khi sửa/xóa mềm nội dung; ảnh mới được dọn nếu lưu nội dung thất bại.

## Mini App xem công khai

Mini App mở các màn hình mà không yêu cầu xác thực Zalo. `GET /api/v1/public/members` cung cấp danh bạ hội viên đang hoạt động, hỗ trợ tìm kiếm/phân trang như danh bạ cũ; chỉ trả tên, doanh nghiệp, chức danh và vai trò. Không trả số điện thoại, email, ngày sinh hoặc liên kết Zalo. Các API quản trị và API hồ sơ cá nhân vẫn giữ xác thực.


## Tối ưu tải và ghi dữ liệu

vercel.json đặt region sin1 (Singapore) cùng vùng GCP Atlas hiện tại. Cần redeploy để áp dụng; nếu đổi vùng database phải kiểm tra lại cấu hình region. Pool giới hạn 10 kết nối mỗi instance, minPoolSize 0 và thu hồi kết nối nhàn sau 60 giây. Init các nhóm model chạy song song; tài khoản quản trị có sẵn không bị upsert/hash lại lúc cold start. Hash giả chống dò tài khoản chỉ được tạo khi cần kiểm tra đăng nhập sai, vẫn giữ bcrypt cost 12. Session và trạng thái tài khoản vẫn kiểm tra từ database mỗi request.

Các index danh sách khớp trường sort thực tế (gồm _id để thứ tự ổn định). Sửa nội dung chỉ đọc ảnh trước khi cập nhật, không gửi lại ảnh cũ trong $set nếu ảnh không đổi.

### Ảnh base64 cũ

Chạy `npm run images:migrate-inline` để đếm, không thay đổi database. Chạy `npm run images:migrate-inline -- --apply --verify-origin https://behdntanson.vercel.app` để chuyển sang GridFS. Công cụ lưu backup trong .reference/inline-image-backups, xác minh ảnh truy cập được trước khi đổi reference và dùng so sánh giá trị ảnh cũ để giữ chỉnh sửa đồng thời. Không đổi id, nội dung bài hoặc updatedAt. Backup có cả giá trị gốc và đường dẫn thay thế.

Ngày 12/11/2026 đã chuyển 1 ảnh theo xác nhận của chủ dự án; JSON /public/news giảm từ 196.874 xuống 473 byte. Backup: .reference/inline-image-backups/8ea60fc7-89b4-4227-8698-9adac168f98d.json.

### CORS cho Mini App đã deploy

Backend luôn cho phép origin chính thức `https://h5.zdn.vn` của Zalo Mini App, đồng thời giữ các origin web trong `CORS_ORIGINS`. Middleware CORS áp dụng cả OPTIONS trước các route. Không dùng ký tự `*` hoặc thêm đường dẫn app vào origin. Redeploy backend sau khi cập nhật mã nguồn.

## Hồ sơ và điểm danh sự kiện

Mỗi sự kiện hỗ trợ thêm các trường trong đối tượng event:

~~~json
{
  "host": "Ban chấp hành Hội",
  "checkInEnabled": true,
  "documents": [{ "id": "program", "title": "Chương trình.pdf", "url": "https://<storage>/program.pdf" }],
  "minutes": [{ "id": "minutes", "title": "Biên bản.pdf", "url": "https://<storage>/minutes.pdf", "publishedAt": "2026-11-12" }]
}
~~~

Thêm/sửa qua API quản trị events hiện có (JWT quản trị), không có dữ liệu mẫu tự tạo. Tài liệu/biên bản là file đã lưu trên dịch vụ ngoài, dùng URL HTTPS công khai; API này chưa nhận upload file PDF/Word. Biểu mẫu dashboard hiện tại chưa có trường nhập các file này. Khi biểu mẫu cũ gửi thiếu các trường mới, backend giữ nguyên tài liệu/biên bản và cấu hình điểm danh đã có.

- POST /api/v1/public/events/:id/check-in nhận {token, name, company}; token là mã ngẫu nhiên 64 ký tự hex của thiết bị, tên bắt buộc. Điểm danh tự xác nhận, không cấp quyền hội viên và không xác minh hiện diện bằng QR/GPS.
- GET /api/v1/public/events/:id/check-in dùng header X-Attendance-Token để đọc đúng phiếu của thiết bị. Không trả danh sách người tham dự công khai; chỉ lưu băm token trong database.
- GET /api/v1/admin/events/:id/attendance?page=1&limit=100 dành cho quản trị, trả danh sách và phân trang.

Điểm danh chỉ tiếp nhận khi sự kiện đã công bố, chưa xóa, event.checkInEnabled=true và event.date là hôm nay theo Asia/Ho_Chi_Minh. Bấm gửi lại cùng mã không sinh bản ghi trùng. Một người đổi thiết bị/xóa bộ nhớ có thể có mã khác; đây chưa phải cơ chế xác minh danh tính. Tắt điểm danh vẫn cho đọc phiếu cũ và gửi lại yêu cầu đã thành công để phục hồi khi mất kết nối.

Deploy backend trước frontend. Dữ liệu được lưu trong collection event_attendance. Việc mở PDF trong webview Zalo cần kiểm tra trên Android/iOS theo header của dịch vụ lưu trữ; tài liệu có trang xem trực tuyến có thể dùng URL trang xem đó.


## Tài liệu và biên bản sự kiện

POST /api/v1/admin/event-files cần token quản trị, body binary application/octet-stream và header X-File-Name là encodeURIComponent(tên file). Chấp nhận PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, JPG/PNG/WebP tối đa 4 MiB; kiểm tra signature theo phần mở rộng. Lưu trong GridFS bucket event_files, trả url /api/v1/public/event-files/:id; GET/HEAD URL này đọc nội dung gốc và tên file. Tài liệu/biên bản là file công khai được truy cập qua liên kết, không lưu trên ổ đĩa tạm Vercel. Chỉ tài khoản quản trị được tải lên. Các file cũ vẫn giữ khi sửa sự kiện.

Trong event, documents và minutes đều optional; có thể lưu sự kiện trước và cập nhật sau. Schema chấp nhận URL HTTPS cũ hoặc đường dẫn managed /api/v1/public/event-files/:uuid. Không tạo thêm Vercel Function riêng, dùng Express router hiện tại.

## Đăng ký tham gia, nhắc trước 30 phút và báo vắng

POST /api/v1/public/events/:id/join nhận {token,name,company}, dùng cùng token với điểm danh. Chỉ nhận đăng ký trước giờ bắt đầu, sự kiện đã công bố và có khung giờ hợp lệ HH:mm - HH:mm (giờ Việt Nam, cùng ngày). Bấm lại cùng mã không tạo đăng ký trùng. Sự kiện cũ thiếu giờ kết thúc phải được cập nhật trước khi mở đăng ký; không tự đoán giờ kết thúc để kết luận vắng mặt.

POST /api/v1/public/event-updates nhận {tokens:[{eventId,token}]} tối đa 100 mã/lần, trả participations và thông báo riêng. Nhắc lịch có hiệu lực từ 30 phút trước giờ bắt đầu; đăng ký trong 30 phút cuối nhận nhắc ngay. ID thông báo ổn định để đánh dấu đọc, đổi giờ sẽ tạo mốc nhắc mới. Mini App cập nhật mỗi 5 giây khi đang mở và khi quay lại ứng dụng.

GET /api/v1/admin/event-inbox (JWT admin) trả thông báo vắng mặt có phân trang. Chỉ người có registeredAt nhưng chưa checkedAt sau giờ kết thúc được báo vắng. Khách chỉ điểm danh không được tính vào nhóm đã đăng ký vắng mặt. GET /admin/events/:id/attendance trả cả người đăng ký, đã điểm danh và vắng mặt. Không cho điểm danh mới sau giờ kết thúc khi có khung giờ đầy đủ; gửi lại yêu cầu điểm danh đã thành công vẫn trả phiếu cũ.

Đây là thông báo trong Mini App/dashboard, không phải push Zalo. Thời điểm được tính trên server tại mỗi lần đọc API từ lịch sự kiện hiện tại: đóng ứng dụng hoặc backend khởi động lại không làm mất mốc nhắc. Không cần cron, OA token hay template Zalo. Không sửa dữ liệu giờ của người dùng để kiểm thử; bài test dùng clock riêng với MongoDB thử nghiệm. Deploy backend trước dashboard rồi Mini App.

## Video giới thiệu Hội

Cấu hình introductionVideoUrl trong /admin/settings, lưu tại collection association_settings. Chỉ admin được sửa, /public/settings trả URL cho Mini App. Chấp nhận URL HTTPS (video trực tiếp MP4/WebM hoặc link YouTube); để rỗng để ẩn video. Không lưu file video hoặc base64 trong gói Mini App. Bản admin cũ gửi thiếu trường này giữ nguyên URL đã lưu.

Video giới thiệu: chọn MP4/WebM từ máy tính (tối đa 100 MB) hoặc dán link YouTube. File được chia thành từng phần 2 MB, lưu trong các collection introduction_videos và introduction_video_parts của MongoDB; endpoint công khai hỗ trợ HTTP Range để phát/tua. Không lưu file trong thư mục tạm của Vercel. Phiên tải chưa hoàn tất hết hạn sau 24 giờ, được dọn khi tạo phiên tải tiếp theo. Chỉ admin đã đăng nhập được tải lên; cấu hình chỉ nhận URL video đã hoàn tất. Triển khai backend trước admin và Mini App.

Mỗi phần video mới dùng 2 lượt MongoDB nối tiếp (đọc metadata đồng thời gia hạn phiên, sau đó ghi phần), thay cho 4 lượt trước đây; chưa tính 2 truy vấn xác thực chạy song song. Index unique `(uploadId, index)` bảo vệ khi gửi lại hoặc tải đồng thời; chỉ đọc digest của phần cũ khi bị trùng. Giữ giới hạn mỗi request tối đa 2 MiB và phiên cũ mặc định 2 MiB. Admin hỗ trợ gửi tối đa 3 phần đồng thời qua proxy dashboard, giữ các phần đã được xác nhận khi thử lại. Tổng thời gian vẫn phụ thuộc băng thông và độ trễ trình duyệt → dashboard → backend → MongoDB. Cần deploy cả backend và admin để áp dụng đầy đủ.

Admin mới gửi thêm `chunkSize: 262144` khi POST tạo phiên để dùng phần 256 KiB, giảm nguy cơ timeout trên đường upload qua proxy. Backend lưu `chunkSize` trong metadata và dùng nó khi kiểm tra phần, hoàn tất và đọc HTTP Range; bản ghi cũ thiếu trường này vẫn dùng 2 MiB. Không gửi `chunkSize` vẫn tạo phiên 2 MiB để tương thích admin cũ. Chỉ hỗ trợ hai kích thước 256 KiB và 2 MiB. PUT chunk có hạn mức riêng 600 request/phút/IP (vẫn xác thực admin), không tiêu thụ hạn mức API chung 120 request/phút; một video 100 MiB cần 400 phần nhỏ. Deploy backend trước, rồi admin; không đổi metadata các video cũ.

Ảnh mới lưu bằng GridFS dùng chunk 2 MiB, đủ chứa ảnh đã thu nhỏ trong một phần thay vì nhiều phần mặc định 255 KiB. Ảnh cũ vẫn đọc theo metadata GridFS, không cần migration. Proxy ảnh UUID ở admin dùng Next.js Data Cache 24 giờ; thay ảnh sinh URL UUID mới. Video Range không dùng chung cache ảnh.


## Giao thương doanh nghiệp

Module Giao thương theo đặc tả đã kết nối cả admin và Mini App: danh mục, đăng/kiểm duyệt tin, lưu tin, đánh giá/phản hồi, hội thoại và thống kê. Xem [tài liệu API, xác thực và triển khai](docs/trade-module.md). Deploy backend trước hai frontend; quản trị viên tạo danh mục trước khi hội viên đăng tin. MongoDB cần replica set hoặc Atlas cho transaction.
