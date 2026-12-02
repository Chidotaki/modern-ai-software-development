# TRẠNG THÁI TRIỂN KHAI & KẾT QUẢ KIỂM THỬ (IMPLEMENTATION STATUS)

**Dự án:** NexoFlow — Nền tảng Quản trị Dự án & Nguồn lực Hiện đại  
**Ngày cập nhật:** 07/11/2026 — Hoàn tất khắc phục review V5; chốt prototype cho Product Proposal V4.
**Nhánh Git:** `feat/guided-action-center` (Checkpoint nền tảng: `26dc65a`)

---

## 0. Kết quả chốt sau Review V5 (kiểm chứng lại trên Windows)

Tài liệu đầu vào thực tế: `NexoFlow_V5_Final_Review_2026-11-07.md` nằm ở thư mục gốc repository (không có thư mục `docs/`). Giữ nguyên nền tảng Action Center đang hoạt động và năm module.

### Hai vấn đề đã khắc phục

- **Dashboard Thành viên:** bốn KPI là Công việc của tôi (đang mở), Quá hạn của tôi, Bị chặn của tôi, Sắp đến hạn. KPI và drilldown dùng cùng tập task tính được, chưa hủy, giao đúng `currentUserId`; không lấy dữ liệu từ bộ lọc dự án của Quản lý. Đổi vai trò/người sẽ đóng drilldown cũ. Ẩn bộ chọn phạm vi, bảng portfolio, biểu đồ nguồn lực, danh sách điều phối và cột mốc toàn danh mục khỏi Dashboard Thành viên.
- **Cập nhật trạng thái:** selector Dashboard chỉ xuất hiện trên task cá nhân. `updateTask()` kiểm tra vai trò và người phụ trách hiện tại trước khi ghi trạng thái, chặn cả callback cũ sau khi đổi thành viên và task chưa phân công. Guard áp dụng cả đường cập nhật qua drawer dùng chung; đây vẫn là quy tắc UX frontend, không phải backend RBAC.
- **Dashboard Quản lý:** giữ KPI portfolio/dự án, biểu đồ, Action Center và các công cụ điều phối hiện có.
- **Phân loại deadline:** `due_soon` có nhãn “Sắp đến hạn” riêng. `isTaskDueSoon()` dùng chung cho KPI cá nhân và cảnh báo bổ sung: `0 <= daysLeft <= 7`. Đúng ngày hạn chưa quá hạn; `overdue` chỉ khi `dueDate < today` và việc chưa hoàn thành/chưa hủy. Hạn chưa qua trong drilldown dùng màu trung tính. Giữ thứ tự ưu tiên và chống trùng task của Action Center.

### Kết quả chạy mới

