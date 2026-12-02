# THIẾT KẾ TRUNG TÂM HÀNH ĐỘNG & XEM TRƯỚC TÁC ĐỘNG (ACTION CENTER & SMART IMPACT PREVIEW DESIGN)

**Dự án:** NexoFlow — Nền tảng Quản trị Dự án & Nguồn lực Hiện đại  
**Trọng tâm Khác biệt hóa (Product Differentiation):** *From Project Tracking to Guided Project Management (Từ Theo dõi Dự án sang Quản trị Dự án Có hướng dẫn)*  
**Triết lý Thiết kế:** *Simple by Default, Powerful When Needed (LiveLine UX Philosophy)*

---

## 1. Mục tiêu Sản phẩm & Tư duy Thiết kế

Hầu hết các công cụ quản lý dự án truyền thống chỉ dừng lại ở việc **hiển thị dữ liệu tĩnh** (danh sách việc trễ hạn, biểu đồ trạng thái, bảng giờ làm việc) và buộc người quản lý phải tự dò tìm mối liên hệ giữa các màn hình, tự tính nhẩm hệ quả dây chuyền khi dời lịch hoặc đổi người phụ trách.

**Action Center & Smart Impact Preview** biến NexoFlow thành một hệ thống **Quản trị Dự án Có hướng dẫn (Guided Project Management)** thông qua chu trình 6 bước khép kín ngay trong phân hệ **Tổng quan (`Dashboard`)**:

1. **Phát hiện vấn đề (Detect Problems)**: Tự động quét toàn bộ danh mục hoặc từng dự án bằng bộ quy tắc tất định (deterministic business rules).
2. **Hiểu rõ tác động (Understand Impact)**: Chỉ rõ bằng chứng phát hiện, số công việc phụ thuộc phía sau và cột mốc (Milestone) bị đe dọa.
3. **Khám phá giải pháp (Explore Solutions)**: Cung cấp 2 phương án xử lý trực cảnh: **Phương án A – Điều chỉnh Lịch trình (Reschedule)** và **Phương án B – Điều phối Người phụ trách (Reassign)**.
4. **Xem trước thay đổi (Preview Changes)**: Tính toán trước toàn bộ hệ quả (ngày cũ vs. ngày mới, lan truyền phụ thuộc Finish-to-Start, dịch chuyển cột mốc, tải nguồn lực tuần trước vs. sau) mà **không làm biến đổi trạng thái gốc (Zero State Mutation on Preview)**.
5. **Xác nhận hoặc Hủy an toàn (Confirm or Cancel)**: Hủy xem trước giữ nguyên 100% dữ liệu; Xác nhận áp dụng ghi nhận thay đổi nguyên tử (atomic commit) xuyên suốt cả 5 module.
6. **Hoàn tác toàn cục (Undo Applied Changes)**: Khôi phục tức thì cả lịch trình công việc, trạng thái mở khóa, người phụ trách và ngày kết thúc dự án chỉ với 1 cú nhấp.

---

## 2. Quy tắc Nghiệp vụ Tất định (Deterministic Detection Rules)

