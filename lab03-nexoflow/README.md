# NexoFlow — Nền tảng Quản trị Dự án & Nguồn lực Hiện đại

> **Triết lý Sản phẩm:** *Simple by Default, Powerful When Needed* (Đơn giản mặc định, Mạnh mẽ khi cần).

NexoFlow là nguyên mẫu Frontend chức năng độ trung thực cao (High-Fidelity Functional Frontend Prototype) cho nền tảng quản trị dự án doanh nghiệp đa ngành. Sản phẩm được thiết kế để người mới bắt đầu có thể khởi tạo dự án từ mẫu và quản lý công việc ngay lập tức, đồng thời cung cấp đầy đủ các công cụ chuyên sâu cho Quản lý Dự án (Smart Timeline tương tác trực tiếp, Phụ thuộc công việc thông minh, Cân bằng tải nguồn lực và Báo cáo thời gian thực).

---

## 1. Năm Phân hệ Cốt lõi (5 Primary Modules)

1. **Dự án (`Projects` - `/projects`)**
   - **Khởi tạo dự án từ mẫu (Template-First)**: 6 mẫu chuẩn doanh nghiệp (*Dự án Trống, Phát triển Phần mềm, Chiến dịch Marketing, Tổ chức Sự kiện, Tuyển dụng Nhân sự, Dự án Kinh doanh Tổng hợp*) tự động sinh các giai đoạn, công việc mẫu, công việc con (subtasks), cột mốc (milestones) và quan hệ phụ thuộc.
   - **Thêm nhanh công việc (Quick Add + Progressive Disclosure)**: Mặc định chỉ yêu cầu *Tên công việc, Người phụ trách, Hạn hoàn thành*; mở rộng *Chi tiết* để cấu hình *Ngày bắt đầu, Giai đoạn, Độ ưu tiên, Nỗ lực ước tính (giờ), Cột mốc, Phụ thuộc*.
   - **4 Chế độ Hiển thị Đồng bộ**:
     - **Danh sách (`List View`)**: Phân cấp Giai đoạn → Công việc cha → Công việc con, chỉnh sửa trực tiếp trạng thái & người phụ trách ngay trên dòng.
     - **Bảng Kanban (`Board View`)**: Kéo thả thẻ công việc qua các cột trạng thái hoặc đổi nhanh bằng menu trên thẻ.
     - **Lịch (`Calendar View`)**: Hiển thị công việc & cột mốc theo tháng, hỗ trợ thêm nhanh công việc trực tiếp trên ô ngày.
     - **Smart Timeline (`Structured Interactive Gantt`)**: Biểu đồ Gantt tương tác có cấu trúc.
2. **Smart Timeline — Điểm Khác biệt Cốt lõi (`/projects` → Tab `Smart Timeline`)**
   - **Giao diện Chia đôi (Split View)**: Danh sách phân cấp bên trái (có thể thu gọn/mở rộng) và trục thời gian Gantt bên phải đồng bộ cuộn dọc.
   - **Điều hướng & Cử chỉ Chuột**: Chuyển đổi tỷ lệ *Ngày / Tuần / Tháng*, nút *Hôm nay*, *Vừa khung dự án*. Bên trong vùng Gantt: `Lăn chuột` cuộn dọc, `Shift + Lăn chuột` cuộn ngang, `Ctrl + Lăn chuột` thu phóng giữ nguyên ngày dưới con trỏ.
   - **Thao tác Trực tiếp (Direct Manipulation)**: Kéo thanh công việc để dời lịch, kéo 2 đầu thanh để thay đổi thời lượng (kèm nhãn xem trước ngày đề xuất), hoặc dùng thanh công cụ ngữ cảnh phía dưới.
   - **Phụ thuộc & Xem trước Lịch Thông minh (Smart Scheduling Preview)**: Tạo phụ thuộc Finish-to-Start qua điều khiển *“Làm sau công việc…”*, tự động chặn phụ thuộc vòng tròn (Circular Dependency) và phụ thuộc liên dự án. Mọi đường cập nhật lịch (Quick Add, Biểu mẫu Chi tiết, Kéo/Resize Gantt, Direct Update) đều đi qua tầng kiểm tra ràng buộc Finish-to-Start (`evaluatePredecessorConstraints` & `computeScheduleConflictPreview`): chặn lưu ngày bắt đầu sớm hơn ngày hoàn thành của công việc tiền nhiệm, hiển thị hộp thoại **Xem trước Tác động Lịch trình** để xác nhận hoặc hủy nguyên tử, hỗ trợ **Hoàn tác (Undo) / Làm lại (Redo)** nhiều bước.
