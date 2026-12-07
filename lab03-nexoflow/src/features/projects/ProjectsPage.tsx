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
        <div className="p-8 text-center text-sm text-ledger-muted">
          Đang tải danh sách dự án từ máy chủ…
        </div>
      );
    }
    return (
      <div className="p-8 text-center">
        <FolderKanban className="w-12 h-12 text-ledger-hairline mx-auto mb-3" aria-hidden="true" />
        <h1 className="text-2xl font-semibold text-ledger-ink">Chưa có dự án nào</h1>
        <p className="text-sm text-ledger-muted mt-1.5 mb-5">
          Khởi tạo dự án đầu tiên từ 6 mẫu chuẩn doanh nghiệp.
        </p>
        <button
          type="button"
          onClick={() => openCreateProjectModal()}
          className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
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
    <div className="px-3 sm:px-6 pt-3 sm:pt-5 pb-6 space-y-3.5 max-w-[1600px] w-full mx-auto">
      {/* Unboxed Hairline-Ruled Project Header (Directly on Warm Alabaster Canvas) */}
      <section aria-label="Thông tin và điều hướng dự án" className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-2.5 lg:gap-4">
          {/* Project Identity, Health, Progress & Metadata */}
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className="px-2 py-0.5 rounded font-mono text-xs font-semibold tabular-nums text-white shrink-0"
                style={{ backgroundColor: activeProject.color }}
              >
                {activeProject.code}
              </span>
              <h1 className="text-[22px] sm:text-[26px] font-semibold text-ledger-ink tracking-[-0.02em] leading-snug min-w-0">
                {activeProject.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
              {/* Dynamic Health Indicator */}
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${
                  PROJECT_HEALTH_CONFIG[metrics.computedHealth].badgeClass
                }`}
                title="Trạng thái sức khỏe tính theo số lượng công việc quá hạn hoặc bị chặn hiện hành"
              >
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    PROJECT_HEALTH_CONFIG[metrics.computedHealth].dotClass
                  }`}
                />
                {PROJECT_HEALTH_CONFIG[metrics.computedHealth].label}
              </span>

              {/* Ledger Completion Ruler */}
              <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums">
                <div className="w-16 h-1.5 bg-[#DBD7CE] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${metrics.completionRatio}%`,
                      backgroundColor: activeProject.color,
                    }}
                  />
                </div>
                <span className="font-semibold text-ledger-ink">
                  {metrics.completedTasks}/{metrics.totalTasks}
                </span>
                <span className="text-ledger-muted">({metrics.completionRatio}%)</span>
              </div>

              <span className="hidden sm:inline text-ledger-muted font-mono text-xs tabular-nums">
                {formatDateVN(activeProject.startDate)} – {formatDateVN(activeProject.endDate)}
              </span>

              {/* Progressive Disclosure Toggle for Secondary Project Metadata */}
              <button
                type="button"
                aria-expanded={showProjectDetails}
                onClick={() => setShowProjectDetails(!showProjectDetails)}
                className="text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline inline-flex items-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
              >
                <span>{showProjectDetails ? 'Ẩn thông tin' : 'Thông tin dự án'}</span>
                {showProjectDetails ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Right Contextual Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-expanded={showAllProjectsGrid}
              onClick={() => setShowAllProjectsGrid(!showAllProjectsGrid)}
              className={`px-3 py-1.5 rounded-md border text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                showAllProjectsGrid
                  ? 'bg-brand-50 border-brand-200 text-brand-800'
                  : 'border-ledger-hairline bg-ledger-surface hover:bg-ledger-subtle/70 text-ledger-ink'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5 text-ledger-muted" aria-hidden="true" />
              <span>
                Danh mục <span className="font-mono tabular-nums">({projects.length})</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => openCreateProjectModal()}
              className="px-3 py-1.5 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>+ Tạo từ Mẫu</span>
            </button>
          </div>
        </div>

        {/* Collapsible Project Details & Explicit Assumptions (P1-03 & P1-04) */}
        {showProjectDetails && (
          <div className="px-4 py-3.5 rounded-lg border border-ledger-hairline space-y-3 text-sm bg-ledger-surface">
            {isEditingProject ? (
              <div className="space-y-2.5 max-w-xl">
                {editError && (
                  <p role="alert" className="text-xs text-rose-700 font-medium">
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
                  className="w-full px-3 py-1.5 text-sm font-semibold rounded-md border border-brand-400 bg-white text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                />
                <textarea
                  rows={2}
                  aria-label="Mô tả dự án"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  disabled={savingProject}
                  className="w-full px-3 py-1.5 text-sm rounded-md border border-ledger-hairline bg-white text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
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
                    className="px-3 py-1.5 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                  >
                    {savingProject ? 'Đang lưu…' : 'Lưu thay đổi'}
                  </button>
                  <button
                    type="button"
                    disabled={savingProject}
                    onClick={() => {
                      setIsEditingProject(false);
                      setEditError('');
                    }}
                    className="px-3 py-1.5 rounded-md border border-ledger-hairline bg-white hover:bg-ledger-canvas text-ledger-ink text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="font-semibold text-ledger-ink">
                      Lĩnh vực: {activeProject.industry}
                    </span>
                    <span className="text-ledger-muted" aria-hidden="true">•</span>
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
                      className={`text-xs font-semibold px-2 py-0.5 rounded border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                        PROJECT_STATUS_CONFIG[activeProject.status].badgeClass
                      }`}
                    >
                      {(Object.keys(PROJECT_STATUS_CONFIG) as ProjectStatus[]).map(
                        (st) => (
                          <option key={st} value={st} className="bg-white text-ledger-ink">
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
                      className="text-brand-700 hover:underline inline-flex items-center gap-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" /> Sửa mô tả
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="text-rose-700 hover:underline inline-flex items-center gap-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Xóa dự án
                    </button>
                  </div>
                  <p className="text-sm text-ledger-muted leading-relaxed">{activeProject.description}</p>
                  {confirmDeleteOpen && (
                    <div
                      role="dialog"
                      aria-label="Xác nhận xóa dự án"
                      className="mt-2 p-3 rounded-lg bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="text-rose-900 text-[13px] font-medium">
                        Xác nhận xóa dự án “{activeProject.name}” và các công việc liên quan?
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
                          className="px-3 py-1 rounded-md bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                          {deletingProject ? 'Đang xóa…' : 'Xác nhận xóa'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingProject}
                          onClick={() => setConfirmDeleteOpen(false)}
                          className="px-3 py-1 rounded-md border border-ledger-hairline bg-white text-ledger-ink text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-5 shrink-0 text-[13px]">
                  <div>
                    <span className="text-ledger-muted block text-xs">
                      Tiến độ trọng số giờ
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-brand-700">
                      {metrics.weightedProgress}% ({metrics.completedHours}/{metrics.totalEstimatedHours}h)
                    </span>
                  </div>
                  <div>
                    <span className="text-ledger-muted block text-xs">
                      Khung thời gian
                    </span>
                    <span className="font-mono tabular-nums text-ledger-ink">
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
                      <span className="text-xs text-ledger-muted">
                        PM: <strong className="text-ledger-ink">{manager.name.split(' ').slice(-2).join(' ')}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2.5 border-t border-ledger-hairline flex items-start gap-2 text-xs text-ledger-muted">
              <Info className="w-3.5 h-3.5 text-brand-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-ledger-ink">Quy tắc tính toán Demo:</strong> Ngày tham chiếu hệ thống cố định tại{' '}
                <code className="font-mono tabular-nums text-ledger-ink">{formatDateVN(DEMO_TODAY)}</code>. Sức khỏe dự án phản ánh số lượng công việc quá hạn/bị chặn hiện hành (≥2 việc: Chậm tiến độ; 1 việc: Có rủi ro; 0 việc: Đúng tiến độ).
              </span>
            </div>
          </div>
        )}

        {/* Hairline View Switcher & Compact Search / Filter Toolbar */}
        <div className="border-b border-ledger-hairline flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 pb-2.5 lg:pb-0">
          {/* 4 Views Tabs: 2x2 grid on mobile for 100% discoverability; bottom-ruled tabs on sm+ */}
          <div
            role="tablist"
            aria-label="Chế độ hiển thị dự án"
            className="grid grid-cols-2 sm:inline-flex sm:items-center gap-1.5 sm:gap-1"
          >
            {(
              [
                { id: 'list', label: 'Danh sách', icon: ListTree },
                { id: 'board', label: 'Bảng Kanban', icon: Kanban },
                { id: 'calendar', label: 'Lịch', icon: CalendarIcon },
                {
                  id: 'timeline',
                  label: 'Smart Timeline',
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
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveProjectView(tab.id)}
                  className={`px-3 py-1.5 sm:py-2 text-[13px] font-medium flex items-center justify-center sm:justify-start gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded-md sm:rounded-none sm:border-b-2 sm:-mb-px ${
                    active
                      ? 'bg-brand-50 text-brand-800 font-semibold border border-brand-200 sm:bg-transparent sm:border-0 sm:border-b-2 sm:border-brand-600 sm:text-brand-700'
                      : 'bg-ledger-surface text-ledger-muted hover:text-ledger-ink border border-ledger-hairline sm:bg-transparent sm:border-0 sm:border-b-2 sm:border-transparent sm:hover:border-ledger-hairline'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search & Progressive Disclosure Filter Button */}
          <div className="flex items-center gap-2 lg:pb-1.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search
                className="w-3.5 h-3.5 text-ledger-muted absolute left-2.5 top-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Tìm công việc trong dự án"
                autoComplete="off"
                value={taskSearch}
                onChange={(e) => setTaskSearch(e.target.value)}
                placeholder="Tìm công việc…"
                className="pl-8 pr-3 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-ledger-surface text-ledger-ink placeholder:text-ledger-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:border-brand-600 w-full sm:w-48 transition-colors"
              />
            </div>

            <button
              type="button"
              aria-expanded={showFilterBar}
              onClick={() => setShowFilterBar(!showFilterBar)}
              className={`px-3 py-1.5 rounded-md text-[13px] font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                showFilterBar || activeFilterCount > 0
                  ? 'bg-brand-50 border-brand-200 text-brand-800 font-semibold'
                  : 'bg-ledger-surface border-ledger-hairline text-ledger-ink hover:bg-ledger-subtle/70'
              }`}
            >
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bộ lọc</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-brand-600 text-white text-[11px] font-mono tabular-nums leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-2 py-1.5 rounded-md text-[13px] font-medium text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" /> Xóa lọc
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Advanced Filter Bar */}
        {showFilterBar && (
          <div className="px-3.5 py-2.5 rounded-lg border border-ledger-hairline bg-ledger-surface flex flex-wrap items-center gap-2">
            <select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-ledger-canvas text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer"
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
              className="px-2.5 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-ledger-canvas text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer"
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
              aria-pressed={specialFilter === 'overdue'}
              onClick={() =>
                setSpecialFilter(
                  specialFilter === 'overdue' ? 'none' : 'overdue'
                )
              }
              className={`px-2.5 py-1.5 rounded-md text-[13px] font-medium border inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                specialFilter === 'overdue'
                  ? 'bg-rose-50 border-rose-300 text-rose-800 font-semibold'
                  : 'bg-ledger-surface border-ledger-hairline text-ledger-ink hover:bg-ledger-canvas'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
              <span>
                Chỉ hiện việc quá hạn{' '}
                <span className="font-mono tabular-nums">({metrics.overdueTasks})</span>
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Collapsible Portfolio Project Directory Grid */}
      {showAllProjectsGrid && (
        <section
          aria-label="Danh mục dự án trong không gian làm việc"
          className="bg-ledger-surface rounded-[10px] border border-ledger-hairline p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-[15px] font-semibold text-ledger-ink">
              Toàn bộ dự án trong không gian làm việc{' '}
              <span className="font-mono text-xs tabular-nums text-ledger-muted">({projects.length})</span>
            </h2>
            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-ledger-muted absolute left-2.5 top-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Lọc dự án theo tên hoặc ngành"
                autoComplete="off"
                value={projectSearchQuery}
                onChange={(e) => setProjectSearchQuery(e.target.value)}
                placeholder="Lọc dự án theo tên hoặc ngành…"
                className="w-full pl-8 pr-3 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-ledger-canvas text-ledger-ink placeholder:text-ledger-muted focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 transition-colors"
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
                const isSelected = p.id === activeProject.id;
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => {
                      setSelectedProjectId(p.id);
                      setShowAllProjectsGrid(false);
                    }}
                    className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                      isSelected
                        ? 'border-brand-600 bg-brand-50/50'
                        : 'border-ledger-hairline hover:border-brand-300 bg-ledger-row'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded bg-ledger-subtle text-ledger-ink border border-ledger-hairline">
                        {p.code}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${healthCfg.badgeClass}`}
                      >
                        {healthCfg.label}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-ledger-ink line-clamp-1">
                      {p.name}
                    </h3>
                    <p className="text-xs text-ledger-muted mt-0.5">
                      {p.industry}
                    </p>
                    <div className="mt-3 pt-2.5 border-t border-ledger-hairline/70 flex items-center justify-between text-xs">
                      <span className="text-ledger-muted">
                        Hoàn thành:{' '}
                        <strong className="font-mono tabular-nums text-ledger-ink">
                          {pm.completedTasks}/{pm.totalTasks}
                        </strong>{' '}
                        <span className="font-mono tabular-nums">({pm.completionRatio}%)</span>
                      </span>
                      <span className="font-mono tabular-nums text-ledger-muted">
                        {formatDateVN(p.startDate, 'dd/MM')} – {formatDateVN(p.endDate, 'dd/MM')}
                      </span>
                    </div>
                  </button>
                );
              })}
          </div>
        </section>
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
