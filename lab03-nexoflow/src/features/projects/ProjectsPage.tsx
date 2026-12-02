import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  Edit3,
  Filter,
  FolderKanban,
  GanttChartSquare,
  Info,
  Kanban,
  ListTree,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ProjectStatus,
  ProjectViewMode,
  TaskStatus,
} from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  calculateProjectMetrics,
  DEMO_TODAY,
  formatDateVN,
  isTaskOverdue,
  PROJECT_HEALTH_CONFIG,
  PROJECT_STATUS_CONFIG,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';
import { QuickAddTaskBar } from './QuickAddTaskBar';
import { ProjectListView } from './ProjectListView';
import { ProjectBoardView } from './ProjectBoardView';
import { ProjectCalendarView } from './ProjectCalendarView';
import { SmartTimelineView } from './SmartTimelineView';

export const ProjectsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    projects,
    tasks,
    users,
    selectedProjectId,
    setSelectedProjectId,
    activeProjectView,
    setActiveProjectView,
    openCreateProjectModal,
    updateProjectApi,
    deleteProjectApi,
    projectsLoading,
    addToast,
  } = useAppStore();

  const [taskSearch, setTaskSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [specialFilter, setSpecialFilter] = useState<
    'none' | 'overdue' | 'unassigned'
  >('none');

  // Progressive Disclosure states (P1-03): Keep default header clean & focused
  const [showAllProjectsGrid, setShowAllProjectsGrid] = useState(false);
  const [showProjectDetails, setShowProjectDetails] = useState(false);
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [isEditingProject, setIsEditingProject] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);

  const activeProject =
    projects.find((p) => p.id === selectedProjectId) || projects[0];

  // Read URL params (e.g., from Dashboard clickable KPI cards)
  useEffect(() => {
    const filterParam = searchParams.get('filter');
    const viewParam = searchParams.get('view') as ProjectViewMode | null;
    const statusParam = searchParams.get('status');

    if (filterParam === 'overdue') {
      setSpecialFilter('overdue');
      setShowFilterBar(true);
    } else if (filterParam === 'unassigned') {
      setSpecialFilter('unassigned');
      setShowFilterBar(true);
    }

    if (statusParam) {
      setStatusFilter(statusParam);
      setShowFilterBar(true);
    }

    if (
      viewParam &&
      ['list', 'board', 'calendar', 'timeline'].includes(viewParam)
    ) {
      setActiveProjectView(viewParam);
    }
  }, [searchParams, setActiveProjectView]);

  if (!activeProject) {
    if (projectsLoading) {
      return (
        <div className="p-8 text-center text-xs text-slate-500">
          Đang tải danh sách dự án từ máy chủ...
        </div>
      );
    }
    return (
      <div className="p-8 text-center">
        <FolderKanban className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-base font-bold text-slate-900">Chưa có dự án nào</h2>
        <p className="text-xs text-slate-500 mt-1 mb-4">
          Khởi tạo dự án đầu tiên từ 6 mẫu chuẩn doanh nghiệp.
        </p>
        <button
          onClick={() => openCreateProjectModal()}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
        >
          + Tạo Dự án Mới
        </button>
      </div>
    );
  }

  const allProjectTasks = tasks.filter((t) => t.projectId === activeProject.id);
  const metrics = calculateProjectMetrics(activeProject, tasks);
  const manager = users.find((u) => u.id === activeProject.managerId);
  const projectMembers = activeProject.memberIds
    .map((id) => users.find((u) => u.id === id))
    .filter(Boolean);

  // Filter tasks for active view
  const filteredTasks = allProjectTasks.filter((t) => {
    if (
      taskSearch.trim() &&
      !t.title.toLowerCase().includes(taskSearch.toLowerCase()) &&
      !t.code.toLowerCase().includes(taskSearch.toLowerCase())
    ) {
      return false;
    }
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (assigneeFilter !== 'all') {
      if (assigneeFilter === 'unassigned' && t.assigneeId !== null) return false;
      if (assigneeFilter !== 'unassigned' && t.assigneeId !== assigneeFilter)
        return false;
    }
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    if (specialFilter === 'overdue' && !isTaskOverdue(t, DEMO_TODAY))
      return false;
    if (specialFilter === 'unassigned' && t.assigneeId !== null) return false;
    return true;
  });

  // Ensure parent tasks remain visible in List/Timeline when a child matches filter
  const visibleTaskIds = new Set(filteredTasks.map((t) => t.id));
  filteredTasks.forEach((t) => {
    if (t.parentId) visibleTaskIds.add(t.parentId);
  });
  const hierarchicalFilteredTasks = allProjectTasks.filter((t) =>
    visibleTaskIds.has(t.id)
  );

  const clearFilters = () => {
    setTaskSearch('');
    setStatusFilter('all');
    setAssigneeFilter('all');
    setPriorityFilter('all');
    setSpecialFilter('none');
    setSearchParams({});
  };

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (assigneeFilter !== 'all' ? 1 : 0) +
    (priorityFilter !== 'all' ? 1 : 0) +
    (specialFilter !== 'none' ? 1 : 0);

  const hasActiveFilters = taskSearch.trim() !== '' || activeFilterCount > 0;

  return (
    <div className="p-3 sm:p-5 space-y-3.5 max-w-[1600px] w-full mx-auto">
      {/* Streamlined Project Header Card (Progressive Disclosure: Simple by Default) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Project Identity & Status */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className="px-2 py-0.5 rounded-md text-xs font-mono font-bold text-white shrink-0"
              style={{ backgroundColor: activeProject.color }}
            >
              {activeProject.code}
            </span>

            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
              {activeProject.name}
            </h1>

            {/* Dynamic Health Badge */}
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                PROJECT_HEALTH_CONFIG[metrics.computedHealth].badgeClass
              }`}
              title="Trạng thái sức khỏe tính theo số lượng công việc quá hạn hoặc bị chặn hiện hành"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  PROJECT_HEALTH_CONFIG[metrics.computedHealth].dotClass
                }`}
              />
              {PROJECT_HEALTH_CONFIG[metrics.computedHealth].label}
            </span>

            {/* Compact Progress Pill */}
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-mono">
              <div className="w-14 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${metrics.completionRatio}%`,
                    backgroundColor: activeProject.color,
                  }}
                />
              </div>
              <span className="font-bold text-slate-800">
                {metrics.completedTasks}/{metrics.totalTasks} ({metrics.completionRatio}%)
              </span>
            </div>

            {/* Progressive Disclosure Toggle for Secondary Project Metadata */}
            <button
              type="button"
              onClick={() => setShowProjectDetails(!showProjectDetails)}
              className="px-2 py-0.5 rounded-lg text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{showProjectDetails ? 'Ẩn thông tin' : 'Thông tin dự án'}</span>
              {showProjectDetails ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          </div>

          {/* Right Contextual Actions: Portfolio Directory + Primary Template CTA */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAllProjectsGrid(!showAllProjectsGrid)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderKanban className="w-3.5 h-3.5 text-slate-500" />
              <span>Danh mục ({projects.length})</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateProjectModal()}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>+ Tạo từ Mẫu</span>
            </button>
          </div>
        </div>

        {/* Collapsible Project Details & Explicit Assumptions (P1-03 & P1-04) */}
        {showProjectDetails && (
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-3 text-xs bg-slate-50/60 p-3 rounded-xl">
            {isEditingProject ? (
              <div className="space-y-2 max-w-xl">
                {editError && (
                  <p role="alert" className="text-xs text-rose-600 font-medium">
                    {editError}
                  </p>
                )}
                <input
                  type="text"
                  aria-label="Tên dự án"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editError) setEditError('');
                  }}
                  disabled={savingProject}
                  className="w-full px-3 py-1.5 text-sm font-bold rounded-lg border border-indigo-400 bg-white"
                />
                <textarea
                  rows={2}
                  aria-label="Mô tả dự án"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  disabled={savingProject}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingProject}
                    onClick={async () => {
                      const trimmedName = editName.trim();
                      if (!trimmedName) {
                        setEditError('Tên dự án không được để trống.');
                        return;
                      }
                      setSavingProject(true);
                      setEditError('');
                      try {
                        await updateProjectApi(activeProject.id, {
                          name: trimmedName,
                          description: editDescription.trim(),
                        });
                        setIsEditingProject(false);
                      } catch (err) {
                        setEditError(
                          err instanceof Error
                            ? err.message
                            : 'Không thể cập nhật dự án.'
                        );
                      } finally {
                        setSavingProject(false);
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {savingProject ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                  <button
                    type="button"
                    disabled={savingProject}
                    onClick={() => {
                      setIsEditingProject(false);
                      setEditError('');
                    }}
                    className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-700">
                      Lĩnh vực: {activeProject.industry}
                    </span>
                    <span>•</span>
                    <select
                      aria-label="Trạng thái dự án"
                      value={activeProject.status}
                      onChange={async (e) => {
                        const nextStatus = e.target.value as ProjectStatus;
                        try {
                          await updateProjectApi(activeProject.id, {
                            status: nextStatus,
                          });
                        } catch (err) {
                          addToast({
                            title: 'Cập nhật trạng thái thất bại',
                            description:
                              err instanceof Error
                                ? err.message
                                : 'Không thể cập nhật trạng thái dự án.',
                            type: 'error',
                          });
                        }
                      }}
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border cursor-pointer ${
                        PROJECT_STATUS_CONFIG[activeProject.status].badgeClass
                      }`}
                    >
                      {(Object.keys(PROJECT_STATUS_CONFIG) as ProjectStatus[]).map(
                        (st) => (
                          <option key={st} value={st} className="bg-white text-slate-800">
                            {PROJECT_STATUS_CONFIG[st].label}
                          </option>
                        )
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setEditName(activeProject.name);
                        setEditDescription(activeProject.description);
                        setEditError('');
                        setIsEditingProject(true);
                      }}
                      className="text-indigo-600 hover:underline inline-flex items-center gap-1 text-[11px]"
                    >
                      <Edit3 className="w-3 h-3" /> Sửa mô tả
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="text-rose-600 hover:underline inline-flex items-center gap-1 text-[11px]"
                    >
                      <Trash2 className="w-3 h-3" /> Xóa dự án
                    </button>
                  </div>
                  <p className="text-slate-600">{activeProject.description}</p>
                  {confirmDeleteOpen && (
                    <div
                      role="dialog"
                      aria-label="Xác nhận xóa dự án"
                      className="mt-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="text-rose-800 text-xs font-medium">
                        Xác nhận xóa dự án &ldquo;{activeProject.name}&rdquo; và các công việc liên quan?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={deletingProject}
                          onClick={async () => {
                            setDeletingProject(true);
                            try {
                              await deleteProjectApi(activeProject.id);
                              setConfirmDeleteOpen(false);
                              setShowProjectDetails(false);
                            } catch (err) {
                              addToast({
                                title: 'Xóa dự án thất bại',
                                description:
                                  err instanceof Error
                                    ? err.message
                                    : 'Không thể xóa dự án trên máy chủ.',
                                type: 'error',
                              });
                            } finally {
                              setDeletingProject(false);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60"
                        >
                          {deletingProject ? 'Đang xóa...' : 'Xác nhận xóa'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingProject}
                          onClick={() => setConfirmDeleteOpen(false)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  <div>
                    <span className="text-slate-400 block text-[11px]">
                      Tiến độ trọng số giờ
                    </span>
                    <span className="font-mono font-bold text-indigo-700">
                      {metrics.weightedProgress}% ({metrics.completedHours}/{metrics.totalEstimatedHours}h)
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">
                      Khung thời gian
                    </span>
                    <span className="font-mono text-slate-700">
                      {formatDateVN(activeProject.startDate)} – {formatDateVN(activeProject.endDate)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1.5">
                      {projectMembers.slice(0, 6).map((member) =>
                        member ? (
                          <UserAvatar
                            key={member.id}
                            user={member}
                            size="xs"
                            className="ring-2 ring-white rounded-full"
                          />
                        ) : null
                      )}
                    </div>
                    {manager && (
                      <span className="text-[11px] text-slate-500">
                        PM: <strong>{manager.name.split(' ').slice(-2).join(' ')}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200/70 flex items-center gap-2 text-[11px] text-slate-500">
              <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>
                <strong>Quy tắc tính toán Demo:</strong> Ngày tham chiếu hệ thống cố định tại{' '}
                <code className="font-mono text-slate-700">{formatDateVN(DEMO_TODAY)}</code>. Sức khỏe dự án phản ánh số lượng công việc quá hạn/bị chặn hiện hành (≥2 việc: Chậm tiến độ; 1 việc: Có rủi ro; 0 việc: Đúng tiến độ).
              </span>
            </div>
          </div>
        )}

        {/* View Switcher & Compact Search / Filter Trigger */}
        <div className="mt-3 pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
          {/* 4 Views Tabs: List, Board, Calendar, Smart Timeline */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 overflow-x-auto max-w-full">
            {(
              [
                { id: 'list', label: 'Danh sách', icon: ListTree },
                { id: 'board', label: 'Bảng Kanban', icon: Kanban },
                { id: 'calendar', label: 'Lịch', icon: CalendarIcon },
                {
                  id: 'timeline',
                  label: 'Smart Timeline (Gantt)',
                  icon: GanttChartSquare,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeProjectView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveProjectView(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search & Progressive Disclosure Filter Button */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
              <input
                type="text"
                value={taskSearch}
                onChange={(e) => setTaskSearch(e.target.value)}
                placeholder="Tìm công việc..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-600 w-40 sm:w-48"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilterBar(!showFilterBar)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showFilterBar || activeFilterCount > 0
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Bộ lọc</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px] font-mono">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-2 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Xóa lọc
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Advanced Filter Bar */}
        {showFilterBar && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700"
            >
              <option value="all">Tất cả trạng thái</option>
              {(Object.keys(TASK_STATUS_CONFIG) as TaskStatus[]).map((st) => (
                <option key={st} value={st}>
                  {TASK_STATUS_CONFIG[st].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo người phụ trách"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-700"
            >
              <option value="all">Tất cả nhân sự</option>
              <option value="unassigned">Chưa phân công</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                setSpecialFilter(
                  specialFilter === 'overdue' ? 'none' : 'overdue'
                )
              }
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1 transition-colors ${
                specialFilter === 'overdue'
                  ? 'bg-rose-50 border-rose-300 text-rose-700 font-semibold'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
              <span>Chỉ hiện việc quá hạn ({metrics.overdueTasks})</span>
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Portfolio Project Directory Grid */}
      {showAllProjectsGrid && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Toàn bộ Dự án trong Không gian Làm việc ({projects.length})
            </h3>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={projectSearchQuery}
                onChange={(e) => setProjectSearchQuery(e.target.value)}
                placeholder="Lọc dự án theo tên hoặc ngành..."
                className="w-full pl-8 pr-3 py-1 text-xs rounded-lg border border-slate-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {projects
              .filter(
                (p) =>
                  !projectSearchQuery.trim() ||
                  p.name
                    .toLowerCase()
                    .includes(projectSearchQuery.toLowerCase()) ||
                  p.industry
                    .toLowerCase()
                    .includes(projectSearchQuery.toLowerCase())
              )
              .map((p) => {
                const pm = calculateProjectMetrics(p, tasks);
                const healthCfg = PROJECT_HEALTH_CONFIG[pm.computedHealth];
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedProjectId(p.id);
                      setShowAllProjectsGrid(false);
                    }}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                      p.id === activeProject.id
                        ? 'border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-600'
                        : 'border-slate-200 hover:border-indigo-300 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                        {p.code}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${healthCfg.badgeClass}`}
                      >
                        {healthCfg.label}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-slate-900 line-clamp-1">
                      {p.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {p.industry}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-[11px]">
                      <span className="text-slate-600">
                        Hoàn thành:{' '}
                        <strong>
                          {pm.completedTasks}/{pm.totalTasks}
                        </strong>{' '}
                        việc ({pm.completionRatio}%)
                      </span>
                      <span className="font-mono text-slate-400">
                        {formatDateVN(p.startDate, 'dd/MM')} –{' '}
                        {formatDateVN(p.endDate, 'dd/MM')}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Quick Add Task Bar (Progressive Disclosure) */}
      <QuickAddTaskBar projectId={activeProject.id} />

      {/* Active View Body */}
      {activeProjectView === 'list' && (
        <ProjectListView
          project={activeProject}
          tasks={hierarchicalFilteredTasks}
          allProjectTasks={allProjectTasks}
        />
      )}

      {activeProjectView === 'board' && (
        <ProjectBoardView tasks={filteredTasks} />
      )}

      {activeProjectView === 'calendar' && (
        <ProjectCalendarView
          projectId={activeProject.id}
          tasks={filteredTasks}
        />
      )}

      {activeProjectView === 'timeline' && (
        <SmartTimelineView
          project={activeProject}
          tasks={hierarchicalFilteredTasks}
          allProjectTasks={allProjectTasks}
        />
      )}
    </div>
  );
};