3. **Tổng quan (`Dashboard` - `/dashboard`) & Trung tâm Hành động Có hướng dẫn (`Action Center`)**
   - **Guided Action Center & Smart Impact Preview** (*From Project Tracking to Guided Project Management*): Tự động phát hiện 5 nhóm vấn đề tất định (*Công việc quá hạn, Công việc bị chặn, Xung đột phụ thuộc FS, Quá tải nguồn lực tuần, Cột mốc có nguy cơ trễ*). Cho phép mở bảng **Smart Impact Preview** ngay trong ngữ cảnh để khám phá **Phương án A (Điều chỉnh Lịch trình – Reschedule)** hoặc **Phương án B (Điều phối Người phụ trách – Reassign)** với cơ chế Xem trước không ghi đè dữ liệu, Xác nhận nguyên tử hoặc Hủy an toàn, kèm **Hoàn tác (Undo) / Làm lại (Redo)** toàn cục (Xem chi tiết tại `ACTION_CENTER_DESIGN.md` và `DEMO_WALKTHROUGH.md`).
   - Chuyển đổi linh hoạt giữa **Tổng quan Danh mục (Portfolio)** và **Tổng quan Dự án (Project)**.
   - **Thích ứng theo Vai trò (Role-Adaptive)**: Chuyển đổi góc nhìn Demo giữa *Quản lý Dự án (PM)* và *Thành viên Nhóm (Team Member)*.
   - Các thẻ KPI (*Công việc quá hạn, Việc bị chặn, Tiến độ hoàn thành*) có thể nhấp trực tiếp để lọc danh sách hành động.
4. **Báo cáo (`Reports` - `/reports`)**
   - 4 mẫu báo cáo tính toán trực tiếp từ dữ liệu thực: *Báo cáo Trạng thái Dự án, Báo cáo Danh mục Dự án, Báo cáo Chi tiết Công việc, Báo cáo Phân bổ Nguồn lực*.
   - Bộ lọc theo dự án, trạng thái, nhân sự, khoảng thời gian; hiển thị dấu thời gian kết xuất; hỗ trợ xuất **CSV (UTF-8 BOM)**, **Excel thực sự (`.xlsx` OpenXML Workbook qua SheetJS)** và **In / Lưu PDF (Hộp thoại In trình duyệt `window.print()`)**.
5. **Phân bổ Công việc (`Workload` - `/workload`)**
   - Phân bổ số giờ ước tính của các công việc chưa hoàn thành qua các ngày làm việc (Thứ 2 – Thứ 6).
   - Hiển thị trực quan định mức tuần (Capacity) so với tải kế hoạch (Planned Work), phát hiện nhân sự quá tải (VD: Nguyễn Phương Lan 46h/40h) và cho phép **chuyển giao công việc trực tiếp** để cân bằng tải tức thì.
6. **Lộ trình (`Roadmap` - `/roadmap`)**
   - Trục thời gian cấp danh mục hiển thị đồng thời các dự án, giai đoạn và cột mốc chiến lược, hỗ trợ thu phóng và đi sâu vào từng dự án.

---

## 2. Công nghệ Sử dụng (Tech Stack)

- **Frontend (`src/`):** React 18 + TypeScript + Vite (`http://localhost:5176`, `strictPort: true`), Tailwind CSS, Lucide Icons, React Router v6, Zustand (cache & UI state), Recharts, `@dnd-kit`, `date-fns`, SheetJS (`xlsx`).
- **Backend (`server/` npm workspace):** Node.js + Express + TypeScript (`strict: true`) on `http://localhost:3002`, Zod request validation.
- **Database / ORM:** Prisma + SQLite (`server/prisma/dev.db` for local dev; PostgreSQL migration planned for Lab 09).
- **Kiến trúc Lưu trữ Lai tạm thời (Lab 03 Hybrid Persistence):**
  - `Project` và `Task` (bao gồm công việc con đa cấp `parentId`, `predecessorIds`, `comments`, `tags`) được lưu trữ chính thức trên **SQLite** thông qua `/api/projects` và `/api/tasks`.
  - `User`, `undoStack`, `redoStack` và tùy chọn giao diện tạm giữ trong `localStorage` (`nexoflow-pm-demo-v1`).
- **Giới hạn Bảo mật:** Xác thực người dùng và phân quyền sở hữu dự án (`US-06`) được hoãn sang Lab sau; bản Lab 03 hiện tại chưa sẵn sàng cho môi trường production.

---

## 3. Cài đặt, Chạy Ứng dụng và Kiểm thử

