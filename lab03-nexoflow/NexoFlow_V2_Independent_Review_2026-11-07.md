# NexoFlow Demo V2 — Independent Technical & UX Review

**Ngày:** 07/11/2026  
**Gói kiểm tra:** `ProjectManagement-Demo(1).zip` (bản cập nhật sau review P0/P1).  
**Phạm vi:** Kiểm tra source, TypeScript, kiểm thử trực tiếp các action trong Zustand store, kiểm tra `xlsx` round-trip, xem screenshot giao diện. Không xác nhận browser E2E vì Chromium bị chính sách môi trường chặn kết nối localhost (`ERR_BLOCKED_BY_ADMINISTRATOR`).

## 1. Kết quả kiểm chứng độc lập

| Hạng mục | Kết quả | Phương thức |
|---|---|---|
| TypeScript `tsc -b` | **PASS** | Chạy bộ biên dịch có trong ZIP |
| P0-01: Cancel dependency preview không để lại dependency hoặc thay đổi ngày | **PASS** | Thực thi action Zustand trên dữ liệu gốc |
| P0-01b: Confirm & Undo hoàn tác đồng thời quan hệ và ngày | **PASS** | Thực thi action Zustand |
| P0-02: Chặn dependency liên dự án | **PASS** | Thực thi `addTaskDependency` và `quickAddTask` |
| P0-03: Xóa task nhiều cấp và dọn tham chiếu | **PASS** | Tạo cháu/chắt, xóa cha, kiểm tra tính toàn vẹn |
| P1-02: Tệp Excel thực sự `.xlsx` | **PASS** | Kiểm tra ZIP header và parse lại workbook bằng `xlsx` |
| P1-03: Progressive Disclosure | **ĐÃ CÓ** | Code mặc định bốn cột, nút bật cột mở rộng, header/bộ lọc thu gọn; screenshot mới |
| P1-01: Mobile Timeline | **ĐÃ CÓ CODE & ẢNH RIÊNG** | Có `onTouchStart/Move/End`, chế độ chạm an toàn, nút cuộn, ảnh timeline và drawer khác nhau; chưa chứng minh gesture hoạt động trên điện thoại thật |
| Full Vitest / Vite rebuild | **BLOCKED-ENV** | ZIP đóng gói `node_modules` cho Windows; Linux thiếu `@rollup/rollup-linux-x64-gnu` |
| Browser E2E độc lập | **BLOCKED-ENV** | Chromium báo `ERR_BLOCKED_BY_ADMINISTRATOR` khi mở `127.0.0.1` |

Lưu ý: các cảnh báo Zustand storage khi chạy Node độc lập là do môi trường kiểm thử không có `localStorage`, không được tính là lỗi sản phẩm trong browser.

## 2. Vấn đề còn lại đã tái hiện

### HIGH — FS dependency không được kiểm tra trên mọi đường chỉnh lịch

**Source:** `src/store/useAppStore.ts` — `quickAddTask`, `proposeTaskScheduleChange`; `src/utils/calculations.ts` — `computeScheduleConflictPreview`.

**Ca A — Quick Add:** Tạo task `proj-web`, `startDate=2026-10-01`, `dueDate=2026-10-03`, `predecessorIds=['t-web-ms2']`; tiền nhiệm `t-web-ms2` có `dueDate=2026-12-04`. Action lưu task với liên kết và ngày không hợp lệ, không có preview.

**Ca B — Dời task có predecessor:** `t-mkt-5` có predecessor `t-mkt-ms1` hạn `2026-10-30`. Gọi `proposeTaskScheduleChange('t-mkt-5','2026-10-01','2026-10-05')` ghi lịch mới và không có cảnh báo, dù vi phạm điều kiện Finish-to-Start.

**Nguyên nhân:** `computeScheduleConflictPreview` lan truyền ảnh hưởng xuống *dependents*, nhưng không thẩm định ràng buộc từ *predecessors* của task đang được sửa; `quickAddTask` lọc cross-project nhưng không xác nhận ngày FS.

**Khuyến nghị:** Tạo một tầng validation chung cho mọi lệnh tạo/sửa lịch/phụ thuộc: kiểm tra `startDate > max(predecessor dueDate)` theo quy tắc FS đã chọn, xử lý ngày làm việc nếu policy yêu cầu, và có preview/điều chỉnh/cảnh báo trước commit. Thêm unit tests cho Quick Add có predecessor, sửa date qua form, kéo task trên Gantt, và trường hợp nhiều predecessor. Không tự dịch lùi timeline ngầm.

### MEDIUM — Có thể trùng mã công việc sau xóa

**Source:** `src/store/useAppStore.ts` — `quickAddTask`, `nextNum = 200 + projectTasks.length + 1`.

**Tái hiện:** Tạo `WEB-219`, `WEB-220`; xóa `WEB-219`; thêm task mới sẽ tạo `WEB-220` lần nữa. ID nội bộ vẫn khác nhau nhưng mã người dùng nhìn thấy bị trùng.

**Khuyến nghị:** Lưu monotonic sequence theo dự án hoặc tạo mã mới từ giá trị tối đa đã sử dụng với bảo đảm không tái sử dụng và uniqueness check. Thêm test create → create → delete first → create.

## 3. Các điểm cần xác minh UX tiếp

- **Pinch-to-zoom:** Có handler cảm ứng mới, nhưng screenshot không chứng minh gesture thực tế, nhất là tương tác native browser scrolling/pinch với `touch-pan-x touch-pan-y`. Cần thử trên thiết bị thật hoặc thiết bị cảm ứng có khả năng phát cử chỉ multi-touch và ghi lại video/observable outcomes.
- **Mobile Smart Timeline:** Ảnh `15-mobile-390-timeline.png` nay thực sự hiển thị timeline; `16-mobile-390-safe-edit-drawer.png` thể hiện phương án chỉnh ngày không cần kéo. Cần kiểm tra có thể tìm đúng task nhanh không khi thanh timeline bị cắt theo màn hình nhỏ.
- **Progressive Disclosure:** Đã có 4 cột mặc định + 3 cột mở rộng. Cần thử với người mới để bảo đảm các action chính không bị ẩn khó tìm.
- **README:** Mục Reports vẫn nhắc `Excel (.xls)` dù code hiện xuất `.xlsx`; cập nhật mô tả để thống nhất.
- **Thời gian demo:** `DEMO_TODAY = 2026-11-07` cố định; phù hợp dữ liệu demo ngày hiện tại, nhưng không nên chuyển nguyên sang production.

## 4. Khuyến nghị trước khi demo mentor

1. Fix validate FS cho tất cả entry points (ưu tiên cao nhất).
2. Fix mã task không trùng; kiểm tra dữ liệu sau thao tác thêm/xóa.
3. Cập nhật tài liệu và bổ sung test regression.
4. Kiểm thử trực tiếp trên Windows/Chrome và một thiết bị cảm ứng; chụp riêng timeline trước/sau pinch và thao tác sửa ngày.
5. Giữ toàn bộ năm module, không redesign hoặc thêm backend trong đợt vá này.

**Kết luận:** Các lỗi P0 của vòng trước đã được xác minh là sửa đúng trên các kịch bản đã tái hiện. Bản demo tiến bộ rõ, nhưng cần một lượt bảo đảm tính toàn vẹn lịch FS trước khi xem Gantt như chức năng đáng tin cậy trong buổi demo khách hàng.