| Kiểm tra | Kết quả |
|---|---|
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.app.json` | PASS |
| `npm test` | PASS — **24/24 tests** (16 hồi quy sẵn có + 8 ca V5) |
| `npm run build` | PASS — `tsc -b && vite build`; còn cảnh báo bundle lớn hơn 500 kB, không chặn build |
| `node scripts/validate-v5.mjs` | PASS — Chrome headless trên **bundle production `dist/`**, desktop 1600×1100 và Thành viên mobile 390×844 |
| Lỗi trình duyệt | **0 page/runtime errors, 0 console errors** |

Regression V5 kiểm tra hạn 08/11 tại ngày tham chiếu 07/11 (trước hạn), 08/11 (đúng hạn), 09/11 (sau hạn), biên 7/8 ngày; loại bỏ task completed/cancelled ở cả ba mốc; chặn trạng thái task người khác/chưa phân công/callback cũ và giữ quyền cập nhật portfolio của Quản lý.

Kiểm thử giao diện đối chiếu chính xác số lượng và ID task của cả bốn KPI cho **8/8 thành viên**, kiểm tra cập nhật task cá nhân, đổi Lan → Bình, bộ lọc dự án cũ không rò sang Thành viên, nhãn Sắp đến hạn ngày 08/11 và bố cục mobile không tràn ngang. Trình duyệt chạy trong context riêng, không sửa localStorage dùng để trình bày của người dùng.

### Giao dịch và liên thông năm module

- **Reschedule WEB-103:** Preview/Cancel không đổi tasks/projects/history. Apply dời hạn từ 05/11 → 15/11; WEB-M2 và ngày kết thúc dự án từ 04/12 → 06/12. Undo/Redo khôi phục chính xác toàn bộ tasks/projects, gồm `updatedAt`.
- **Dashboard / Projects / Reports / Roadmap:** kiểm tra giá trị mới thực tế trên DOM (hạn WEB-103, ngày kết thúc dự án và cột mốc).
- **Workload:** sau dời lịch, Hoàng Anh Tuấn có 0h ở tuần 02–08/11; sang tuần 09–15/11 hiển thị WEB-103, lịch 07–15/11, 24h. Đây là cùng thay đổi vừa áp dụng ở Action Center.
- **Reassign MKT-205 từ Lan sang Minh:** Preview/Cancel không ghi dữ liệu; Apply thêm Minh vào thành viên dự án; Undo/Redo khôi phục chính xác người phụ trách và `memberIds`. Workload của Lan cập nhật từ 46h xuống 28h. Kết thúc test Undo về dữ liệu ban đầu và reload xác nhận localStorage giữ nguyên.
- Nhật ký có thể chạy lại: `scripts/validate-v5.mjs`; kết quả: `screenshots/v5-validation-results.json`. Script tự phục vụ bundle production và đóng máy chủ/trình duyệt khi xong. Môi trường sandbox chặn localhost, nên lần kiểm chứng thành công chạy ngoài sandbox theo quyền được cấp.

### Ảnh mới cho Product Proposal V4

| Ảnh | Nội dung |
|---|---|
| [08-dashboard-member-role.png](screenshots/08-dashboard-member-role.png) | Lan: 4 việc mở, 0 quá hạn, 0 bị chặn, 3 sắp đến hạn |
| [22-member-upcoming-drilldown.png](screenshots/22-member-upcoming-drilldown.png) | Drilldown chỉ gồm MKT-204, MKT-205, PRD-304 của Lan |
| [23-member-due-soon-category.png](screenshots/23-member-due-soon-category.png) | Bình: nhãn Sắp đến hạn cho task hạn 08/11 |
| [24-member-mobile.png](screenshots/24-member-mobile.png) | Dashboard Thành viên 390px |
| [07-dashboard-portfolio.png](screenshots/07-dashboard-portfolio.png), [19-action-center-overview.png](screenshots/19-action-center-overview.png) | Dashboard/Action Center Quản lý |
| [20-smart-impact-preview-reschedule.png](screenshots/20-smart-impact-preview-reschedule.png), [21-smart-impact-preview-reassign.png](screenshots/21-smart-impact-preview-reassign.png) | Preview trước Apply |
| [25-v5-projects-synced.png](screenshots/25-v5-projects-synced.png), [26-v5-reports-synced.png](screenshots/26-v5-reports-synced.png), [27-v5-roadmap-synced.png](screenshots/27-v5-roadmap-synced.png), [28-v5-workload-synced.png](screenshots/28-v5-workload-synced.png) | Dữ liệu sau cùng một thay đổi lịch liên thông các module |

**Chốt phạm vi:** hoàn tất hai vấn đề V5; dừng mở rộng frontend để dùng trong buổi trình bày Product Proposal V4. Không thêm module, backend, AI hay tính năng lớn. `DEMO_TODAY = 2026-11-07`, lưu localStorage, là prototype trình diễn.

Các mục V4 và hồi quy trước đó bên dưới được giữ để tra cứu; kết quả chạy mới ở mục 0 là trạng thái bàn giao hiện tại.

---

## 1. Hạng mục Khác biệt hóa Sản phẩm: Action Center & Smart Impact Preview (V4)

| Thành phần | Mô tả Triển khai Thực tế | Tệp Nguồn Chính | Trạng thái & Kiểm chứng |
|---|---|---|---|
| **Role-Adaptive Action Center (`manager` vs `member`)** | - **Project Manager (`rolePerspective === 'manager'`)**: Xem toàn bộ cảnh báo trong phạm vi dự án/danh mục, mở **Smart Impact Preview**, điều chỉnh lịch trình (**Reschedule**), phân công lại công việc (**Reassign**), và thực hiện **Apply / Cancel / Undo / Redo**.<br>- **Team Member (`rolePerspective === 'member'`)**: Chỉ hiển thị cảnh báo thuộc công việc cá nhân của thành viên đang chọn (`detectMemberPersonalIssues`), hỗ trợ **Xem chi tiết**, **Cập nhật trạng thái**, và **Báo bị chặn / Gỡ bị chặn** trực tiếp trên thẻ; **ẩn hoàn toàn** các thao tác điều phối của Quản lý (kèm nhãn minh bạch đây là điều chỉnh trải nghiệm frontend, không phải phân quyền bảo mật backend). | `src/features/dashboard/ActionCenterPanel.tsx`, `src/features/dashboard/DashboardPage.tsx`, `src/utils/calculations.ts` | **HOÀN TẤT (PASS)** — Kiểm chứng qua Vitest (`V4-ROLE-AC`) & Chrome E2E (`08-dashboard-member-role.png`, `19-action-center-overview.png`). |
| **Guided Action Center — Progressive Disclosure (Top 3 Default & Thẻ Rút gọn)** | Mặc định hiển thị **3 cảnh báo quan trọng nhất** với bố cục cực gọn (*Vấn đề gì xảy ra → Ảnh hưởng chính 1 dòng qua `getConciseIssueImpact` → Nút Xem cách xử lý*). Toàn bộ mã công việc phụ thuộc, gợi ý xử lý, bằng chứng dữ liệu và quy tắc tính toán được bảo toàn 100% trong mục mở rộng **“Chi tiết ▾”**. Có nút **“Xem tất cả 11 vấn đề & Bộ lọc”** để mở rộng toàn bộ danh sách. | `src/features/dashboard/ActionCenterPanel.tsx`, `src/utils/calculations.ts` | **HOÀN TẤT (PASS)** — Kiểm chứng qua Vitest (`AC-01`, `V3-P3-ACTION-HINT`) & Chrome E2E (`19-action-center-overview.png`). |
| **Smart Impact Preview — Phương án A (Reschedule, 2 Tầng)** | **Tầng 1 (Mặc định)**: Nút kịch bản nhanh, so sánh Trước/Sau, tác động chính (số việc dời theo, tác động cột mốc `milestoneImpacts`, cảnh báo trung thực khi task bị chặn) và nút Xác nhận/Hủy ngay trong tầm mắt. **Tầng 2 (Mở rộng)**: Bảng chi tiết các công việc phụ thuộc bị ảnh hưởng dây chuyền và ô nhập ngày tùy chỉnh. | `src/features/dashboard/ActionCenterPanel.tsx`, `src/utils/calculations.ts` | **HOÀN TẤT (PASS)** — Kiểm chứng qua Vitest (`AC-02`) & Chrome E2E (`20-smart-impact-preview-reschedule.png`). |
| **Smart Impact Preview — Phương án B (Reassign, 2 Tầng)** | Xem trước tác động chuyển người phụ trách: hiển thị tải tuần Trước/Sau của cả người giao và người nhận, cảnh báo vượt định mức (`capacityWarning`), thông báo hỗ trợ liên dự án (`cross-project-member-notice` khi người nhận chưa thuộc dự án), và mục mở rộng quy tắc bảo toàn lịch trình. | `src/features/dashboard/ActionCenterPanel.tsx`, `src/utils/calculations.ts` | **HOÀN TẤT (PASS)** — Kiểm chứng qua Vitest (`AC-03`, `V3-P1-MEM`) & Chrome E2E (`21-smart-impact-preview-reassign.png`). |
| **Giao dịch An toàn & Hoàn tác Đa chiều (`Undo / Redo` Nhất quán)** | Xem trước (`Preview`) không làm biến đổi state; `Cancel` giữ nguyên dữ liệu 100%; `Apply` cam kết nguyên tử; `Undo` (`undoScheduleChange`) và `Redo` (`redoScheduleChange`) khôi phục nhất quán `startDate`, `dueDate`, `status`, `assigneeId`, **`project.memberIds` (kể cả khi gán người ngoài dự án)**, `project.endDate` và dấu thời gian **`updatedAt`**. | `src/store/useAppStore.ts`, `src/models/types.ts` | **HOÀN TẤT (PASS)** — Kiểm chứng qua Vitest (`V3-P1-MEM`, `V3-P2-UPDATED-AT`, `AC-02`, `AC-03`, `P0-01`, `P0-01b`). |

---

## 2. Kết quả Khắc phục Các Vấn đề Kỹ thuật Trước đó (V2, P0 & P1)

| Mã Vấn đề | Giải pháp Kỹ thuật Đã Triển khai | Trạng thái & Kiểm thử |
|---|---|---|
| **V2-HIGH (FS Validation)** | Tầng kiểm tra ràng buộc FS thống nhất `evaluatePredecessorConstraints` tích hợp vào mọi đường cập nhật lịch (`quickAddTask`, `proposeTaskScheduleChange`, `commitDirectScheduleChange`, `updateTask`, `ActionCenterPanel`). | **ĐÃ KHẮC PHỤC (PASS)** (`V2-HIGH-A`, `V2-HIGH-B`, `V2-HIGH-C`, `17-fs-predecessor-constraint-modal.png`) |
| **V2-MEDIUM (Task Code)** | Hàm `generateUniqueTaskCode` kết hợp bộ đếm tăng đơn điệu `projectTaskSeq` theo từng dự án, chống trùng mã tuyệt đối sau khi xóa công việc. | **ĐÃ KHẮC PHỤC (PASS)** (`V2-MEDIUM-CODE`) |
| **V2-UX (Mobile Pinch & Jump)** | Listener `touchmove` `{ passive: false }` hỗ trợ chụm 2 ngón tay thu phóng Gantt mượt mà trên màn hình cảm ứng + ô chọn **Đi tới công việc trên Timeline** (`scrollToTask`) + nhãn công việc ghim trái. | **ĐÃ KHẮC PHỤC (PASS)** (`15-mobile-390-timeline.png`, `18-mobile-390-after-pinch-zoom.png`) |
| **P0-01 (Atomic Cancel Preview)** | Lưu `pendingDependency` trong `scheduleConflictPreview`; nhấn Hủy xóa sạch preview không để lại phụ thuộc dư thừa. | **ĐÃ KHẮC PHỤC (PASS)** (`P0-01`, `P0-01b`) |
| **P0-02 (Cross-Project FS)** | Chặn hoàn toàn phụ thuộc Finish-to-Start xuyên dự án. | **ĐÃ KHẮC PHỤC (PASS)** (`P0-02`) |
| **P0-03 (Recursive Delete)** | Hàm đệ quy `getTaskAndAllDescendantIds` xóa toàn bộ công việc con/cháu/chắt và dọn sạch `predecessorIds`. | **ĐÃ KHẮC PHỤC (PASS)** (`P0-03`) |
| **P1-02 (Genuine `.xlsx` Export)** | Xuất sổ tính nhị phân OpenXML `.xlsx` chuẩn (`PK\x03\x04`) qua SheetJS trong `src/utils/excelExport.ts`. | **ĐÃ KHẮC PHỤC (PASS)** (`P1-02`) |

---

## 3. Kết quả Chạy Kiểm thử Tự động (Automated Test Results)

### A. Bộ Kiểm thử Đơn vị & Hồi quy Vitest (`npm test`)
- **Tệp kiểm thử**: `src/store/__tests__/p0-regressions.test.ts`
- **Kết quả V4 đã ghi nhận trước đây**: **16/16 tests PASSED** (`145ms`). Lần chạy sau khắc phục V5: **24/24 PASS**, xem mục 0.
  1. `P0-01`: Hủy hộp thoại xem trước phụ thuộc/lịch trình không để lại phụ thuộc dư thừa.
  2. `P0-01b`: Xác nhận hộp thoại xem trước ghi nguyên tử cả phụ thuộc và ngày mới; `undoScheduleChange()` hoàn tác cả hai.
  3. `P0-02`: Từ chối hoàn toàn phụ thuộc Finish-to-Start xuyên dự án.
  4. `P0-03`: Xóa công việc cha xóa đệ quy toàn bộ công việc con/cháu/chắt và làm sạch tham chiếu `predecessorIds`.
  5. `P1-02`: Xuất tệp `.xlsx` tạo buffer nhị phân OpenXML hợp lệ (`PK\x03\x04`) và đọc lại nguyên vẹn qua SheetJS.
  6. `V2-HIGH-A`: `quickAddTask` có `predecessorIds` tự động dịch ngày bắt đầu sang `max(predecessor.dueDate) + 1 ngày`.
  7. `V2-HIGH-B`: `proposeTaskScheduleChange` dời công việc sớm hơn ngày hoàn thành của tiền nhiệm kích hoạt hộp thoại cảnh báo FS, không ghi đè ngày vi phạm vào store.
  8. `V2-HIGH-C`: Đảm bảo ràng buộc FS với công việc có nhiều tiền nhiệm và chặn mọi đường cập nhật trực tiếp (`updateTask`, `commitDirectScheduleChange`).
  9. `V2-MEDIUM-CODE`: Sinh mã công việc tăng đơn điệu (`generateUniqueTaskCode`), không trùng mã sau khi xóa công việc.
  10. `AC-01`: Action Center phát hiện tất định đủ 5 nhóm vấn đề và không nhân đôi công việc giữa `overdue` và `blocked`.
  11. `AC-02`: Smart Impact Preview Phương án A (`Reschedule`) xem trước không làm biến đổi state, áp dụng nguyên tử xuyên module (cập nhật cả cột mốc `WEB-M2` và `project.endDate`), và `Undo` khôi phục 100%.
  12. `AC-03`: Smart Impact Preview Phương án B (`Reassign`) xem trước tải nguồn lực tuần và cảnh báo vượt định mức (`36h/32h`), áp dụng nguyên tử, và `Undo` khôi phục 100%.
  13. `V3-P1-MEM`: Bàn giao công việc cho nhân sự chưa thuộc dự án (`u-minh` vào `proj-mkt`) tự động thêm vào `project.memberIds` khi `Apply`, **xóa khỏi `project.memberIds` về nguyên trạng khi `Undo`**, và thêm lại khi `Redo`.
  14. `V3-P2-UPDATED-AT`: `Undo` khôi phục chính xác dấu thời gian `updatedAt` ban đầu trước thao tác của tất cả công việc bị ảnh hưởng, và `Redo` cập nhật lại `updatedAt = DEMO_TODAY`.
  15. `V3-P3-ACTION-HINT`: Mọi cảnh báo trong Action Center đều cung cấp đầy đủ 3 thông tin dễ hiểu bằng tiếng Việt (`title`, `impactSummary`, `actionHint`) và dòng tóm tắt ngắn gọn (`getConciseIssueImpact`).
  16. `V4-ROLE-AC`: Góc nhìn **Thành viên (`rolePerspective === 'member'`)** chỉ nhận các cảnh báo thuộc công việc cá nhân (`detectMemberPersonalIssues`, chống trùng lặp theo `taskId`), hỗ trợ báo công việc bị chặn / cập nhật trạng thái trực tiếp mà không lộ cảnh báo của thành viên khác.

### B. Kiểm thử Biên dịch Production & Trình duyệt Đầu-Cuối (`npm run build` & `validate.mjs`)
- **Biên dịch Production (`tsc -b && vite build`)**: **PASS (Exit code 0)**.
- **Kiểm thử E2E trên Google Chrome (`validate.mjs`)**: **0 lỗi Page/Runtime**, kiểm chứng đầy đủ luồng Action Center (Detect → Preview Reschedule → Cancel → Confirm → Undo; Detect Overload → Preview Reassign → Confirm → Undo), Smart Timeline Desktop & Mobile Pinch-to-Zoom (`390x844`), và xuất báo cáo `.xlsx` thực tế.

---

## 4. Giới hạn Đã Biết & Định hướng Tiếp theo

- **Lưu trữ Trình duyệt (`localStorage`)**: Dữ liệu được đồng bộ bền vững trên trình duyệt phục vụ trình diễn nguyên mẫu frontend độc lập (không yêu cầu backend/database).
- **Trạng thái chốt demo**: Dừng mở rộng chức năng sau khắc phục V5; sử dụng bản hiện tại cho Product Proposal V4. Không triển khai thêm các ý tưởng mở rộng trong đợt này.