```bash
# 1. Cài đặt phụ thuộc (root + workspace server)
npm install

# 2. Tạo tệp môi trường cho backend (hoặc sao chép từ .env.example)
cp .env.example server/.env

# 3. Khởi tạo/cập nhật cơ sở dữ liệu SQLite qua Prisma migration
npm run db:migrate

# 4. Nạp 5 dự án mẫu và 61 công việc mẫu ban đầu vào SQLite (tường minh, theo dõi qua AppMeta; không tự động re-seed khi xóa hết dữ liệu)
npm run db:seed

# 5. Chạy máy chủ Backend (http://localhost:3002) và Frontend (http://localhost:5176) ở 2 terminal
npm run dev:server
npm run dev:client

# 6. Chạy bộ kiểm thử tự động Vitest (34 tests: 24 hồi quy + 3 unit + 7 tích hợp backend trên SQLite tạm độc lập)
npm test

# 7. Kiểm tra kiểu TypeScript & đóng gói Production (cả server và client)
npm run typecheck
npm run build
```

> **CI (GitHub Actions):** Quy trình `../.github/workflows/nexoflow-ci.yml` tự động chạy `npm ci`, `npm run db:generate`, `npm test`, `npm run typecheck`, và `npm run build` trên Node 22 khi đẩy mã hoặc mở Pull Request.

### API Dự án & Công việc (`US-01` & `US-02` – `http://localhost:3002`)
- `GET /api/health` — Kiểm tra trạng thái máy chủ
- `GET /api/projects`, `GET /api/projects/:id`, `POST /api/projects` (hỗ trợ tạo nguyên tử kèm `tasks` từ mẫu), `PUT /api/projects/:id`, `DELETE /api/projects/:id`
- `GET /api/projects/:projectId/tasks` — Lấy danh sách công việc theo dự án
- `GET /api/tasks` (hỗ trợ `?projectId=...`), `GET /api/tasks/:id`, `POST /api/tasks`, `PUT /api/tasks/:id`, `DELETE /api/tasks/:id` (xóa đệ quy công việc con & dọn `predecessorIds`)
- `PUT /api/tasks/batch` — Cập nhật nguyên tử nhiều `Task` và `Project` (Smart Scheduling, Action Center, Undo/Redo)
- `POST /api/tasks/:id/comments` — Thêm bình luận cho công việc
- `POST /api/projects/reset-demo` — Đặt lại nguyên tử 5 dự án mẫu và 61 công việc mẫu trong SQLite

Mọi lỗi API trả về định dạng JSON thống nhất `{ "error": "message" }` kèm mã HTTP phù hợp (`400`, `404`, `409`, `500`).

---

## 4. Kiến trúc Thư mục

```text
src/
  components/
    common/        # UserAvatar, ToastContainer
    forms/         # CreateProjectModal (Template-First), TaskDetailDrawer
    layout/        # AppLayout (Sidebar, Header, Global Search, Role Switcher)
    timeline/      # ScheduleConflictModal (Smart Scheduling Preview)
  data/
    demoData.ts    # 6 Project Templates, 8 Team Members, 5 Projects, 55 Tasks
  features/
    projects/      # ProjectsPage, QuickAddTaskBar, ListView, BoardView, CalendarView, SmartTimelineView
    dashboard/     # DashboardPage (Portfolio, Project & Role-Adaptive views)
    reports/       # ReportsPage (4 live reports + CSV/Excel/Print PDF export)
    workload/      # WorkloadPage (Weekly capacity vs planned effort + direct reassignment)
    roadmap/       # RoadmapPage (Portfolio timeline & milestone drilldown)
    my-tasks/      # MyTasksPage (Personal task workspace)
  models/
    types.ts       # Domain interfaces (Project, Task, User, ProjectTemplate, ScheduleConflictPreview...)
  store/
    useAppStore.ts # Centralized Zustand store with LocalStorage persistence & Undo/Redo stack
  utils/
    calculations.ts# Centralized business calculations, cycle detection, FS propagation & workload math
```

---

## 5. Quy tắc Tính toán Nghiệp vụ & Dữ liệu Mẫu

- **Ngày tham chiếu mặc định (`DEMO_TODAY`)**: `2026-11-07` (07/11/2026).
- **Tránh tính trùng công việc cha – con**: Chỉ các công việc lá (không có công việc con) và không phải cột mốc mới được đưa vào mẫu số đếm công việc và tổng giờ ước tính.
- **Loại trừ công việc đã hủy**: Công việc có trạng thái `Đã hủy (cancelled)` được loại khỏi mẫu số tỷ lệ hoàn thành.
- **Định nghĩa Quá hạn (Overdue)**: Công việc chưa hoàn thành, chưa hủy có `dueDate < 2026-11-07`.
- **Khôi phục Dữ liệu Mẫu**: Nhấn nút **"Khôi phục Dữ liệu Mẫu"** ở góc dưới thanh điều hướng bên trái bất kỳ lúc nào để đặt lại toàn bộ trạng thái về dữ liệu mẫu ban đầu.