Hệ thống phát hiện vấn đề được cài đặt thuần túy trong [`detectActionCenterIssues`](file:///d:/ProjectManagement-Demo/src/utils/calculations.ts) dựa trên mốc ngày tham chiếu `DEMO_TODAY = 2026-11-07` và dữ liệu thật trong Zustand store:

| Danh mục (`ActionIssueCategory`) | Quy tắc Phát hiện Tất định | Quy tắc Chống trùng lặp (De-duplication Rule) | Quy tắc Phân loại Mức độ (`Severity`) |
|---|---|---|---|
| **1. Công việc quá hạn (`overdue`)** | Công việc lá (`getCalculableWorkTasks`), chưa hoàn thành (`status !== 'completed'`), chưa hủy (`status !== 'cancelled'`), **không ở trạng thái bị chặn (`status !== 'blocked'`)** và có `dueDate < DEMO_TODAY`. | Các công việc vừa bị chặn vừa quá hạn (như `PRD-303`) được phân loại vào nhóm `blocked` kèm bằng chứng số ngày quá hạn, đảm bảo **không bao giờ nhân đôi cùng một công việc** ở cả hai nhóm `overdue` và `blocked`. | - **Nghiêm trọng (`critical`)**: Có $\ge 1$ công việc/cột mốc phụ thuộc phía sau hoặc độ ưu tiên `Khẩn cấp`.<br>- **Ưu tiên cao (`high`)**: Quá hạn $\ge 3$ ngày hoặc ưu tiên `Cao`.<br>- **Cần chú ý (`medium`)**: Các trường hợp còn lại. |
| **2. Công việc bị chặn (`blocked`)** | Công việc lá đang mở có `status === 'blocked'`. Bằng chứng trích xuất trực tiếp từ nhận xét điểm nghẽn mới nhất (`comments`), số ngày quá hạn (nếu `dueDate < DEMO_TODAY`) và chuỗi phụ thuộc phía sau. | Mỗi công việc `blocked` xuất hiện đúng 1 lần trong nhóm `blocked`. | - **Nghiêm trọng (`critical`)**: Đang bị chặn đồng thời đã quá hạn (`dueDate < DEMO_TODAY`), hoặc chặn $\ge 2$ công việc / $\ge 1$ cột mốc.<br>- **Ưu tiên cao (`high`)**: Chặn 1 công việc hoặc ưu tiên `Khẩn cấp`/`Cao`. |
| **3. Xung đột lịch phụ thuộc (`dependency_conflict`)** | Công việc chưa hoàn thành có tiền nhiệm (`predecessorIds`) trong cùng dự án thuộc 1 trong 2 trường hợp:<br>- **3a (Vi phạm FS trực tiếp)**: `startDate <= max(predecessor.dueDate)`.<br>- **3b (Xung đột dây chuyền cận kề)**: Có tiền nhiệm chưa hoàn thành đã quá hạn (`pred.dueDate < DEMO_TODAY`) trong khi công việc phụ thuộc dự kiến bắt đầu trong vòng $\le 2$ ngày tới (`startDate <= DEMO_TODAY + 2 ngày`, ví dụ `PRD-306` bắt đầu `09/11` trong khi tiền nhiệm `PRD-303` và `PRD-305` đang quá hạn). | Neo cảnh báo vào công việc phụ thuộc chịu áp lực lịch để tách biệt rõ với bản thân công việc tiền nhiệm quá hạn. | - **Nghiêm trọng (`critical`)**: Vi phạm FS trực tiếp hoặc ảnh hưởng tới cột mốc dự án.<br>- **Ưu tiên cao (`high`)**: Xung đột dây chuyền cận kề. |
| **4. Quá tải nguồn lực tuần (`workload_overload`)** | Sử dụng trực tiếp động cơ [`calculateTeamWeeklyWorkload`](file:///d:/ProjectManagement-Demo/src/utils/calculations.ts): Nhân sự có tổng giờ kế hoạch trong tuần tham chiếu (`02/11 – 08/11/2026`) vượt định mức tuần (`plannedHours > weeklyCapacityHours`). | Mỗi nhân sự quá tải sinh đúng 1 cảnh báo tổng hợp, neo vào công việc chiếm nhiều giờ nhất trong phạm vi đang xem (ví dụ `MKT-204` 16h của Nguyễn Phương Lan `46h/40h`, `HR-403` 24h của Vũ Đăng Khoa `44h/40h`). | - **Nghiêm trọng (`critical`)**: Hiệu suất sử dụng $\ge 120\%$ hoặc vượt $\ge 8\text{h}$.<br>- **Ưu tiên cao (`high`)**: Vượt định mức tuần ($> 100\%$). |
| **5. Cột mốc có nguy cơ trễ (`milestone_at_risk`)** | Cột mốc dự án (`isMilestone === true`, `status !== 'completed'`) có chuỗi tiền nhiệm phía trước (BFS ngược qua [`getUpstreamPredecessors`](file:///d:/ProjectManagement-Demo/src/utils/calculations.ts)) chứa công việc quá hạn, công việc bị chặn, hoặc khoảng đệm (`bufferDays`) trước cột mốc $\le 2$ ngày. | Neo hành động giải quyết vào công việc điểm nghẽn đầu nguồn gây rủi ro cho cột mốc (ví dụ `WEB-103` đối với cột mốc `WEB-M2`, `PRD-303` đối với `PRD-M1`). | - **Nghiêm trọng (`critical`)**: Chuỗi tiền nhiệm có cả việc quá hạn lẫn việc bị chặn, hoặc khoảng đệm $\le 0$.<br>- **Ưu tiên cao (`high`)**: Có việc quá hạn hoặc bị chặn trên đường găng dẫn tới cột mốc. |

---

## 3. Kiến trúc Smart Impact Preview & Giao dịch An toàn (Safe Transactional Workflow)

### 3.1. Phương án A — Điều chỉnh Lịch trình (`computeActionReschedulePreview`)
- **Hàm thuần túy (Pure Function)**: Tái sử dụng trực tiếp [`computeScheduleConflictPreview`](file:///d:/ProjectManagement-Demo/src/utils/calculations.ts) và [`evaluatePredecessorConstraints`](file:///d:/ProjectManagement-Demo/src/utils/calculations.ts) để tính toán:
  1. **Lịch gốc vs. Lịch đề xuất hợp lệ (`effectiveStartDate` – `effectiveDueDate`)**: Tự động kiểm tra ràng buộc FS với các tiền nhiệm phía trước.
  2. **Danh sách công việc phụ thuộc bị đẩy lùi (`dependentChanges`)**: Lan truyền BFS qua toàn bộ chuỗi Finish-to-Start trong cùng dự án.
  3. **Tác động lên Cột mốc (`milestoneImpacts`)**: So sánh ngày cột mốc cũ vs. mới (`oldDueDate` $\rightarrow$ `newDueDate`) và độ co giãn khoảng đệm an toàn (`oldBufferDays` $\rightarrow$ `newBufferDays`).
  4. **Các ràng buộc chưa được giải quyết (`unresolvedConstraints`)**: Cảnh báo rõ nếu công việc phụ thuộc phía sau đang ở trạng thái `Bị chặn` (như `WEB-106`), nếu lịch yêu cầu vi phạm tiền nhiệm, hoặc nếu lịch mới vượt quá ngày kết thúc dự kiến của dự án (`project.endDate`).

### 3.2. Phương án B — Điều phối Người phụ trách (`computeActionReassignPreview`)
- **Hàm thuần túy (Pure Function)**: Giả lập chuyển giao `assigneeId` trên bản sao bộ nhớ và chạy [`calculateTeamWeeklyWorkload`](file:///d:/ProjectManagement-Demo/src/utils/calculations.ts) trước/sau:
  1. **So sánh tải tuần của người giao việc (`currentAssignee`)**: Ví dụ Nguyễn Phương Lan giảm từ `46h/40h (115% - Quá tải)` xuống `30h/40h (75% - Cân bằng)`.
  2. **So sánh tải tuần của người nhận việc (`proposedAssignee`)**:
     - Nếu chọn Đặng Khánh Vy (`u-vy`): Tăng từ `20h/40h (50%)` lên `36h/40h (90% - Trong định mức)`.
     - Nếu chọn Lê Thanh Bình (`u-binh`, định mức `32h/tuần`): Tăng từ `20h/32h (63%)` lên `36h/32h (113%)` $\rightarrow$ Hiển thị **Cảnh báo vượt định mức (`capacityWarning`)** ngay trên bảng xem trước!
  3. **Nguyên tắc trung thực dữ liệu**: Không bao giờ tuyên bố nhân sự mới sẽ làm xong nhanh hơn nếu không có dữ liệu ước tính mới; giữ nguyên lịch trình công việc trừ khi người quản lý chủ động điều chỉnh lịch.

### 3.3. Cam kết Nguyên tử & Hoàn tác Đa Chiều (`Undo / Redo`)
- [`ScheduleHistorySnapshot`](file:///d:/ProjectManagement-Demo/src/models/types.ts) lưu trữ trạng thái trước khi thay đổi của:
  - `startDate`, `dueDate`, `predecessorIds`, `status`, `assigneeId`, `progress`, và dấu thời gian `updatedAt` của các công việc bị ảnh hưởng.
  - `endDate` và danh sách thành viên `memberIds` của dự án (`projectSnapshots`) — đảm bảo khi bàn giao công việc cho thành viên hỗ trợ liên dự án (chưa thuộc `project.memberIds`), việc nhấn **Hoàn tác (`undoScheduleChange`)** sẽ khôi phục chính xác cả `assigneeId`, `project.memberIds` và `updatedAt` về trạng thái ban đầu, và **Làm lại (`redoScheduleChange`)** áp dụng lại nhất quán.
- Khi nhấn **Hoàn tác (`undoScheduleChange`)**, toàn bộ 5 module (`Projects`, `Dashboard`, `Reports`, `Workload`, `Roadmap`) đồng loạt khôi phục về trạng thái trước đó từ cùng một nguồn dữ liệu duy nhất (`useAppStore`).

### 3.4. Thiết kế Tiết lộ Tăng dần (Progressive Disclosure — Simple by Default, Powerful When Needed)
- **Mặc định Tinh gọn (Top 3 Priority View)**: Khi mở `Dashboard`, Action Center chỉ hiển thị **3 cảnh báo quan trọng nhất** để tránh quá tải thông tin. Người dùng có thể nhấn nút **"Xem tất cả 11 vấn đề & Bộ lọc"** để mở rộng toàn bộ danh sách và thanh lọc 5 danh mục.
- **Thẻ Cảnh báo Cực Gọn (`Việc gì xảy ra → Ảnh hưởng gì → Nút Xem cách xử lý`)**:
  1. *Việc gì xảy ra?* (`title`)
  2. *Ảnh hưởng chính 1 dòng?* (`getConciseIssueImpact(issue)`)
  3. *Hành động trực tiếp*: Nút **“Xem cách xử lý →”** (với Quản lý) hoặc các thao tác cá nhân (**Chi tiết**, **Cập nhật trạng thái**, **Báo bị chặn** với Thành viên).
  Toàn bộ mã công việc phụ thuộc (`impactSummary`), hướng xử lý gợi ý (`actionHint`), bằng chứng dữ liệu (`evidence`) và quy tắc tính mức độ nghiêm trọng (`severityRule`) được bảo toàn 100% trong mục mở rộng **“Chi tiết ▾”**.
- **Trải nghiệm Thích ứng Theo Vai trò (`rolePerspective: 'manager' | 'member'`)**:
  - **Quản lý Dự án (`Project Manager`)**: Xem toàn bộ cảnh báo trong phạm vi dự án/danh mục, mở **Smart Impact Preview**, điều chỉnh lịch trình (**Reschedule**), phân công lại (**Reassign**), và thực hiện **Apply / Cancel / Undo / Redo**.
  - **Thành viên (`Team Member`)**: Chỉ hiển thị cảnh báo thuộc công việc cá nhân (`detectMemberPersonalIssues`, chống trùng lặp theo `taskId`), cho phép xem chi tiết, cập nhật trạng thái và báo công việc bị chặn; ẩn hoàn toàn các công cụ điều phối dành cho Quản lý (kèm chú thích rõ đây là điều chỉnh trải nghiệm frontend, chưa phải hệ thống phân quyền bảo mật backend).
- **Smart Impact Preview 2 Tầng**:
  - **Tầng 1 (Mặc định)**: Hiển thị nút chọn kịch bản nhanh, thẻ **So sánh Trước & Sau**, **Tác động chính** (số việc dời theo, tác động cột mốc, cảnh báo định mức giờ tuần, lưu ý hỗ trợ liên dự án hoặc lưu ý công việc bị chặn) và nút **Xác nhận / Hủy** ngay trong tầm mắt.
  - **Tầng 2 (Mở rộng)**: Bảng chi tiết từng công việc phụ thuộc bị ảnh hưởng dây chuyền và ô nhập tùy chỉnh ngày bắt đầu/kết thúc cụ thể.

---

## 4. Giới hạn Hiện tại & Hướng Phát triển Tiếp theo

1. **Giới hạn của Nguyên mẫu Frontend**:
   - Dữ liệu lưu trữ trên `localStorage` của trình duyệt (key `nexoflow-pm-demo-v1`), phù hợp cho trình diễn kịch bản khép kín mà không cần máy chủ backend.
   - Tải nguồn lực tuần đang tính theo phân bổ đều giờ ước tính (`estimatedHours`) qua các ngày làm việc Thứ 2 – Thứ 6 của tuần tham chiếu (`02/11 – 08/11/2026`).
2. **Hướng Cải tiến Tương lai**:
   - Hỗ trợ giải pháp kết hợp (Combo Resolution): Vừa chia nhỏ công việc (Split Task) vừa điều phối lại cho 2 thành viên trong cùng một bước xem trước.
   - Lưu lịch sử Đường cơ sở (Baseline Snapshots) để so sánh phương sai kế hoạch ban đầu so với lịch sau nhiều lần điều chỉnh.
