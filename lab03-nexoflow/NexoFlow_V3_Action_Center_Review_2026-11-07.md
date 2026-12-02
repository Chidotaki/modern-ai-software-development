# NexoFlow – Rà soát bản demo Action Center (07/11/2026)

## Phạm vi

Nguồn: `ProjectManagement-Demo(2).zip`. Đã đọc mã nguồn, các tài liệu `ACTION_CENTER_DESIGN.md`, `IMPLEMENTATION_STATUS.md`, `DEMO_WALKTHROUGH.md` và ảnh `19–21`. Đã thực thi một số tình huống nghiệp vụ trực tiếp bằng Node + TypeScript transpile trên bộ dữ liệu mô phỏng. Chưa tái chạy được kiểm thử E2E trình duyệt: Chromium trong môi trường kiểm tra bị chặn truy cập localhost (`ERR_BLOCKED_BY_ADMINISTRATOR`). Chưa coi các ảnh chụp hoặc tuyên bố PASS của Antigravity là bằng chứng độc lập cho toàn bộ UI.

## Đã xác minh

1. `detectActionCenterIssues()` trên dữ liệu mẫu trả về **11 issues**, đủ năm nhóm `overdue`, `blocked`, `dependency_conflict`, `workload_overload`, `milestone_at_risk`.
2. Có hai hướng xử lý: `computeActionReschedulePreview()` và `computeActionReassignPreview()`. Các phép tính xem trước thử nghiệm không làm thay đổi `tasks`/`projects` trong store.
3. Thử nghiệm dời `t-web-3` từ 07/11 đến 15/11: áp dụng dời milestone `t-web-ms2` tới 06/12; Undo phục hồi các ngày nghiệp vụ.
4. Thử nghiệm đổi `t-mkt-4` từ `u-lan` sang `u-vy`: Apply đổi người nhận; Undo phục hồi người nhận. Preview sang `u-binh` cảnh báo quá tải.
5. Source có component `ActionCenterPanel` tích hợp vào Dashboard, bộ lọc năm nhóm và các nút Cancel/Apply/Undo/Redo, không chỉ là thiết kế tĩnh.

## Những vấn đề nên xử lý trước buổi demo với mentor

### P1 — Undo không khôi phục project membership khi reassign liên dự án

- `ActionCenterPanel.tsx` liệt kê **tất cả người dùng** trong selector, cả lựa chọn `• Hỗ trợ liên dự án`.
- `useAppStore.ts` > `applyActionReassignResolution()` tự thêm người được chọn vào `project.memberIds` nếu chưa có.
- `undoScheduleChange()` chỉ khôi phục các trường snapshot của task và `project.endDate`, không lưu/khôi phục `memberIds`.
- **Đã tái hiện độc lập:** chuyển một task của `proj-mkt` sang `u-minh` (người chưa là thành viên), sau đó Undo. Người phụ trách trở về cũ nhưng `u-minh` vẫn còn trong `proj-mkt.memberIds`.
- **Sửa:** Hoặc giới hạn reassign vào thành viên đang có, hoặc snapshot/restore `memberIds` như phần của transaction. Nếu cho phép tự động thêm thành viên, cần người dùng xác nhận rõ tác động đến quyền dự án; ở prototype không được đồng nhất thêm member UI với cấp quyền production.
- **Regression:** `preview -> apply non-member -> undo -> redo` kiểm tra đồng thời `assigneeId`, `memberIds`, workload, thuộc dự án.

### P2 — Undo không khôi phục metadata `updatedAt`

- Trong thử nghiệm dời lịch và đổi người, các trường nghiệp vụ quay về ban đầu, nhưng `updatedAt` vẫn là `2026-11-07` thay vì ngày gốc (ví dụ `2026-11-05`).
- Nếu `updatedAt` dùng cho lịch sử, sắp xếp hoặc báo cáo cập nhật mới nhất, Undo hiện **chưa phục hồi 100% trạng thái** như tài liệu tuyên bố.
- **Sửa:** làm rõ ngữ nghĩa `updatedAt`: nếu biểu thị *thời điểm cập nhật cuối cùng*, thao tác Undo cũng là cập nhật và cần timestamp mới thực tế; không nên tuyên bố "snapshot trở về nguyên trạng 100%". Nếu cần khôi phục snapshot đúng từng byte, lưu `updatedAt` trong snapshot.

