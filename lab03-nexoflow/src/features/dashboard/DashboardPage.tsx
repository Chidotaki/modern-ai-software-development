import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Flag,
  FolderKanban,
  Layers,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TaskStatus } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  calculateProjectMetrics,
  calculateTeamWeeklyWorkload,
  DEMO_TODAY,
  formatDateVN,
  getCalculableWorkTasks,
  isTaskOverdue,
  isTaskDueSoon,
  PROJECT_HEALTH_CONFIG,
  PROJECT_STATUS_CONFIG,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';
import { ActionCenterPanel } from './ActionCenterPanel';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    projects,
    tasks,
    users,
    selectedProjectId,
    setSelectedProjectId,
    rolePerspective,
    setRolePerspective,
    currentUserId,
    setSelectedTaskId,
    updateTaskApi,
    addToast,
  } = useAppStore();

  const [dashboardScope, setDashboardScope] = useState<'project' | 'portfolio'>(
    'portfolio'
  );
  const [kpiDrilldownFilter, setKpiDrilldownFilter] = useState<
    'none' | 'active' | 'overdue' | 'blocked' | 'completed' | 'upcoming'
  >('none');

  const isManager = rolePerspective === 'manager';
  useEffect(() => {
    setKpiDrilldownFilter('none');
  }, [rolePerspective, currentUserId]);

  const activeProject =
    projects.find((p) => p.id === selectedProjectId) || projects[0];
  const currentUser = users.find((u) => u.id === currentUserId) || users[0];

  // Portfolio-wide calculations
  const allCalculableTasks = getCalculableWorkTasks(tasks).filter(
    (t) => t.status !== 'cancelled'
  );
  const portfolioOverdueTasks = allCalculableTasks.filter((t) =>
    isTaskOverdue(t, DEMO_TODAY)
  );
  const portfolioBlockedTasks = allCalculableTasks.filter(
    (t) => t.status === 'blocked'
  );
  const portfolioCompletedTasks = allCalculableTasks.filter(
    (t) => t.status === 'completed'
  );
  const portfolioMilestones = tasks
    .filter((t) => t.isMilestone && t.status !== 'cancelled')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const projectSummaries = projects.map((p) => ({
    project: p,
    metrics: calculateProjectMetrics(p, tasks),
  }));

  const projectsRequiringAttention = projectSummaries.filter(
    (ps) =>
      ps.metrics.computedHealth === 'at_risk' ||
      ps.metrics.computedHealth === 'off_track'
  );

  // Weekly Workload Snapshot
  const { memberWorkloads } = calculateTeamWeeklyWorkload(
    users,
    projects,
    tasks,
    DEMO_TODAY
  );
  const overloadedMembers = memberWorkloads.filter((m) => m.isOverloaded);

  // Active Project calculations
  const activeProjectMetrics = calculateProjectMetrics(activeProject, tasks);
  const activeProjectWorkTasks = getCalculableWorkTasks(
    tasks.filter((t) => t.projectId === activeProject.id)
  ).filter((t) => t.status !== 'cancelled');

  const projectOverdueList = activeProjectWorkTasks.filter((t) =>
    isTaskOverdue(t, DEMO_TODAY)
  );
  const projectBlockedList = activeProjectWorkTasks.filter(
    (t) => t.status === 'blocked'
  );
  const projectUpcomingList = activeProjectWorkTasks
    .filter(
      (t) =>
        t.status !== 'completed' &&
        t.dueDate >= DEMO_TODAY &&
        t.dueDate <= '2026-11-16'
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const statusDistributionData = (
    ['todo', 'in_progress', 'review', 'blocked', 'completed'] as TaskStatus[]
  ).map((st) => {
    const sourceTasks =
      dashboardScope === 'project' ? activeProjectWorkTasks : allCalculableTasks;
    return {
      status: st,
      name: TASK_STATUS_CONFIG[st].label,
      count: sourceTasks.filter((t) => t.status === st).length,
      color: TASK_STATUS_CONFIG[st].barColor,
    };
  });

  const assigneeSummaryData = users.map((u) => {
    const sourceTasks =
      dashboardScope === 'project' ? activeProjectWorkTasks : allCalculableTasks;
    const assigned = sourceTasks.filter((t) => t.assigneeId === u.id);
    const activeHrs = assigned
      .filter((t) => t.status !== 'completed')
      .reduce((s, t) => s + (t.estimatedHours || 0), 0);
    const doneCount = assigned.filter((t) => t.status === 'completed').length;
    return {
      user: u,
      name: u.name.split(' ').slice(-2).join(' '),
      totalCount: assigned.length,
      doneCount,
      activeHrs,
    };
  });

  // Member Role Perspective Tasks
  const memberTasks = allCalculableTasks.filter(
    (t) => t.assigneeId === currentUserId
  );
  const memberActiveTasks = memberTasks.filter((t) => t.status !== 'completed');
  const memberOverdueTasks = memberActiveTasks.filter((t) =>
    isTaskOverdue(t, DEMO_TODAY)
  );
  const memberBlockedTasks = memberActiveTasks.filter(
    (t) => t.status === 'blocked'
  );
  const memberUpcomingTasks = memberActiveTasks.filter((t) => isTaskDueSoon(t));
  const memberKpis = [
    { filter: 'active' as const, label: 'Công việc của tôi', tasks: memberActiveTasks, icon: CheckCircle2, hint: 'Công việc đang mở được giao cho bạn' },
    { filter: 'overdue' as const, label: 'Quá hạn của tôi', tasks: memberOverdueTasks, icon: AlertCircle, hint: 'Đã qua ngày hạn và chưa hoàn thành' },
    { filter: 'blocked' as const, label: 'Bị chặn của tôi', tasks: memberBlockedTasks, icon: AlertTriangle, hint: 'Cần báo vướng mắc hoặc cập nhật tiến độ' },
    { filter: 'upcoming' as const, label: 'Sắp đến hạn', tasks: memberUpcomingTasks, icon: Clock, hint: 'Từ hôm nay đến 7 ngày tới, chưa quá hạn' },
  ];

  // Drilldown tasks when clicking a KPI card
  const getDrilldownTasks = () => {
    if (!isManager) {
      return memberKpis.find((kpi) => kpi.filter === kpiDrilldownFilter)?.tasks ?? [];
    }
    const base =
      dashboardScope === 'project' ? activeProjectWorkTasks : allCalculableTasks;
    if (kpiDrilldownFilter === 'overdue') {
      return base.filter((t) => isTaskOverdue(t, DEMO_TODAY));
    }
    if (kpiDrilldownFilter === 'blocked') {
      return base.filter((t) => t.status === 'blocked');
    }
    if (kpiDrilldownFilter === 'completed') {
      return base.filter((t) => t.status === 'completed');
    }
    if (kpiDrilldownFilter === 'upcoming') {
      return base.filter(
        (t) => t.status !== 'completed' && t.dueDate >= DEMO_TODAY
      );
    }
    return [];
  };

  const drilldownTasks = getDrilldownTasks();

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
      {/* Top Header & Scope / Role Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {rolePerspective === 'manager'
                ? 'Góc nhìn: Quản lý Dự án (PM)'
                : `Góc nhìn: Thành viên (${currentUser.name})`}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-slate-100 text-slate-600 border border-slate-200">
              Dữ liệu mô phỏng • Ngày tham chiếu: {formatDateVN(DEMO_TODAY)}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
            {rolePerspective === 'member'
              ? `Bảng Điều khiển Công việc của ${currentUser.name}`
              : dashboardScope === 'portfolio'
              ? 'Tổng quan Danh mục Dự án (Portfolio Dashboard)'
              : `Tổng quan Dự án: ${activeProject.name}`}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Mọi chỉ số được tính toán trực tiếp từ trạng thái công việc thực tế. Nhấp vào các thẻ KPI để lọc danh sách hành động.
          </p>
        </div>

        {isManager && <div className="flex flex-wrap items-center gap-2.5">
          {/* Scope Switcher: Portfolio vs Project */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setDashboardScope('portfolio');
                setKpiDrilldownFilter('none');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                dashboardScope === 'portfolio'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Toàn bộ Danh mục ({projects.length} dự án)
            </button>
            <button
              type="button"
              onClick={() => {
                setDashboardScope('project');
                setKpiDrilldownFilter('none');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                dashboardScope === 'project'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo Dự án ({activeProject.code})
            </button>
          </div>

          {dashboardScope === 'project' && (
            <select
              aria-label="Chọn dự án xem tổng quan"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.code}] {p.name}
                </option>
              ))}
            </select>
          )}
        </div>}
      </div>

      {/* ROLE-ADAPTIVE CONTEXT BAR FOR TEAM MEMBER */}
      {rolePerspective === 'member' && (
        <div className="bg-indigo-950 rounded-2xl px-4 py-3 text-white shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <UserAvatar user={currentUser} size="md" />
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-white">
                Không gian Cá nhân của {currentUser.name} ({currentUser.role})
              </h2>
              <p className="text-[11px] text-indigo-200">
                Đang phụ trách <strong>{memberActiveTasks.length} công việc mở</strong> ({memberOverdueTasks.length} quá hạn, {memberBlockedTasks.length} bị chặn). Các thao tác điều phối lịch dự án được ẩn ở góc nhìn Thành viên.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/my-tasks')}
              className="px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-indigo-50 cursor-pointer"
            >
              Mở Việc của tôi →
            </button>
            <button
              type="button"
              onClick={() => setRolePerspective('manager')}
              className="px-3 py-1.5 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/20 cursor-pointer"
            >
              Chuyển sang góc nhìn Quản lý (PM)
            </button>
          </div>
        </div>
      )}

      {/* CLICKABLE KPI CARDS */}
      {!isManager && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5" data-testid="member-kpis">
          {memberKpis.map(({ filter, label, tasks: personalTasks, icon: Icon, hint }) => (
            <button key={filter} type="button" data-testid={`member-kpi-${filter}`}
              aria-pressed={kpiDrilldownFilter === filter}
              onClick={() => setKpiDrilldownFilter(kpiDrilldownFilter === filter ? 'none' : filter)}
              className={`text-left p-4 rounded-2xl border bg-white shadow-2xs transition-all cursor-pointer ${kpiDrilldownFilter === filter ? 'border-indigo-500 ring-2 ring-indigo-500/15' : 'border-slate-200/90 hover:border-indigo-300'}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500">{label}</span>
                <Icon className={`w-5 h-5 ${filter === 'overdue' ? 'text-rose-600' : filter === 'blocked' ? 'text-amber-600' : 'text-indigo-600'}`} />
              </div>
              <span className="text-2xl font-bold text-slate-900 font-mono" data-testid={`member-count-${filter}`}>{personalTasks.length}</span>
              <span className="text-xs text-slate-500 ml-2">công việc</span>
              <p className="text-[11px] text-slate-500 mt-1.5">{hint}</p>
              <p className="text-[11px] text-indigo-600 font-semibold mt-2">Xem công việc của tôi →</p>
            </button>
          ))}
        </div>
      )}
      {isManager && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* KPI 1: Progress / Completion */}
        <button
          type="button"
          onClick={() =>
            setKpiDrilldownFilter(
              kpiDrilldownFilter === 'completed' ? 'none' : 'completed'
            )
          }
          className={`text-left p-4 rounded-2xl border bg-white shadow-2xs transition-all cursor-pointer ${
            kpiDrilldownFilter === 'completed'
              ? 'border-emerald-500 ring-2 ring-emerald-500/15'
              : 'border-slate-200/90 hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">
              {dashboardScope === 'project'
                ? 'Tiến độ Dự án'
                : 'Tỷ lệ Hoàn thành Toàn cục'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {dashboardScope === 'project'
                ? `${activeProjectMetrics.completionRatio}%`
                : `${Math.round(
                    (portfolioCompletedTasks.length /
                      Math.max(1, allCalculableTasks.length)) *
                      100
                  )}%`}
            </span>
            <span className="text-xs text-emerald-600 font-semibold">
              {dashboardScope === 'project'
                ? `${activeProjectMetrics.completedTasks}/${activeProjectMetrics.totalTasks} việc`
                : `${portfolioCompletedTasks.length}/${allCalculableTasks.length} việc`}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 flex items-center justify-between">
            <span>
              Trọng số giờ:{' '}
              {dashboardScope === 'project'
                ? `${activeProjectMetrics.weightedProgress}%`
                : 'Đang theo dõi'}
            </span>
            <span className="text-indigo-600 font-medium">Nhấp để xem →</span>
          </p>
        </button>

        {/* KPI 2: Overdue Tasks (Clickable!) */}
        <button
          type="button"
          onClick={() =>
            setKpiDrilldownFilter(
              kpiDrilldownFilter === 'overdue' ? 'none' : 'overdue'
            )
          }
          className={`text-left p-4 rounded-2xl border bg-white shadow-2xs transition-all cursor-pointer ${
            kpiDrilldownFilter === 'overdue'
              ? 'border-rose-500 ring-2 ring-rose-500/15'
              : 'border-slate-200/90 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">
              Công việc Quá hạn
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-rose-600 font-mono">
              {dashboardScope === 'project'
                ? projectOverdueList.length
                : portfolioOverdueTasks.length}{' '}
              công việc quá hạn
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 flex items-center justify-between">
            <span>Cần ưu tiên xử lý hoặc dời lịch</span>
            <span className="text-rose-600 font-semibold">Lọc danh sách →</span>
          </p>
        </button>

        {/* KPI 3: Blocked Tasks / Projects at Risk */}
        <button
          type="button"
          onClick={() =>
            setKpiDrilldownFilter(
              kpiDrilldownFilter === 'blocked' ? 'none' : 'blocked'
            )
          }
          className={`text-left p-4 rounded-2xl border bg-white shadow-2xs transition-all cursor-pointer ${
            kpiDrilldownFilter === 'blocked'
              ? 'border-amber-500 ring-2 ring-amber-500/15'
              : 'border-slate-200/90 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">
              Công việc Bị chặn & Rủi ro
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {dashboardScope === 'project'
                ? projectBlockedList.length
                : portfolioBlockedTasks.length}
            </span>
            <span className="text-xs text-amber-700 font-semibold">
              việc bị chặn • {projectsRequiringAttention.length} dự án cần chú ý
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 flex items-center justify-between">
            <span>Giải quyết điểm nghẽn phụ thuộc</span>
            <span className="text-amber-700 font-semibold">Xem ngay →</span>
          </p>
        </button>

        {/* KPI 4: Workload / Over-allocated Members */}
        <button
          type="button"
          onClick={() => navigate('/workload')}
          className="text-left p-4 rounded-2xl border border-slate-200/90 hover:border-indigo-300 bg-white shadow-2xs transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">
              Cân bằng Tải Nguồn lực Tuần này
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {overloadedMembers.length} nhân sự
            </span>
            <span className="text-xs text-rose-600 font-semibold">
              vượt định mức giờ/tuần
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 flex items-center justify-between">
            <span>
              {overloadedMembers.map((m) => m.user.name.split(' ').pop()).join(', ') ||
                'Đội ngũ cân bằng'}
            </span>
            <span className="text-indigo-600 font-semibold">
              {rolePerspective === 'manager'
                ? 'Điều phối lại →'
                : 'Xem bảng Workload →'}
            </span>
          </p>
        </button>
      </div>

      )}
      {/* INTERACTIVE KPI DRILLDOWN PANEL (Appears when a KPI card is clicked) */}
      {kpiDrilldownFilter !== 'none' && (
        <div className="bg-white rounded-2xl border-2 border-indigo-500/80 shadow-md p-4 space-y-3 animate-in fade-in duration-150">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                Danh sách Lọc từ KPI ({drilldownTasks.length} công việc)
              </span>
              <span className="text-xs text-slate-600">
                {kpiDrilldownFilter === 'active' && 'Các công việc đang mở của bạn'}
                {kpiDrilldownFilter === 'upcoming' && 'Hạn từ hôm nay đến 7 ngày tới'}
                {kpiDrilldownFilter === 'overdue' &&
                  'Các công việc chưa hoàn thành đã quá hạn hoàn thành'}
                {kpiDrilldownFilter === 'blocked' &&
                  'Các công việc đang ở trạng thái Bị chặn cần tháo gỡ'}
                {kpiDrilldownFilter === 'completed' &&
                  'Các công việc đã hoàn thành 100%'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isManager && kpiDrilldownFilter === 'overdue' && (
                <button
                  type="button"
                  onClick={() => navigate('/projects?filter=overdue')}
                  className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                >
                  Mở trong Phân hệ Dự án →
                </button>
              )}
              <button
                type="button"
                onClick={() => setKpiDrilldownFilter('none')}
                className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Đóng danh sách lọc
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto" data-testid="kpi-drilldown">
            {drilldownTasks.length === 0 && <p className="py-4 text-sm text-slate-500">Không có công việc trong nhóm này.</p>}
            {drilldownTasks.map((t) => {
              const proj = projects.find((p) => p.id === t.projectId);
              const assignee = users.find((u) => u.id === t.assigneeId);
              return (
                <div
                  key={t.id}
                  data-testid={`kpi-task-${t.id}`}
                  className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 rounded-lg text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[11px] font-bold text-indigo-600">
                      [{t.code}]
                    </span>
                    <button
                      onClick={() => setSelectedTaskId(t.id)}
                      className="font-semibold text-slate-900 hover:text-indigo-600 truncate"
                    >
                      {t.title}
                    </button>
                    {proj && (
                      <span className="text-[11px] text-slate-400">
                        • {proj.name}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <UserAvatar user={assignee} size="xs" showName />
                    <span className={`font-mono text-[11px] font-semibold ${isTaskOverdue(t) ? 'text-rose-600' : 'text-slate-600'}`}>
                      Hạn: {formatDateVN(t.dueDate)}
                    </span>
                    <select
                      aria-label={`Đổi trạng thái ${t.code}`}
                      disabled={!isManager && t.assigneeId !== currentUserId}
                      value={t.status}
                      onChange={(e) =>
                        void updateTaskApi(t.id, { status: e.target.value as TaskStatus }).catch(
                          (err) =>
                            addToast({
                              title: 'Cập nhật trạng thái thất bại',
                              description:
                                err instanceof Error ? err.message : 'Không thể cập nhật.',
                              type: 'error',
                            })
                        )
                      }
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                        TASK_STATUS_CONFIG[t.status].badgeClass
                      }`}
                    >
                      {(Object.keys(TASK_STATUS_CONFIG) as TaskStatus[]).map(
                        (st) => (
                          <option key={st} value={st}>
                            {TASK_STATUS_CONFIG[st].label}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* GUIDED ACTION CENTER & SMART IMPACT PREVIEW (Core Differentiation Experience) */}
      <ActionCenterPanel
        scopeProjectId={isManager && dashboardScope === 'project' ? activeProject.id : 'all'}
      />

      {isManager && <>
      {/* PORTFOLIO OVERVIEW TABLE (When scope === 'portfolio') */}
      {dashboardScope === 'portfolio' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Tình trạng Sức khỏe & Tiến độ Các Dự án ({projects.length})
              </h2>
              <p className="text-xs text-slate-500">
                Nhấp vào bất kỳ dự án nào để đi sâu vào danh sách công việc hoặc Smart Timeline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 inline-flex items-center gap-1"
            >
              <span>Xem trên Lộ trình (Roadmap)</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pl-5 pr-3">Dự án</th>
                  <th className="py-3 px-3">Trạng thái</th>
                  <th className="py-3 px-3">Sức khỏe</th>
                  <th className="py-3 px-3">Hoàn thành</th>
                  <th className="py-3 px-3">Quá hạn / Bị chặn</th>
                  <th className="py-3 px-3">Khung thời gian</th>
                  <th className="py-3 pl-3 pr-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projectSummaries.map(({ project: p, metrics: m }) => {
                  const healthCfg = PROJECT_HEALTH_CONFIG[m.computedHealth];
                  const statusCfg = PROJECT_STATUS_CONFIG[p.status];
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProjectId(p.id);
                                navigate('/projects');
                              }}
                              className="font-bold text-slate-900 hover:text-indigo-600 text-left"
                            >
                              [{p.code}] {p.name}
                            </button>
                            <p className="text-[11px] text-slate-400">{p.industry}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusCfg.badgeClass}`}
                        >
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${healthCfg.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${healthCfg.dotClass}`} />
                          {healthCfg.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 w-48">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${m.completionRatio}%`,
                                backgroundColor: p.color,
                              }}
                            />
                          </div>
                          <span className="font-mono font-bold text-slate-800 w-10 text-right">
                            {m.completionRatio}%
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {m.completedTasks}/{m.totalTasks} việc • Trọng số giờ: {m.weightedProgress}%
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          {m.overdueTasks > 0 ? (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold text-[11px]">
                              {m.overdueTasks} quá hạn
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">0 quá hạn</span>
                          )}
                          {m.blockedTasks > 0 && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold text-[11px]">
                              {m.blockedTasks} bị chặn
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                        {formatDateVN(p.startDate, 'dd/MM')} –{' '}
                        {formatDateVN(p.endDate, 'dd/MM/yyyy')}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(p.id);
                            navigate('/projects');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-700 font-semibold transition-colors"
                        >
                          Mở dự án →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CHARTS & ACTIONABLE INSIGHTS GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Status Distribution Chart */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Phân bổ Trạng thái Công việc
              </h3>
              <p className="text-xs text-slate-500">
                {dashboardScope === 'project'
                  ? `Trong dự án ${activeProject.name}`
                  : 'Trên toàn bộ 5 dự án đang vận hành'}
              </p>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusDistributionData}
                margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Số công việc" radius={[6, 6, 0, 0]}>
                  {statusDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Assignee Effort & Completion Summary */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Tổng hợp Khối lượng Theo Nhân sự
              </h3>
              <p className="text-xs text-slate-500">
                Số công việc được giao & tổng số giờ ước tính còn lại
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/workload')}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Mở Phân bổ công việc →
            </button>
          </div>

          <div className="space-y-2.5 overflow-y-auto max-h-60 pr-1">
            {assigneeSummaryData.map((item) => {
              const mw = memberWorkloads.find((m) => m.user.id === item.user.id);
              return (
                <div
                  key={item.user.id}
                  className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar user={item.user} size="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {item.user.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.doneCount}/{item.totalCount} việc hoàn tất • Còn{' '}
                        <strong>{item.activeHrs}h</strong> dự kiến
                      </p>
                    </div>
                  </div>
                  {mw && (
                    <div className="text-right shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                          mw.isOverloaded
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        Tuần này: {mw.plannedHours}h/{mw.capacityHours}h
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* BOTTOM ROW: ITEMS REQUIRING ATTENTION & UPCOMING MILESTONES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Items Requiring Attention */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500" />
              <h3 className="text-sm font-bold text-slate-900">
                Hạng mục Cần Chú ý Ngay (Quá hạn & Bị chặn)
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              Cập nhật trực tiếp trạng thái tại đây
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {[
              ...(dashboardScope === 'project'
                ? projectOverdueList
                : portfolioOverdueTasks),
              ...(dashboardScope === 'project'
                ? projectBlockedList
                : portfolioBlockedTasks),
            ]
              .filter(
                (v, i, a) => a.findIndex((item) => item.id === v.id) === i
              )
              .slice(0, 6)
              .map((task) => {
                const proj = projects.find((p) => p.id === task.projectId);
                const assignee = users.find((u) => u.id === task.assigneeId);
                const overdue = isTaskOverdue(task, DEMO_TODAY);

                return (
                  <div
                    key={task.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-slate-500">
                          [{task.code}]
                        </span>
                        {overdue && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">
                            Quá hạn ({formatDateVN(task.dueDate, 'dd/MM')})
                          </span>
                        )}
                        {task.status === 'blocked' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                            Đang bị chặn
                          </span>
                        )}
                        {proj && (
                          <span className="text-[11px] text-slate-400 truncate">
                            • {proj.name}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(task.id)}
                        className="font-semibold text-slate-900 hover:text-indigo-600 mt-0.5 text-left"
                      >
                        {task.title}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <UserAvatar user={assignee} size="xs" showName />
                      <select
                        aria-label={`Đổi trạng thái ${task.title}`}
                        value={task.status}
                        onChange={(e) =>
                          void updateTaskApi(task.id, {
                            status: e.target.value as TaskStatus,
                          }).catch((err) =>
                            addToast({
                              title: 'Cập nhật trạng thái thất bại',
                              description:
                                err instanceof Error ? err.message : 'Không thể cập nhật.',
                              type: 'error',
                            })
                          )
                        }
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer ${
                          TASK_STATUS_CONFIG[task.status].badgeClass
                        }`}
                      >
                        {(Object.keys(TASK_STATUS_CONFIG) as TaskStatus[]).map(
                          (st) => (
                            <option key={st} value={st}>
                              {TASK_STATUS_CONFIG[st].label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Upcoming Milestones */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-amber-500 fill-amber-500" />
              <h3 className="text-sm font-bold text-slate-900">
                Các Cột mốc Quan trọng (Milestones)
              </h3>
            </div>
          </div>

          <div className="space-y-2.5">
            {portfolioMilestones
              .filter((m) =>
                dashboardScope === 'project'
                  ? m.projectId === activeProject.id
                  : true
              )
              .map((ms) => {
                const proj = projects.find((p) => p.id === ms.projectId);
                const isDone = ms.status === 'completed';
                return (
                  <div
                    key={ms.id}
                    onClick={() => setSelectedTaskId(ms.id)}
                    className={`p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isDone
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-amber-50/50 border-amber-200 hover:bg-amber-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {ms.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {proj?.name}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-xs font-bold text-slate-800 block">
                        {formatDateVN(ms.dueDate, 'dd/MM/yyyy')}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          isDone ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isDone ? '✓ Đã đạt cột mốc' : 'Sắp diễn ra'}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
      </>}
    </div>
  );
};
