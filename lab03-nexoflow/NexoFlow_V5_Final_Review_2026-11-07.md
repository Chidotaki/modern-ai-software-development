# NexoFlow — Review bản demo lần 5 (ZIP ProjectManagement-Demo(4))

Ngày đánh giá: 07/11/2026. Phạm vi: UX thích ứng vai trò, Action Center, lưu trạng thái và hồi quy luồng xử lý. Đây là frontend prototype, không phải đánh giá bảo mật hay nghiệm thu production.

## 1. Kết quả đã kiểm chứng

- Code duy trì cả năm phân hệ Projects, Dashboard, Reports, Workload, Roadmap.
- `ActionCenterPanel.tsx` phân nhánh theo `rolePerspective`: quản lý nhận cảnh báo toàn danh mục và Smart Impact Preview; thành viên nhận `detectMemberPersonalIssues()` và chỉ có thao tác xem chi tiết, sửa trạng thái, báo/gỡ bị chặn. Nút reschedule/reassign không render ở nhánh thành viên.
- Action Center mặc định hiển thị ba cảnh báo ưu tiên, có chế độ mở toàn bộ; bằng chứng sâu nằm dưới nút Chi tiết. Ảnh `08-dashboard-member-role.png` và `19-action-center-overview.png` có trong ZIP phản ánh giao diện mới.
- **TypeScript check**: PASS (`node node_modules/typescript/bin/tsc --noEmit -p tsconfig.app.json` trên bản giải nén).
- **Thử nghiệm logic độc lập trực tiếp trên store**: PASS cho (a) bộ lọc cảnh báo chỉ thuộc người được chọn, (b) preview đổi người không thay đổi state, (c) apply đổi người thêm thành viên mới và Undo/Redo khôi phục đúng, (d) preview dời lịch không thay đổi state, (e) apply dời lịch rồi Undo khôi phục ngày và `updatedAt`.
- `IMPLEMENTATION_STATUS.md` báo 16/16 Vitest và Chrome E2E PASS. Chưa xác minh lại độc lập toàn bộ các kết quả này; chạy Vitest/build trong môi trường Linux đánh giá bị chặn vì ZIP mang `node_modules` cài trên Windows, thiếu `@rollup/rollup-linux-x64-gnu`. Đây là giới hạn môi trường đánh giá, không phải bằng chứng app lỗi trên Windows.

## 2. Cần sửa trước khi chốt demo mentor

### P1 — Dashboard ở góc nhìn thành viên vẫn hiển thị KPI toàn tổ chức và cho sửa task ngoài phần việc cá nhân

**Vị trí**: `src/features/dashboard/DashboardPage.tsx`.

**Bằng chứng**: `memberTasks` đã được tính nhưng bốn thẻ KPI vẫn lấy `allCalculableTasks`, `portfolioOverdueTasks`, `portfolioBlockedTasks`, `projectsRequiringAttention`, `overloadedMembers`. Khi click KPI, `getDrilldownTasks()` trả về các công việc toàn danh mục; mỗi hàng vẫn có `updateTask(t.id, { status: ... })` mà không kiểm tra `rolePerspective` hay `assigneeId`. `updateTask` trên demo store không giới hạn theo vai trò; đã kiểm chứng trực tiếp khả năng thay đổi trạng thái task thuộc người khác khi đang ở perspective Thành viên.

**Đề xuất**: Trong Member Perspective ưu tiên KPI cá nhân: công việc của tôi, quá hạn của tôi, bị chặn của tôi, sắp đến hạn. KPI drilldown ở góc nhìn thành viên chỉ hiển thị task `assigneeId === currentUserId`; cập nhật trạng thái chỉ với task đó. Portfolio Dashboard/Workload toàn tổ chức phải ẩn hoặc đặt dưới góc nhìn Quản lý. Nếu vẫn giữ dữ liệu tổng quan ở member, giới hạn read-only và diễn giải rõ; tốt nhất chọn một trải nghiệm cá nhân nhất quán. Đây là giới hạn UX frontend, không phải thay thế backend RBAC.

**Tiêu chí nghiệm thu**: Chọn Thành viên Lan -> mọi KPI và drilldown cá nhân đều từ task giao Lan; không có selector cập nhật trạng thái của task giao Bình. Chuyển lại Quản lý -> KPI portfolio và điều phối hoạt động như trước.

### P2 — Công việc sắp đến hạn bị phân loại thành quá hạn

**Vị trí**: `src/utils/calculations.ts`, `detectMemberPersonalIssues()` đoạn tạo cảnh báo cá nhân trong 7 ngày sắp tới.

**Bằng chứng**: Với việc hạn 08/11, ngày tham chiếu 07/11, issue có tiêu đề `Sắp đến hạn ...` nhưng `category: 'overdue'`. Do đó nhãn/bộ lọc có thể gọi sai là quá hạn. Đã kiểm chứng qua dữ liệu demo của nhiều thành viên.

**Đề xuất**: Dùng category/nhãn riêng `Sắp đến hạn` (có thể là member-only `due_soon`) hoặc ánh xạ hiển thị tương ứng nhưng **không cộng vào chỉ số Quá hạn**; giữ nguyên điều kiện `overdue` chỉ khi ngày hạn đã qua và việc còn mở. Thêm test cho ngày trước hạn, đúng hạn, sau hạn.

## 3. Không cần bổ sung tính năng mới

- Giữ năm module, template, Smart Timeline, Action Center, Smart Impact Preview.
- Không thêm backend, AI, module thứ sáu, hoặc thay đổi design system.
- Khi hai vấn đề trên được sửa và test ở vai trò Quản lý/Thành viên, **dừng mở rộng frontend để chuyển sang Product Proposal V4 có ảnh minh họa prototype**.
- Phân biệt demo dùng localStorage và `DEMO_TODAY = 2026-11-07` với hệ thống production thực tế.

## 4. Checklist bàn giao

1. Check TypeScript, Vitest và production build trên máy phát triển Windows.
2. Trình duyệt: đổi role Manager/Member -> xác nhận cả KPI, drilldown, Action Center và thao tác trạng thái đúng ngữ cảnh.
3. Thử mốc `Sắp đến hạn` ngày 08/11 và `Quá hạn` ngày trước 07/11 với demo date 07/11; loại và số liệu phải đúng.
4. Thử lại Action Center: preview, cancel, apply, undo, redo; kiểm tra Projects/Dashboard/Workload/Reports/Roadmap cùng nguồn dữ liệu.
5. Chụp ảnh góc nhìn Thành viên sau sửa; cập nhật `IMPLEMENTATION_STATUS.md` đúng kết quả quan sát.