### P1 sản phẩm/UX — Action Center quá nhiều thông tin mặc định

- Ảnh `19-action-center-overview.png` hiển thị 11 cảnh báo trải rộng, badge, nhiều tiêu đề dài, jargon `FS`, ảnh hưởng và bằng chứng cùng lúc. Đây là điểm chưa phù hợp triết lý LiveLine **Simple by Default, Powerful When Needed**.
- **Đề xuất:** phần tổng quan mặc định chỉ hiển thị tối đa 3 vấn đề ưu tiên, mỗi thẻ có câu trả lời rõ `Vấn đề gì?`, `Ảnh hưởng tới đâu?`, CTA `Xử lý`. Dùng `Xem tất cả 11 vấn đề` để mở đầy đủ bộ lọc và bằng chứng.
- Trong panel xem trước: tầng một cho biết thay đổi trước/sau và tác động nổi bật, tầng hai mới mở chi tiết chuỗi dependency, giờ phân bổ và quy tắc FS.
- Dùng từ ngữ phổ thông `Việc này phải chờ việc khác` thay vì mặc định hiển thị thuật ngữ `Finish-to-Start (FS)` cho người mới. Vẫn giữ thông tin kỹ thuật trong phần nâng cao.

### P2 — Ngày tham chiếu cố định

- `src/utils/calculations.ts` định nghĩa `DEMO_TODAY = '2026-11-07'`. Các cảnh báo quá hạn/tuần tải dựa vào ngày này. Hợp lý cho demo có thể tái lập, nhưng không thể chuyển thẳng sang production.
- **Sửa trong demo:** hiển thị nhãn `Dữ liệu mô phỏng • Ngày tham chiếu: 07/11/2026` và tùy chọn đổi/reset ngày demo nếu có nhu cầu; tránh ghi "Hôm nay" khi chạy demo vào ngày khác.
- Trong production: dùng ngày theo múi giờ người dùng/tổ chức, có quy tắc lịch làm việc và kiểm thử ranh giới ngày.

### P2 — Diễn đạt mức tự động hóa và các lựa chọn xử lý

- Ước tính cân bằng workload theo giờ dự kiến không chứng minh năng lực kỹ năng hay đảm bảo hoàn thành đúng hạn. Bản hiện có đã ghi cảnh báo này, cần giữ.
- Xem trước lịch cần nêu rõ nếu task bị chặn chưa được xử lý nghiệp vụ, việc dời lịch không giải quyết nguyên nhân gốc.
- Đề xuất 2 phương án phải là lựa chọn, không mặc định mọi issue có thể giải quyết đầy đủ bằng đổi người/dời lịch.

## Quyết định

**Đủ tốt làm demo thử nghiệm nội bộ, chưa nên trình là sản phẩm hoàn thiện hoặc tuyên bố ưu thế UX vượt đối thủ.** Giữ năm module. Ưu tiên P1 membership/Undo, tinh gọn Action Center và trình bày ngày demo, sau đó chạy lại E2E ở môi trường Antigravity và chuẩn bị luồng demo 5–7 phút.

## Đầu việc giao Antigravity

1. Sửa reassign/Undo/Redo cho trường hợp chọn nhân sự `Hỗ trợ liên dự án`.
2. Xác định và ghi rõ ngữ nghĩa `updatedAt` sau Undo; sửa snapshot hoặc wording theo quyết định.
3. Tinh gọn Action Center mặc định: Top 3 + Expand, Progressive Disclosure chi tiết bằng chứng.
4. Hiển thị nhãn ngày tham chiếu demo.
5. Viết test: reassign project-member vs non-member, Cancel/Apply/Undo/Redo và state persistence; chạy E2E thực trên localhost với Chrome tại máy phát triển.
6. Không thêm module, AI API hay backend; không thay đổi thiết kế năm module hiện có.
