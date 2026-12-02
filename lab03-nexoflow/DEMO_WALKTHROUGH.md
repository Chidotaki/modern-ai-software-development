# KỊCH BẢN TRÌNH DIỄN SẢN PHẨM (END-TO-END DEMO WALKTHROUGH)

Tài liệu này hướng dẫn chi tiết từng bước trình diễn nguyên mẫu **NexoFlow** — từ trải nghiệm cốt lõi **Quản trị Dự án Có hướng dẫn (Guided Project Management: Action Center & Smart Impact Preview)** đến toàn bộ 5 module liên kết chặt chẽ trên một nguồn dữ liệu duy nhất.

---

## Phần A — Kịch bản Điểm nhấn Khác biệt (Guided Project Management Demo Scenario)

### Kịch bản 1: Xử lý Công việc Quá hạn có Chuỗi Phụ thuộc & Bảo vệ Cột mốc (`Option A – Reschedule`)

1. **Khởi động & Đặt lại Dữ liệu Chuẩn**:
   - Mở phân hệ **Tổng quan (`/dashboard`)**.
   - Nếu trước đó đã thao tác thử nghiệm, nhấn nút **“Khôi phục mẫu”** ngay trên thanh tiêu đề của **Trung tâm Phát hiện Vấn đề & Xem trước Tác động (Action Center)** (hoặc ở góc dưới thanh bên trái).
2. **Bước 1 — Phát hiện vấn đề theo Triết lý LiveLine (Simple by Default, Powerful When Needed)**:
   - Ngay trên tiêu đề Dashboard và Action Center, hệ thống hiển thị rõ nhãn **`Dữ liệu mô phỏng • Ngày tham chiếu: 07/11/2026`**.
   - **Mặc định Tinh gọn (Top 3 ưu tiên cao nhất)**: Action Center chỉ hiển thị **3 vấn đề cấp bách nhất** để người mới không bị choáng ngợp. Mỗi thẻ mặc định trả lời ngắn gọn 3 câu hỏi:
     - **Vấn đề gì?**: `[WEB-103] Quá hạn 2 ngày: Xây dựng Microservice Giỏ hàng & Đồng bộ Tồn kho Thời gian thực`
     - **Ảnh hưởng?**: Làm chậm 4 công việc phía sau (`WEB-106`, `WEB-109`, `WEB-107`, `WEB-108`) và có nguy cơ làm trễ cột mốc `[WEB-M2]` (`04/12/2026`).
     - **Hướng xử lý?**: Dời lịch từ ngày tham chiếu để cập nhật các việc phía sau, hoặc chuyển người hỗ trợ.
   - *(Tùy chọn mở rộng)*: Nhấn **“Bằng chứng & Quy tắc ▾”** ở chân thẻ để xem bằng chứng dữ liệu chi tiết và quy tắc đánh giá nghiêm trọng.
3. **Bước 2 — Mở bảng Xem trước Tác động 2 Tầng (Smart Impact Preview)**:
   - Nhấn nút **“Xem giải pháp →”** trên thẻ `[WEB-103]`.
   - Khung **Xem trước Tác động (Chưa lưu thay đổi)** mở ra ngay bên phải (không chồng hộp thoại modal):
     - **Tầng 1 (Mặc định — Ra quyết định nhanh)**:
       - Nút chọn kịch bản nhanh **“Từ ngày tham chiếu (07/11, giữ thời lượng)”**.
       - Thẻ **So sánh Trước & Sau**: `28/10/2026 – 05/11/2026` $\rightarrow$ **`07/11/2026 – 15/11/2026` (`+10 ngày`)** cùng nhãn **Tự động dời theo: 4 việc phía sau**.
       - Thẻ **Cột mốc `[WEB-M2]`**: `04/12/2026 → 06/12/2026 (+2N)`.
       - Hộp **Lưu ý quan trọng trước khi áp dụng**: Cảnh báo rõ `[WEB-106]` phía sau đang bị chặn và lịch mới vượt khung kết thúc dự kiến.
       - Nút **“Hủy xem trước”** và **“Xác nhận & Áp dụng (5 việc)”** nằm ngay trong tầm mắt mà không cần cuộn trang.
     - **Tầng 2 (Mở rộng chuyên sâu)**: Nhấn **“Chi tiết chuyên sâu: Bảng lịch dây chuyền (4 việc) & Tùy chỉnh ngày cụ thể ▾”** để xem bảng chi tiết 4 hạng mục phụ thuộc (`WEB-106`, `WEB-107`, `WEB-108`, `WEB-M2`) và ô nhập ngày tùy chỉnh.
     - **So sánh phương án thay thế**: Nhấn thử nút **“Gia hạn ngắn (+3 ngày)”** (`28/10 – 10/11/2026`) — quan sát cột mốc `[WEB-M2]` chuyển sang màu xanh **“Giữ nguyên 04/12/2026”**! Nhấn lại **“Từ ngày tham chiếu (07/11)”** để xem kịch bản dời cột mốc.
