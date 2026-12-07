import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  Map,
  Menu,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { calculateProjectMetrics, TASK_STATUS_CONFIG } from '../../utils/calculations';
import { UserAvatar } from '../common/UserAvatar';
import { ToastContainer } from '../common/ToastContainer';
import { CreateProjectModal } from '../forms/CreateProjectModal';
import { TaskDetailDrawer } from '../forms/TaskDetailDrawer';
import { ScheduleConflictModal } from '../timeline/ScheduleConflictModal';

export const AppLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    projects,
    tasks,
    users,
    selectedProjectId,
    setSelectedProjectId,
    rolePerspective,
    setRolePerspective,
    currentUserId,
    setCurrentUserId,
    setSelectedTaskId,
    openCreateProjectModal,
    initializeWorkspaceFromApi,
    projectsLoading,
    projectsLoaded,
    projectsApiError,
    tasksLoading,
    tasksLoaded,
    tasksApiError,
    resetDemoDataApi,
    addToast,
    sidebarCollapsed,
    setSidebarCollapsed,
    globalSearchQuery,
    setGlobalSearchQuery,
  } = useAppStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    void initializeWorkspaceFromApi();
  }, [initializeWorkspaceFromApi]);

  const workspaceApiError = projectsApiError || tasksApiError;
  const isInitialHydrating =
    (!projectsLoaded || !tasksLoaded) && (projectsLoading || tasksLoading);

  const handleResetDemo = async () => {
    try {
      await resetDemoDataApi();
      setConfirmResetOpen(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể khôi phục dữ liệu mẫu trên máy chủ';
      addToast({
        title: 'Khôi phục dữ liệu thất bại',
        description: message,
        type: 'error',
      });
    }
  };

  const currentUser = users.find((u) => u.id === currentUserId) || users[0];
  const activeProject =
    projects.find((p) => p.id === selectedProjectId) || projects[0];

  const primaryNavItems = [
    {
      to: '/projects',
      label: 'Dự án',
      icon: FolderKanban,
      badge: `${projects.length}`,
    },
    {
      to: '/dashboard',
      label: 'Tổng quan',
      icon: LayoutDashboard,
    },
    {
      to: '/reports',
      label: 'Báo cáo',
      icon: BarChart3,
    },
    {
      to: '/workload',
      label: 'Phân bổ công việc',
      icon: Users,
    },
    {
      to: '/roadmap',
      label: 'Lộ trình',
      icon: Map,
    },
  ];

  const supportingNavItems = [
    {
      to: '/my-tasks',
      label: 'Việc của tôi',
      icon: CheckSquare,
      badge: `${
        tasks.filter(
          (t) =>
            t.assigneeId === currentUserId &&
            t.status !== 'completed' &&
            t.status !== 'cancelled' &&
            !t.isMilestone
        ).length
      }`,
    },
  ];

  // Global search results
  const q = globalSearchQuery.trim().toLowerCase();
  const matchedProjects = q
    ? projects.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.industry.toLowerCase().includes(q)
      )
    : [];
  const matchedTasks = q
    ? tasks
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.code.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q)
        )
        .slice(0, 8)
    : [];

  const getPageTitle = () => {
    if (location.pathname.startsWith('/projects')) return 'Quản lý Dự án';
    if (location.pathname.startsWith('/dashboard')) return 'Tổng quan Điều hành';
    if (location.pathname.startsWith('/reports')) return 'Báo cáo & Xuất dữ liệu';
    if (location.pathname.startsWith('/workload')) return 'Phân bổ Công việc & Nguồn lực';
    if (location.pathname.startsWith('/roadmap')) return 'Lộ trình Danh mục Dự án (Roadmap)';
    if (location.pathname.startsWith('/my-tasks')) return 'Việc của tôi';
    return 'NexoFlow Workspace';
  };

  return (
    <div className="min-h-screen flex bg-ledger-canvas text-ledger-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-3 focus:py-1.5 focus:rounded-md focus:bg-brand-600 focus:text-white focus:text-sm focus:font-medium"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-ledger-rail/60 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Điều hướng chính"
        className={`fixed lg:static inset-y-0 left-0 z-50 flex flex-col bg-ledger-rail text-[#E4ECEF] border-r border-ledger-rail-border transition-[transform,width] duration-200 no-print ${
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'
        } ${
          mobileMenuOpen
            ? 'translate-x-0 w-72'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="h-13 px-4 flex items-center justify-between border-b border-ledger-rail-border shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-brand-600 flex items-center justify-center text-white font-semibold text-sm shrink-0">
              N
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <span
                  translate="no"
                  className="block font-semibold text-[15px] text-white tracking-[-0.01em] leading-tight"
                >
                  NexoFlow
                </span>
                <p className="text-[11px] text-[#9EB2BA] truncate leading-tight mt-0.5">
                  Quản trị Dự án & Nguồn lực
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            className="hidden lg:flex p-1.5 rounded-md text-[#A9BCC3] hover:text-white hover:bg-ledger-rail-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
            title={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Đóng menu"
            className="lg:hidden p-1.5 rounded-md text-[#A9BCC3] hover:text-white hover:bg-ledger-rail-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Create Project CTA */}
        <div className="p-3 border-b border-ledger-rail-border">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              openCreateProjectModal();
            }}
            aria-label="Khởi tạo dự án mới từ mẫu"
            className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 ${
              sidebarCollapsed ? 'px-0' : ''
            }`}
            title="Khởi tạo dự án mới từ mẫu"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span>Tạo Dự án Mới (Mẫu)</span>}
          </button>
        </div>

        {/* Primary 5 Modules Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-3.5 space-y-5">
          <div>
            {!sidebarCollapsed && (
              <p className="px-2.5 mb-1.5 text-xs font-medium text-[#9EB2BA]">
                5 Phân hệ Chính
              </p>
            )}
            <nav className="space-y-0.5" aria-label="Phân hệ chính">
              {primaryNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 ${
                        isActive
                          ? 'bg-brand-600 text-white font-semibold'
                          : 'text-[#D0DCE0] hover:bg-ledger-rail-hover hover:text-white'
                      }`
                    }
                    title={item.label}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!sidebarCollapsed && item.badge && (
                      <span className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded bg-white/10 text-[#E4ECEF]">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Supporting Module: My Tasks */}
          <div>
            {!sidebarCollapsed && (
              <p className="px-2.5 mb-1.5 text-xs font-medium text-[#9EB2BA]">
                Cá nhân
              </p>
            )}
            <nav className="space-y-0.5" aria-label="Công việc cá nhân">
              {supportingNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 ${
                        isActive
                          ? 'bg-brand-600 text-white font-semibold'
                          : 'text-[#D0DCE0] hover:bg-ledger-rail-hover hover:text-white'
                      }`
                    }
                    title={item.label}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!sidebarCollapsed && item.badge && (
                      <span className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded bg-brand-600/25 text-brand-200">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Workspace Project Quick Switcher */}
          {!sidebarCollapsed && (
            <div>
              <div className="px-2.5 mb-1.5 flex items-center justify-between">
                <p className="text-xs font-medium text-[#9EB2BA]">
                  Danh sách Dự án <span className="font-mono tabular-nums">({projects.length})</span>
                </p>
              </div>
              <div className="space-y-0.5">
                {projects.map((proj) => {
                  const metrics = calculateProjectMetrics(proj, tasks);
                  const isSelected = proj.id === selectedProjectId;
                  return (
                    <button
                      type="button"
                      key={proj.id}
                      onClick={() => {
                        setSelectedProjectId(proj.id);
                        setMobileMenuOpen(false);
                        if (!location.pathname.startsWith('/projects')) {
                          navigate('/projects');
                        }
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-[13px] flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 ${
                        isSelected
                          ? 'bg-ledger-rail-hover text-white font-semibold border border-[#354F59]'
                          : 'text-[#C2D1D7] hover:bg-ledger-rail-hover/70 hover:text-white border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: proj.color }}
                        />
                        <span className="truncate">{proj.name}</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#A9BCC3] shrink-0">
                        {metrics.completionRatio}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Demo Controls */}
        <div className="p-3 border-t border-ledger-rail-border bg-[#111C20] space-y-2.5">
          {!sidebarCollapsed ? (
            <>
              <div className="flex items-center justify-between gap-2.5">
                <UserAvatar user={currentUser} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-white truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-xs text-[#9EB2BA] truncate">
                    {rolePerspective === 'manager'
                      ? 'Góc nhìn: Quản lý Dự án'
                      : 'Góc nhìn: Thành viên'}
                  </p>
                </div>
              </div>
              {!confirmResetOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="w-full py-1.5 px-2.5 rounded-md border border-[#314851] hover:border-[#496672] hover:bg-ledger-rail-hover text-[#D0DCE0] hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Khôi phục Dữ liệu Mẫu</span>
                </button>
              ) : (
                <div className="p-2.5 rounded-lg bg-ledger-rail-hover border border-[#354F59] space-y-2">
                  <p className="text-xs text-white font-medium text-center">
                    Đặt lại dữ liệu gốc?
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleResetDemo()}
                      className="flex-1 py-1.5 rounded-md bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                    >
                      Đồng ý
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(false)}
                      className="flex-1 py-1.5 rounded-md bg-[#2A4049] hover:bg-[#354F59] text-[#E4ECEF] text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => void handleResetDemo()}
              aria-label="Khôi phục Dữ liệu Mẫu"
              className="w-full p-2 rounded-md text-[#A9BCC3] hover:text-white hover:bg-ledger-rail-hover flex justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
              title="Khôi phục Dữ liệu Mẫu"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-12 sm:h-13 bg-ledger-surface border-b border-ledger-hairline px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-ledger-muted hover:text-ledger-ink hover:bg-ledger-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 text-sm text-ledger-muted min-w-0 flex-1">
              <span
                className={`font-semibold text-ledger-ink truncate shrink-0 ${
                  activeProject ? 'sm:hidden xl:inline' : ''
                }`}
              >
                {getPageTitle()}
              </span>
              {activeProject && (
                <>
                  <span
                    className="hidden xl:inline text-ledger-hairline shrink-0"
                    aria-hidden="true"
                  >
                    /
                  </span>
                  <div className="hidden sm:flex items-center gap-1.5 min-w-0 flex-1 max-w-[300px]">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: activeProject.color }}
                    />
                    <select
                      aria-label="Chọn dự án đang làm việc"
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="w-full text-[13px] font-medium text-brand-800 bg-brand-50/80 border border-brand-200 rounded-md px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer truncate"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id} className="bg-white text-ledger-ink">
                          [{p.code}] {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Header Controls: Global Search + Demo Role Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search */}
            <div className="relative hidden md:block w-48 lg:w-64">
              <Search
                className="w-3.5 h-3.5 text-ledger-muted absolute left-2.5 top-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Tìm dự án, mã hoặc công việc"
                autoComplete="off"
                value={globalSearchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                placeholder="Tìm dự án, công việc…"
                className="w-full pl-8 pr-7 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-ledger-canvas text-ledger-ink placeholder:text-ledger-muted focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:border-brand-600 transition-colors"
              />
              {globalSearchQuery && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => setGlobalSearchQuery('')}
                  className="absolute right-2 top-2 p-0.5 rounded text-ledger-muted hover:text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}

              {/* Search Dropdown */}
              {searchFocused && q.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-ledger-surface rounded-lg border border-ledger-hairline shadow-[0_8px_24px_rgba(20,28,31,0.10)] overflow-hidden z-50 max-h-96 overflow-y-auto overscroll-contain">
                  {matchedProjects.length === 0 && matchedTasks.length === 0 ? (
                    <div className="p-4 text-center text-[13px] text-ledger-muted">
                      Không tìm thấy dự án hoặc công việc khớp với “{globalSearchQuery}”.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#ECE9E2]">
                      {matchedProjects.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-xs font-medium text-ledger-muted">
                            Dự án ({matchedProjects.length})
                          </p>
                          {matchedProjects.map((p) => (
                            <button
                              type="button"
                              key={p.id}
                              onMouseDown={() => {
                                setSelectedProjectId(p.id);
                                setGlobalSearchQuery('');
                                navigate('/projects');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-brand-50 text-[13px] flex items-center justify-between gap-2 transition-colors"
                            >
                              <span className="font-medium text-ledger-ink truncate">
                                <span className="font-mono text-xs text-brand-700 mr-1">[{p.code}]</span>
                                {p.name}
                              </span>
                              <span className="text-xs text-ledger-muted shrink-0">{p.industry}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {matchedTasks.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-xs font-medium text-ledger-muted">
                            Công việc ({matchedTasks.length})
                          </p>
                          {matchedTasks.map((t) => (
                            <button
                              type="button"
                              key={t.id}
                              onMouseDown={() => {
                                setSelectedProjectId(t.projectId);
                                setSelectedTaskId(t.id);
                                setGlobalSearchQuery('');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-brand-50 text-[13px] flex items-center justify-between gap-2 transition-colors"
                            >
                              <div className="min-w-0 flex-1 truncate">
                                <span className="font-mono text-xs text-brand-700 mr-1.5">
                                  {t.code}
                                </span>
                                <span className="text-ledger-ink font-medium">
                                  {t.title}
                                </span>
                              </div>
                              <span
                                className={`text-[11px] px-1.5 py-0.5 rounded border shrink-0 ${
                                  TASK_STATUS_CONFIG[t.status].badgeClass
                                }`}
                              >
                                {TASK_STATUS_CONFIG[t.status].label}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Demo Role Switcher */}
            <div
              className="inline-flex items-center bg-ledger-subtle p-0.5 rounded-lg border border-ledger-hairline"
              title="Chuyển đổi góc nhìn Demo (Không phải phân quyền bảo mật backend)"
            >
              <button
                type="button"
                aria-pressed={rolePerspective === 'manager'}
                onClick={() => setRolePerspective('manager')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                  rolePerspective === 'manager'
                    ? 'bg-ledger-surface text-brand-700 border border-ledger-hairline/80'
                    : 'text-ledger-muted hover:text-ledger-ink border border-transparent'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Quản lý (PM)</span>
              </button>
              <button
                type="button"
                aria-pressed={rolePerspective === 'member'}
                onClick={() => setRolePerspective('member')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                  rolePerspective === 'member'
                    ? 'bg-ledger-surface text-brand-700 border border-ledger-hairline/80'
                    : 'text-ledger-muted hover:text-ledger-ink border border-transparent'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Thành viên</span>
              </button>
            </div>

            {/* Active Demo User Selector */}
            <select
              aria-label="Chọn nhân sự đang trải nghiệm"
              value={currentUserId}
              onChange={(e) => setCurrentUserId(e.target.value)}
              className="hidden xl:block text-[13px] font-medium bg-ledger-surface border border-ledger-hairline rounded-md px-2.5 py-1.5 text-ledger-ink whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </header>

        {/* Page Outlet */}
        <main id="main-content" className="flex-1 min-w-0 flex flex-col">
          {workspaceApiError && (
            <div
              role="alert"
              className="mx-3 sm:mx-6 mt-4 px-4 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3"
            >
              <span>
                <strong>Lỗi API Máy chủ:</strong> {workspaceApiError}
              </span>
              <button
                type="button"
                onClick={() => void initializeWorkspaceFromApi()}
                className="px-3 py-1 rounded-md bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                Thử lại
              </button>
            </div>
          )}
          {isInitialHydrating ? (
            <div className="p-8 text-center text-sm text-ledger-muted">
              Đang đồng bộ dữ liệu Dự án và Công việc từ máy chủ…
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      {/* Global Overlays */}
      <CreateProjectModal />
      <TaskDetailDrawer />
      <ScheduleConflictModal />
      <ToastContainer />
    </div>
  );
};
