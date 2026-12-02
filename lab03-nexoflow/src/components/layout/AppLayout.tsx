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
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 flex flex-col bg-slate-900 text-slate-200 border-r border-slate-800 transition-all duration-200 no-print ${
          sidebarCollapsed ? 'lg:w-18' : 'lg:w-64'
        } ${
          mobileMenuOpen
            ? 'translate-x-0 w-68'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="h-15 px-4 flex items-center justify-between border-b border-slate-800/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-sm shrink-0">
              N
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-white tracking-tight">
                    NexoFlow
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    Enterprise
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  Không gian Quản trị Dự án
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            title={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Create Project CTA */}
        <div className="p-3 border-b border-slate-800/80">
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              openCreateProjectModal();
            }}
            className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition-colors ${
              sidebarCollapsed ? 'px-0' : ''
            }`}
            title="Khởi tạo dự án mới từ mẫu"
          >
            <Plus className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Tạo Dự án Mới (Mẫu)</span>}
          </button>
        </div>

        {/* Primary 5 Modules Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          <div>
            {!sidebarCollapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                5 Phân hệ Chính
              </p>
            )}
            <nav className="space-y-1">
              {primaryNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-indigo-600/95 text-white font-semibold shadow-xs'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`
                    }
                    title={item.label}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!sidebarCollapsed && item.badge && (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono rounded-md bg-slate-800 text-slate-300">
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
              <p className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Cá nhân
              </p>
            )}
            <nav className="space-y-1">
              {supportingNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-indigo-600/95 text-white font-semibold'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`
                    }
                    title={item.label}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!sidebarCollapsed && item.badge && (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono rounded-md bg-indigo-500/20 text-indigo-300">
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
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Danh sách Dự án ({projects.length})
                </p>
              </div>
              <div className="space-y-1">
                {projects.map((proj) => {
                  const metrics = calculateProjectMetrics(proj, tasks);
                  const isSelected = proj.id === selectedProjectId;
                  return (
                    <button
                      key={proj.id}
                      onClick={() => {
                        setSelectedProjectId(proj.id);
                        setMobileMenuOpen(false);
                        if (!location.pathname.startsWith('/projects')) {
                          navigate('/projects');
                        }
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-slate-800 text-white font-semibold border border-slate-700'
                          : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: proj.color }}
                        />
                        <span className="truncate">{proj.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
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
        <div className="p-3 border-t border-slate-800 bg-slate-950/50 space-y-2">
          {!sidebarCollapsed ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <UserAvatar user={currentUser} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {rolePerspective === 'manager'
                      ? 'Góc nhìn: Quản lý Dự án'
                      : 'Góc nhìn: Thành viên'}
                  </p>
                </div>
              </div>
              {!confirmResetOpen ? (
                <button
                  onClick={() => setConfirmResetOpen(true)}
                  className="w-full py-1.5 px-2.5 rounded-lg border border-slate-700 hover:border-slate-600 text-slate-300 hover:text-white text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục Dữ liệu Mẫu</span>
                </button>
              ) : (
                <div className="p-2 rounded-lg bg-slate-800 border border-slate-700 space-y-1.5">
                  <p className="text-[11px] text-slate-200 font-medium text-center">
                    Đặt lại dữ liệu gốc?
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => void handleResetDemo()}
                      className="flex-1 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-500"
                    >
                      Đồng ý
                    </button>
                    <button
                      onClick={() => setConfirmResetOpen(false)}
                      className="flex-1 py-1 rounded bg-slate-700 text-slate-200 text-[11px]"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <button
              onClick={() => void handleResetDemo()}
              className="w-full p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex justify-center"
              title="Khôi phục Dữ liệu Mẫu"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-15 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800 truncate">
                  {getPageTitle()}
                </span>
                {activeProject && (
                  <>
                    <span className="hidden sm:inline text-slate-300">/</span>
                    <div className="hidden sm:flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: activeProject.color }}
                      />
                      <select
                        aria-label="Chọn dự án đang làm việc"
                        value={selectedProjectId}
                        onChange={(e) => setSelectedProjectId(e.target.value)}
                        className="text-xs font-semibold text-indigo-700 bg-indigo-50/70 border border-indigo-200/80 rounded-lg px-2 py-1 focus:outline-none focus:border-indigo-600 cursor-pointer max-w-[260px] truncate"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            [{p.code}] {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Header Controls: Global Search + Demo Role Switcher */}
          <div className="flex items-center gap-2.5">
            {/* Global Search */}
            <div className="relative hidden md:block w-64 lg:w-76">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={globalSearchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                placeholder="Tìm dự án, mã hoặc công việc..."
                className="w-full pl-9 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
              />
              {globalSearchQuery && (
                <button
                  onClick={() => setGlobalSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Search Dropdown */}
              {searchFocused && q.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-50 max-h-96 overflow-y-auto">
                  {matchedProjects.length === 0 && matchedTasks.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      Không tìm thấy dự án hoặc công việc khớp với “{globalSearchQuery}”.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {matchedProjects.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[10px] font-bold uppercase text-slate-400">
                            Dự án ({matchedProjects.length})
                          </p>
                          {matchedProjects.map((p) => (
                            <button
                              key={p.id}
                              onMouseDown={() => {
                                setSelectedProjectId(p.id);
                                setGlobalSearchQuery('');
                                navigate('/projects');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 text-xs flex items-center justify-between"
                            >
                              <span className="font-semibold text-slate-800 truncate">
                                [{p.code}] {p.name}
                              </span>
                              <span className="text-[10px] text-slate-400">{p.industry}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {matchedTasks.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[10px] font-bold uppercase text-slate-400">
                            Công việc ({matchedTasks.length})
                          </p>
                          {matchedTasks.map((t) => (
                            <button
                              key={t.id}
                              onMouseDown={() => {
                                setSelectedProjectId(t.projectId);
                                setSelectedTaskId(t.id);
                                setGlobalSearchQuery('');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 text-xs flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="font-mono text-[11px] text-indigo-600 mr-1">
                                  [{t.code}]
                                </span>
                                <span className="text-slate-800 font-medium truncate">
                                  {t.title}
                                </span>
                              </div>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${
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
              className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200"
              title="Chuyển đổi góc nhìn Demo (Không phải phân quyền bảo mật backend)"
            >
              <button
                onClick={() => setRolePerspective('manager')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  rolePerspective === 'manager'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Quản lý (PM)</span>
              </button>
              <button
                onClick={() => setRolePerspective('member')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  rolePerspective === 'member'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Thành viên</span>
              </button>
            </div>

            {/* Active Demo User Selector */}
            <select
              aria-label="Chọn nhân sự đang trải nghiệm"
              value={currentUserId}
              onChange={(e) => setCurrentUserId(e.target.value)}
              className="hidden xl:block text-xs font-medium bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-indigo-600"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  👤 {u.name}
                </option>
              ))}
            </select>
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 min-w-0 flex flex-col">
          {workspaceApiError && (
            <div
              role="alert"
              className="mx-3 sm:mx-5 mt-3 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3"
            >
              <span>
                <strong>Lỗi API Máy chủ:</strong> {workspaceApiError}
              </span>
              <button
                type="button"
                onClick={() => void initializeWorkspaceFromApi()}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 shrink-0"
              >
                Thử lại
              </button>
            </div>
          )}
          {isInitialHydrating ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Đang đồng bộ dữ liệu Dự án và Công việc từ máy chủ...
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