4. **Bước 3 — Kiểm chứng Hủy Xem trước (Cancel Without Mutation)**:
   - Nhấn nút **“Hủy xem trước”** — bảng xem trước đóng lại, công việc `[WEB-103]` vẫn giữ nguyên hạn cũ `05/11/2026` và vẫn nằm trong danh sách Quá hạn.
5. **Bước 4 — Xác nhận Áp dụng & Kiểm tra Liên thông 5 Module (Confirm & Cross-Module Sync)**:
   - Mở lại **“Xem giải pháp →”** trên `[WEB-103]` và nhấn **“Xác nhận & Áp dụng (5 việc)”**.
   - Quan sát sự đồng bộ tức thì:
     - **Tại Dashboard & Action Center**: Cảnh báo quá hạn của `[WEB-103]` biến mất ngay lập tức; số việc quá hạn toàn danh mục giảm từ `3` xuống `2`; thanh thông báo xanh lá hiện rõ thao tác vừa áp dụng kèm nút **“↶ Hoàn tác ngay về trạng thái trước”**.
     - **Tại Dự án (`/projects`)**: Chọn dự án `WEB-01` và mở **Smart Timeline** — các thanh Gantt của `WEB-103`, `WEB-106`, `WEB-107`, `WEB-108` và cột mốc `WEB-M2` đã dịch chuyển sang lịch mới (`06/12/2026`).
     - **Tại Báo cáo (`/reports`)**: Mở *Báo cáo Công việc Quá hạn* — `WEB-103` không còn nằm trong danh sách quá hạn.
     - **Tại Lộ trình (`/roadmap`)**: Khung thời gian dự án `WEB-01` và cột mốc `WEB-M2` phản ánh ngày mới `06/12/2026`.
6. **Bước 5 — Hoàn tác Toàn cục (Undo & Verify Restoration)**:
   - Quay lại **Tổng quan (`/dashboard`)** (hoặc ngay trên thanh công cụ **Smart Timeline**), nhấn nút **“Hoàn tác (1)”**.
   - Toàn bộ lịch của 5 hạng mục (`WEB-103`, `WEB-106`, `WEB-107`, `WEB-108`, `WEB-M2`), ngày kết thúc dự án `WEB-01` (`04/12/2026`) và thẻ cảnh báo trong **Action Center** lập tức khôi phục nguyên trạng 100%!

---

### Kịch bản 2: Điều phối lại Nguồn lực Quá tải Tuần & Bàn giao Liên Dự án (`Option B – Reassign`)

