# NexoFlow — Rà soát bản cập nhật tiếp theo (07/11/2026)

**Nguồn:** `ProjectManagement-Demo(3).zip`, kiểm tra mã trong `src/`, tài liệu `IMPLEMENTATION_STATUS.md`, ảnh `screenshots/19–21` và tự chạy các tình huống logic độc lập.

## Kết luận

Bản cập nhật đã xử lý đúng các vấn đề chính của vòng review trước. Nên **đóng băng việc thêm tính năng mới**, sửa một số chi tiết UX/phân vai và chuẩn bị Product Proposal v4. Đây vẫn là **functional frontend prototype**, chưa phải ứng dụng production.

## Kiểm chứng độc lập

| Nội dung | Kết quả | Phạm vi bằng chứng |
|---|---|---|
| Phát hiện 5 nhóm vấn đề Action Center | PASS | Trực tiếp gọi `detectActionCenterIssues`, nhận 11 vấn đề thuộc 5 nhóm trên bộ dữ liệu mặc định |
| Giữ 3 vấn đề ưu tiên ở chế độ mặc định | PASS (source + screenshot) | `ActionCenterPanel.tsx` chọn `filteredIssues.slice(0, 3)` và có nút mở rộng; ảnh `19-action-center-overview.png` |
| Preview đổi người không sửa dữ liệu | PASS | So sánh snapshot của store trước/sau khi gọi `computeActionReassignPreview` |
| Reassign người ngoài dự án, Undo/Redo danh sách thành viên | PASS | Thử giao task Marketing sang `u-minh`, Undo khôi phục cả `tasks` + `projects` giống nguyên bản, Redo thêm lại |
| Undo/Redo `updatedAt` | PASS | Đã chạy thử, Undo trả đúng timestamp gốc; Redo trả timestamp của bản demo |
| Preview dời lịch, Apply, Undo, Redo | PASS | `WEB-103` dời 07–15/11, đẩy milestone `WEB-M2` sang 06/12; Undo khôi phục toàn bộ `tasks`/`projects`, Redo áp dụng lại |
| Phân bổ tải việc liên thông sau Reassign | PASS | Chuyển `MKT-204` từ Lan sang Vy; Lan 46→30 giờ, Vy 20→36 giờ; Undo khôi phục |
| Bộ unit test 15 ca, build, E2E | **CHƯA XÁC NHẬN ĐỘC LẬP** | Source có 15 test; `IMPLEMENTATION_STATUS.md` ghi PASS. Runtime kiểm tra không có đầy đủ các dependencies đã cài, nên `tsc -b` không thể chạy đầy đủ; các lỗi thiếu `@types/react`, `react-router-dom`, `lucide-react` **không chứng minh source lỗi**. Các hình ảnh trình duyệt trong ZIP là bằng chứng do agent tạo, chưa phải phiên browser test độc lập tại đây. |

## Những điểm cần hoàn thiện trước khi demo cho mentor

### P1 — Góc nhìn Thành viên vẫn thấy Action Center của Quản lý
`DashboardPage.tsx` render `<ActionCenterPanel />` vô điều kiện, trong khi app có `rolePerspective = manager | member`. Do đó người ở demo perspective Thành viên vẫn thấy lựa chọn đổi người phụ trách và dời lịch mang tính điều phối. **Đây là lỗi phân luồng UX/role presentation trong prototype**, không phải lỗ hổng phân quyền backend (demo chưa có backend/auth). Nên chỉ hiển thị các thao tác điều phối cho góc nhìn Quản lý; ở góc nhìn Thành viên, hiển thị cảnh báo công việc của tôi và hành động phù hợp. Không cắt bỏ chức năng Action Center ở vai trò quản lý.

### P2 — Mức độ dễ tiếp cận còn cần tinh gọn
Mặc dù đã chỉ còn 3 cảnh báo mặc định, các thẻ vẫn nhiều text, mã và các nhãn; ảnh 19 cho thấy Action Center chiếm chiều cao đáng kể. Đề xuất thẻ ngắn: **việc gì xảy ra → ảnh hưởng gì → nút Xem cách xử lý**, các con số/kỹ thuật chỉ hiện khi mở rộng.

### P2 — Một số chi tiết bản demo cần nêu rõ
- `DEMO_TODAY = '2026-11-07'` cố định để trình diễn. Đã có nhãn **Dữ liệu mô phỏng · Ngày tham chiếu**; đây là giới hạn có chủ đích. Trước production phải thay bằng đồng hồ/ngày nghiệp vụ có quy tắc múi giờ.
- Preview áp dụng trong app lưu LocalStorage; không có giao dịch DB thực sự, phân quyền thực sự hay xử lý đồng thời nhiều người.
- Đề xuất khôi phục `updatedAt` gốc trong Undo phù hợp mô hình lịch sử thao tác demo, nhưng cần thiết kế audit trail riêng khi lên production.

## Nên làm tiếp
1. Chỉnh đúng **góc nhìn Thành viên / Quản lý** ở Dashboard, không biến role-switcher frontend thành lời cam kết phân quyền thật.
2. Tinh gọn thêm card mặc định của Action Center, giữ thông tin đầy đủ khi mở rộng.
3. Chạy lại `npm ci`, `npm test`, `npm run build` và demo hành trình thật trong workspace của Antigravity; giữ log và ảnh mới.
4. **Dừng thêm feature**, hoàn thiện **Product Proposal v4** có screenshot/demo thực tế và tách ba nhóm: prototype đang chạy / MVP định phát triển / khả năng cho giai đoạn sau.

## Ghi chú
Bản review dựa vào các kiểm tra nêu trên, không xác nhận toàn bộ sản phẩm đã đạt E2E, hiệu suất, accessibility hoặc phù hợp production.
