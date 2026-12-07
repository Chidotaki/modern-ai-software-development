export interface ProjectPhaseDto {
  id: string;
  projectId: string;
  name: string;
  order: number;
  color: string;
}

export interface ProjectDto {
  id: string;
  code: string;
  name: string;
  description: string;
  industry: string;
  templateId: string;
  status: 'planning' | 'active' | 'on_hold' | 'completed';
  health: 'on_track' | 'at_risk' | 'off_track';
  startDate: string;
  endDate: string;
  managerId: string;
  memberIds: string[];
  color: string;
  phases: ProjectPhaseDto[];
  createdAt: string;
}

export const DEMO_PROJECTS: ProjectDto[] = [
  {
    id: 'proj-web',
    code: 'WEB-01',
    name: 'Nền tảng Thương mại Điện tử OmniShop 3.0',
    description:
      'Nâng cấp toàn diện hệ thống Web/App thương mại điện tử với trải nghiệm mua sắm cá nhân hóa, giỏ hàng một chạm và tích hợp đa cổng thanh toán.',
    industry: 'Công nghệ & Thương mại điện tử',
    templateId: 'tpl-software',
    status: 'active',
    health: 'at_risk',
    startDate: '2026-10-12',
    endDate: '2026-12-04',
    managerId: 'u-huong',
    memberIds: ['u-huong', 'u-minh', 'u-tuan', 'u-vy'],
    color: '#4f46e5',
    createdAt: '2026-10-10',
    phases: [
      { id: 'ph-web-1', projectId: 'proj-web', name: '1. Kiến trúc & Thiết kế UI/UX', order: 1, color: '#6366f1' },
      { id: 'ph-web-2', projectId: 'proj-web', name: '2. Phát triển Core & Thanh toán', order: 2, color: '#2563eb' },
      { id: 'ph-web-3', projectId: 'proj-web', name: '3. Kiểm thử QA & Go-Live', order: 3, color: '#10b981' },
    ],
  },
  {
    id: 'proj-mkt',
    code: 'MKT-02',
    name: 'Chiến dịch Marketing Mùa Lễ Hội Cuối Năm 2026',
    description:
      'Chiến dịch truyền thông tích hợp đa kênh (Social, Paid Media, KOLs, Landing Page) nhằm bứt phá doanh số quý 4/2026.',
    industry: 'Tiếp thị & Truyền thông',
    templateId: 'tpl-marketing',
    status: 'active',
    health: 'on_track',
    startDate: '2026-10-19',
    endDate: '2026-11-30',
    managerId: 'u-lan',
    memberIds: ['u-lan', 'u-binh', 'u-vy', 'u-huong'],
    color: '#e11d48',
    createdAt: '2026-10-15',
    phases: [
      { id: 'ph-mkt-1', projectId: 'proj-mkt', name: '1. Chiến lược & Ý tưởng Chủ đạo', order: 1, color: '#e11d48' },
      { id: 'ph-mkt-2', projectId: 'proj-mkt', name: '2. Sản xuất Nội dung & Creative', order: 2, color: '#f59e0b' },
      { id: 'ph-mkt-3', projectId: 'proj-mkt', name: '3. Kích hoạt Media & Tối ưu Chuyển đổi', order: 3, color: '#10b981' },
    ],
  },
  {
    id: 'proj-launch',
    code: 'PRD-03',
    name: 'Ra mắt Dòng Sản phẩm SmartHome AI Hub',
    description:
      'Phối hợp liên phòng ban (R&D, Sản phẩm, Marketing, Chuỗi cung ứng) đưa thiết bị điều khiển nhà thông minh thế hệ mới ra thị trường.',
    industry: 'Điện tử Tiêu dùng & IoT',
    templateId: 'tpl-general',
    status: 'active',
    health: 'off_track',
    startDate: '2026-10-05',
    endDate: '2026-12-15',
    managerId: 'u-huong',
    memberIds: ['u-huong', 'u-tuan', 'u-lan', 'u-vy', 'u-linh'],
    color: '#7c3aed',
    createdAt: '2026-10-01',
    phases: [
      { id: 'ph-lch-1', projectId: 'proj-launch', name: '1. Hoàn thiện Sản phẩm & Chứng nhận', order: 1, color: '#7c3aed' },
      { id: 'ph-lch-2', projectId: 'proj-launch', name: '2. Chuẩn bị Thương mại & Kênh phân phối', order: 2, color: '#2563eb' },
      { id: 'ph-lch-3', projectId: 'proj-launch', name: '3. Mở bán Chính thức (Grand Launch)', order: 3, color: '#10b981' },
    ],
  },
  {
    id: 'proj-hr',
    code: 'HR-04',
    name: 'Chương trình Tuyển dụng Kỹ sư Công nghệ Q4/2026',
    description:
      'Tuyển dụng 15 kỹ sư phần mềm, dữ liệu và AI phục vụ kế hoạch mở rộng trung tâm R&D năm 2027.',
    industry: 'Nhân sự & Phát triển Tổ chức',
    templateId: 'tpl-recruitment',
    status: 'active',
    health: 'on_track',
    startDate: '2026-10-15',
    endDate: '2026-11-27',
    managerId: 'u-khoa',
    memberIds: ['u-khoa', 'u-minh', 'u-tuan', 'u-huong'],
    color: '#d97706',
    createdAt: '2026-10-12',
    phases: [
      { id: 'ph-hr-1', projectId: 'proj-hr', name: '1. Định biên & Thương hiệu Tuyển dụng', order: 1, color: '#d97706' },
      { id: 'ph-hr-2', projectId: 'proj-hr', name: '2. Thu hút Hồ sơ & Phỏng vấn Kỹ thuật', order: 2, color: '#2563eb' },
      { id: 'ph-hr-3', projectId: 'proj-hr', name: '3. Offer & Hội nhập Nhân sự mới', order: 3, color: '#10b981' },
    ],
  },
  {
    id: 'proj-event',
    code: 'EVT-05',
    name: 'Hội nghị Khách hàng & Triển lãm TechSummit 2026',
    description:
      'Sự kiện thường niên quy mô 600 khách mời doanh nghiệp, đối tác chiến lược và khu vực trải nghiệm giải pháp công nghệ.',
    industry: 'Sự kiện Doanh nghiệp & B2B',
    templateId: 'tpl-event',
    status: 'planning',
    health: 'on_track',
    startDate: '2026-10-26',
    endDate: '2026-12-14',
    managerId: 'u-linh',
    memberIds: ['u-linh', 'u-binh', 'u-vy', 'u-lan'],
    color: '#0d9488',
    createdAt: '2026-10-22',
    phases: [
      { id: 'ph-evt-1', projectId: 'proj-evt', name: '1. Kịch bản, Địa điểm & Đối tác', order: 1, color: '#0d9488' },
      { id: 'ph-evt-2', projectId: 'proj-evt', name: '2. Truyền thông & Đăng ký Khách mời', order: 2, color: '#6366f1' },
      { id: 'ph-evt-3', projectId: 'proj-evt', name: '3. Dàn dựng, Tổng duyệt & Sự kiện', order: 3, color: '#f59e0b' },
    ],
  },
];