1. Trong **Action Center** tại `/dashboard`, nhấn nút **“Xem tất cả 11 vấn đề & Bộ lọc”** (hoặc nút **“+ Xem thêm 8 vấn đề khác & Bộ lọc phân loại”**), sau đó chọn bộ lọc **“Quá tải tuần (2)”** và tìm thẻ **Quá tải nguồn lực: Nguyễn Phương Lan (46h/40h tuần này)**.
2. Nhấn **“Xem giải pháp →”** — bảng **Smart Impact Preview** tự động mở sang tab **Phương án B: Chuyển Người phụ trách** cho công việc `[MKT-205] Tối ưu hóa nội dung Landing Page & Chuỗi Email Automation` (`18h`).
3. Quan sát bảng so sánh định mức tuần Trước / Sau:
   - **Người phụ trách hiện tại (`Nguyễn Phương Lan`)**: Giảm từ `46h/40h (115% - Quá tải)` xuống **`28h/40h (70% - Cân bằng)`**.
   - **Người nhận bàn giao (`Phạm Thu Hương` hoặc `Đặng Khánh Vy`)**: Hiển thị rõ số giờ dự kiến sau khi nhận bàn giao và trạng thái nằm trong ngưỡng an toàn.
   - *(Thử nghiệm cảnh báo định mức)*: Mở ô chọn nhân sự và chọn **Lê Thanh Bình (`20h/32h`)** — hệ thống lập tức hiển thị **Cảnh báo định mức màu đỏ** vì tổng giờ của Bình sẽ lên `38h/32h (119%, vượt 6h)`!
   - *(Thử nghiệm hỗ trợ liên dự án)*: Chọn **Trần Nhật Minh** (nhân sự chưa thuộc danh sách thành viên dự án `[MKT-02]`) — hệ thống hiển thị hộp thông báo **Hỗ trợ liên dự án** cho biết khi xác nhận sẽ tự động thêm thành viên vào dự án, và nếu **Hoàn tác (Undo)** sẽ khôi phục nguyên trạng cả người phụ trách lẫn danh sách thành viên dự án (`project.memberIds`).
4. Chọn lại **Phạm Thu Hương** (hoặc **Đặng Khánh Vy**) và nhấn **“Xác nhận Bàn giao”**:
   - Cảnh báo quá tải tuần của **Nguyễn Phương Lan** biến mất ngay lập tức; thẻ KPI *Cân bằng Tải Nguồn lực Tuần này* giảm từ `2 nhân sự` xuống `1 nhân sự`.
   - Mở phân hệ **Phân bổ công việc (`/workload`)** và **Báo cáo (`/reports`)** để xác nhận số giờ của Nguyễn Phương Lan đã cập nhật đồng bộ.
5. Nhấn **“Hoàn tác”** trong Action Center để khôi phục lại phân công, danh sách thành viên dự án và dấu thời gian `updatedAt` ban đầu.

---

## Phần B — Hành trình Đầy đủ Qua 5 Module Chính

1. **Dự án (`/projects`)**:
   - Tạo dự án mới từ 6 mẫu doanh nghiệp (**Template-First**).
   - Thêm nhanh công việc (**Quick Add**) với kiểm tra phụ thuộc Finish-to-Start tự động và mở rộng thông số (**Progressive Disclosure**).
   - Chuyển đổi mượt mà giữa 4 chế độ xem: **Danh sách**, **Bảng Kanban**, **Lịch** và **Smart Timeline (Gantt)**.
2. **Tổng quan (`/dashboard`)**:
   - Điều hành qua **Guided Action Center & Smart Impact Preview**, thẻ KPI nhấp lọc trực tiếp, chuyển đổi phạm vi *Danh mục / Dự án* và góc nhìn *Quản lý (PM) / Thành viên*.
3. **Báo cáo (`/reports`)**:
   - 4 mẫu báo cáo dữ liệu sống, xuất tệp **CSV (UTF-8 BOM)**, **Excel (`.xlsx` OpenXML thực sự)** và **In / Lưu PDF**.
4. **Phân bổ công việc (`/workload`)**:
   - Theo dõi công suất tuần (`02/11 – 08/11/2026`) và điều phối công việc trực tiếp.
5. **Lộ trình (`/roadmap`)**:
   - Trục thời gian đa dự án, theo dõi giai đoạn và cột mốc chiến lược toàn danh mục.
