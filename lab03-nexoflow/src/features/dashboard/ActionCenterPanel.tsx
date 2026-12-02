import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  Filter,
  Flag,
  GitBranch,
  Info,
  RotateCcw,
  Redo2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Undo2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ActionCenterIssue,
  ActionIssueCategory,
  ActionResolutionType,
  TaskStatus,
} from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  ACTION_ISSUE_CATEGORY_CONFIG,
  ACTION_ISSUE_SEVERITY_CONFIG,
  computeActionReassignPreview,
  computeActionReschedulePreview,
  DEMO_TODAY,
  detectActionCenterIssues,
  detectMemberPersonalIssues,
  formatDateVN,
  getConciseIssueImpact,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';

interface ActionCenterPanelProps {
  scopeProjectId: string; // 'all' or projectId
}

export const ActionCenterPanel: React.FC<ActionCenterPanelProps> = ({
  scopeProjectId,
}) => {
  const navigate = useNavigate();
  const {
    projects,
    tasks,
    users,
    rolePerspective,
    setRolePerspective,
    currentUserId,
    setCurrentUserId,
    undoStack,
    redoStack,
    setSelectedProjectId,
    setActiveProjectView,
    setSelectedTaskId,
    updateTaskApi,
    applyActionRescheduleResolutionApi,
    applyActionReassignResolutionApi,
    undoScheduleChangeApi,
    redoScheduleChangeApi,
    resetDemoDataApi,
    addToast,
  } = useAppStore();

  const isManager = rolePerspective === 'manager';
  const currentUser =
    users.find((u) => u.id === currentUserId) || users[0];

  // Progressive Disclosure state (Simple by Default: Top 3 priority issues, filters tucked until expanded)
  const [showAllIssues, setShowAllIssues] = useState<boolean>(false);
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | ActionIssueCategory
  >('all');
  const [expandedEvidenceIds, setExpandedEvidenceIds] = useState<
    Record<string, boolean>
  >({});
  const [showDeepImpactDetails, setShowDeepImpactDetails] =
    useState<boolean>(false);

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [activeTab, setActiveTab] =
    useState<ActionResolutionType>('reschedule');

  // Ephemeral preview state (NEVER mutates store until explicit confirmation)
  const [proposedStartDate, setProposedStartDate] = useState<string>('');
  const [proposedDueDate, setProposedDueDate] = useState<string>('');
  const [unblockTargetTask, setUnblockTargetTask] = useState<boolean>(true);
  const [proposedAssigneeId, setProposedAssigneeId] = useState<string>('');
  const [activePresetLabel, setActivePresetLabel] =
    useState<string>('from_today');

  // Whenever user switches to Team Member perspective, close any open Manager Smart Impact Preview
  useEffect(() => {
    if (!isManager) {
      setSelectedIssueId(null);
    }
  }, [isManager]);

  // Deterministically detect actionable issues based on active role perspective:
  // - Manager: all project/portfolio issues
  // - Team Member: only personal issues assigned to `currentUserId`
  const allIssues = useMemo(
    () =>
      isManager
        ? detectActionCenterIssues(
            projects,
            tasks,
            users,
            DEMO_TODAY,
            scopeProjectId
          )
        : detectMemberPersonalIssues(
            projects,
            tasks,
            users,
            currentUserId,
            DEMO_TODAY,
            scopeProjectId
          ),
    [isManager, projects, tasks, users, currentUserId, scopeProjectId]
  );

  const filteredIssues = useMemo(() => {
    if (!isManager || categoryFilter === 'all') return allIssues;
    return allIssues.filter((iss) => iss.category === categoryFilter);
  }, [allIssues, categoryFilter, isManager]);

  // Default view shows Top 3 highest-priority issues unless expanded or filtered
  const visibleIssues = useMemo(() => {
    if (showAllIssues || (isManager && categoryFilter !== 'all')) {
      return filteredIssues;
    }
    const top3 = filteredIssues.slice(0, 3);
    if (
      isManager &&
      selectedIssueId &&
      !top3.some((iss) => iss.id === selectedIssueId)
    ) {
      const selected = filteredIssues.find((iss) => iss.id === selectedIssueId);
      if (selected) return [...top3, selected];
    }
    return top3;
  }, [filteredIssues, showAllIssues, categoryFilter, selectedIssueId, isManager]);

  const hiddenIssuesCount = Math.max(
    0,
    filteredIssues.length - visibleIssues.length
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<ActionIssueCategory, number> = {
      due_soon: 0,
      overdue: 0,
      blocked: 0,
      dependency_conflict: 0,
      workload_overload: 0,
      milestone_at_risk: 0,
    };
    for (const iss of allIssues) {
      counts[iss.category] += 1;
    }
    return counts;
  }, [allIssues]);

  const selectedIssue: ActionCenterIssue | null = useMemo(() => {
    if (!isManager || !selectedIssueId) return null;
    return allIssues.find((i) => i.id === selectedIssueId) || null;
  }, [allIssues, selectedIssueId, isManager]);

  const targetTask = useMemo(() => {
    if (!selectedIssue) return null;
    return tasks.find((t) => t.id === selectedIssue.taskId) || null;
  }, [selectedIssue, tasks]);

  const targetProject = useMemo(() => {
    if (!selectedIssue) return null;
    return projects.find((p) => p.id === selectedIssue.projectId) || null;
  }, [selectedIssue, projects]);

  // Helper to initialize sensible preview defaults whenever a Manager selects an issue
  const initializePreviewForIssue = (issue: ActionCenterIssue) => {
    const t = tasks.find((item) => item.id === issue.taskId);
    if (!t) return;

    setActiveTab(issue.defaultResolutionTab);
    setUnblockTargetTask(t.status === 'blocked');

    const durationDays = t.isMilestone
      ? 0
      : Math.max(
          1,
          differenceInCalendarDays(parseISO(t.dueDate), parseISO(t.startDate))
        );
    const baseStart =
      t.dueDate < DEMO_TODAY
        ? DEMO_TODAY
        : format(addDays(parseISO(t.startDate), 3), 'yyyy-MM-dd');
    const baseDue = format(
      addDays(parseISO(baseStart), durationDays),
      'yyyy-MM-dd'
    );

    const previewCheck = computeActionReschedulePreview(
      projects,
      tasks,
      t.id,
      baseStart,
      baseDue,
      { unblockTargetTask: t.status === 'blocked' }
    );

    if (previewCheck) {
      setProposedStartDate(previewCheck.effectiveStartDate);
      setProposedDueDate(previewCheck.effectiveDueDate);
    } else {
      setProposedStartDate(baseStart);
      setProposedDueDate(baseDue);
    }
    setActivePresetLabel('from_today');

    const proj = projects.find((p) => p.id === t.projectId);
    const candidateIds = (
      proj?.memberIds && proj.memberIds.length > 0
        ? proj.memberIds
        : users.map((u) => u.id)
    ).filter((uid) => uid !== t.assigneeId);

    const bestCandidate =
      candidateIds
        .map((uid) =>
          computeActionReassignPreview(users, projects, tasks, t.id, uid)
        )
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .sort(
          (a, b) =>
            a.proposedAssignee.projectedUtilizationPercent -
            b.proposedAssignee.projectedUtilizationPercent
        )[0]?.proposedAssignee.user.id ||
      candidateIds[0] ||
      users[0].id;

    setProposedAssigneeId(bestCandidate);
  };

  useEffect(() => {
    if (selectedIssueId && !allIssues.some((i) => i.id === selectedIssueId)) {
      setSelectedIssueId(null);
    }
  }, [allIssues, selectedIssueId]);

  const handleSelectIssue = (issue: ActionCenterIssue) => {
    if (!isManager) {
      setSelectedTaskId(issue.taskId);
      return;
    }
    if (selectedIssueId === issue.id) {
      return;
    }
    setSelectedIssueId(issue.id);
    initializePreviewForIssue(issue);
  };

  const handleCancelPreview = () => {
    setSelectedIssueId(null);
  };

  const toggleIssueEvidence = (issueId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedEvidenceIds((prev) => ({
      ...prev,
      [issueId]: !prev[issueId],
    }));
  };

  // Apply schedule preset buttons in Option A
  const applyReschedulePreset = (
    preset: 'from_today' | 'extend_5d' | 'shift_3d'
  ) => {
    if (!targetTask) return;
    setActivePresetLabel(preset);
    const durationDays = targetTask.isMilestone
      ? 0
      : Math.max(
          1,
          differenceInCalendarDays(
            parseISO(targetTask.dueDate),
            parseISO(targetTask.startDate)
          )
        );

    if (preset === 'from_today') {
      const start =
        targetTask.dueDate < DEMO_TODAY
          ? DEMO_TODAY
          : format(addDays(parseISO(targetTask.startDate), 5), 'yyyy-MM-dd');
      const due = format(addDays(parseISO(start), durationDays), 'yyyy-MM-dd');
      setProposedStartDate(start);
      setProposedDueDate(due);
    } else if (preset === 'extend_5d') {
      const start = targetTask.startDate;
      const baseDue =
        targetTask.dueDate < DEMO_TODAY ? DEMO_TODAY : targetTask.dueDate;
      const due = format(addDays(parseISO(baseDue), 3), 'yyyy-MM-dd');
      setProposedStartDate(start);
      setProposedDueDate(due);
    } else if (preset === 'shift_3d') {
      const start = format(
        addDays(parseISO(targetTask.startDate), 3),
        'yyyy-MM-dd'
      );
      const due = format(
        addDays(parseISO(targetTask.dueDate), 3),
        'yyyy-MM-dd'
      );
      setProposedStartDate(start);
      setProposedDueDate(due);
    }
  };

  // Pure Option A Impact Preview
  const reschedulePreview = useMemo(() => {
    if (!isManager || !targetTask || !proposedStartDate || !proposedDueDate)
      return null;
    return computeActionReschedulePreview(
      projects,
      tasks,
      targetTask.id,
      proposedStartDate,
      proposedDueDate,
      { unblockTargetTask }
    );
  }, [
    isManager,
    projects,
    tasks,
    targetTask,
    proposedStartDate,
    proposedDueDate,
    unblockTargetTask,
  ]);

  // Pure Option B Impact Preview
  const reassignPreview = useMemo(() => {
    if (!isManager || !targetTask || !proposedAssigneeId) return null;
    return computeActionReassignPreview(
      users,
      projects,
      tasks,
      targetTask.id,
      proposedAssigneeId,
      DEMO_TODAY
    );
  }, [isManager, users, projects, tasks, targetTask, proposedAssigneeId]);

  const handleConfirmReschedule = async () => {
    if (!targetTask || !reschedulePreview) return;
    try {
      await applyActionRescheduleResolutionApi(
        targetTask.id,
        reschedulePreview.effectiveStartDate,
        reschedulePreview.effectiveDueDate,
        {
          unblockTargetTask,
          updateProjectEndDate: true,
        }
      );
      setSelectedIssueId(null);
    } catch (err) {
      addToast({
        title: 'Áp dụng giải pháp lịch trình thất bại',
        description: err instanceof Error ? err.message : 'Không thể lưu lịch trình.',
        type: 'error',
      });
    }
  };

  const handleConfirmReassign = async () => {
    if (!targetTask || !proposedAssigneeId) return;
    try {
      await applyActionReassignResolutionApi(targetTask.id, proposedAssigneeId);
      setSelectedIssueId(null);
    } catch (err) {
      addToast({
        title: 'Điều phối nhân sự thất bại',
        description: err instanceof Error ? err.message : 'Không thể lưu phân công.',
        type: 'error',
      });
    }
  };

  const handleUndo = () => {
    void undoScheduleChangeApi().catch((err) =>
      addToast({
        title: 'Hoàn tác thất bại',
        description: err instanceof Error ? err.message : 'Không thể hoàn tác trên máy chủ.',
        type: 'error',
      })
    );
  };

  const handleRedo = () => {
    void redoScheduleChangeApi().catch((err) =>
      addToast({
        title: 'Làm lại thất bại',
        description: err instanceof Error ? err.message : 'Không thể làm lại trên máy chủ.',
        type: 'error',
      })
    );
  };

  const lastUndoItem =
    undoStack.length > 0 ? undoStack[undoStack.length - 1] : null;

  return (
    <section
      id="guided-action-center"
      data-testid="guided-action-center"
      data-role-perspective={rolePerspective}
      className="bg-white rounded-2xl border-2 border-indigo-200/90 shadow-xs overflow-hidden"
    >
      {/* Compact Header — Role-Adaptive (Manager vs Team Member) */}
      <div className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-slate-900 px-4 sm:px-5 py-3 text-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/30 text-indigo-100 border border-indigo-400/30">
                <Sparkles className="w-3 h-3 text-amber-300" />
                {isManager
                  ? 'Action Center • Điều phối Dự án (Quản lý)'
                  : `Việc Cần Chú ý của ${currentUser.name} (Thành viên)`}
              </span>
              <span
                data-testid="simulation-reference-date-badge"
                className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-white/10 text-indigo-100 border border-white/15"
              >
                Dữ liệu mô phỏng • Ngày tham chiếu: {formatDateVN(DEMO_TODAY)}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-rose-500/25 text-rose-200 border border-rose-400/30">
                {showAllIssues || (isManager && categoryFilter !== 'all')
                  ? `${visibleIssues.length}/${allIssues.length} cảnh báo`
                  : `${Math.min(3, allIssues.length)} ưu tiên / ${allIssues.length} cảnh báo`}
              </span>
            </div>
            <p className="text-xs text-indigo-100/90">
              {isManager ? (
                <>
                  Hiển thị mặc định <strong>3 cảnh báo quan trọng nhất</strong>. Chọn một mục để <strong>Xem cách xử lý (Preview)</strong> trước khi <strong>Áp dụng</strong> hoặc <strong>Hoàn tác</strong>.
                </>
              ) : (
                <>
                  Chỉ hiển thị các cảnh báo thuộc <strong>công việc cá nhân của {currentUser.name}</strong>. Bạn có thể xem chi tiết, cập nhật trạng thái hoặc báo bị chặn trực tiếp.
                </>
              )}
            </p>
          </div>

          {/* Right Header Controls: Manager Transactional Bar OR Member Role Context Controls */}
          {isManager ? (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="action-center-undo-btn"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title={
                  lastUndoItem
                    ? `Hoàn tác: ${lastUndoItem.description}`
                    : 'Chưa có thao tác nào để hoàn tác'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  undoStack.length > 0
                    ? 'bg-amber-400 text-slate-950 border-amber-300 hover:bg-amber-300 shadow-xs'
                    : 'bg-white/10 text-slate-400 border-white/10 cursor-not-allowed'
                }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Hoàn tác ({undoStack.length})</span>
              </button>

              <button
                type="button"
                data-testid="action-center-redo-btn"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                  redoStack.length > 0
                    ? 'bg-white/15 text-white border-white/25 hover:bg-white/25'
                    : 'bg-white/5 text-slate-500 border-white/10 cursor-not-allowed'
                }`}
              >
                <Redo2 className="w-3.5 h-3.5" />
                <span>Làm lại</span>
              </button>

              <button
                type="button"
                data-testid="action-center-reset-btn"
                onClick={() => {
                  setSelectedIssueId(null);
                  void resetDemoDataApi().catch((err) =>
                    addToast({
                      title: 'Khôi phục dữ liệu thất bại',
                      description: err instanceof Error ? err.message : 'Không thể khôi phục.',
                      type: 'error',
                    })
                  );
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-indigo-100 border border-white/15 text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Khôi phục mẫu</span>
              </button>
            </div>
          ) : (
            <div
              data-testid="member-perspective-controls"
              className="flex flex-wrap items-center gap-2 shrink-0"
            >
              <select
                aria-label="Chọn thành viên mô phỏng góc nhìn cá nhân"
                data-testid="member-perspective-user-select"
                value={currentUserId}
                onChange={(e) => setCurrentUserId(e.target.value)}
                className="px-2.5 py-1 rounded-xl bg-white/10 text-white border border-white/20 text-xs font-semibold cursor-pointer"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id} className="text-slate-900">
                    👤 {u.name} ({u.role})
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="switch-to-manager-btn"
                onClick={() => setRolePerspective('manager')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-500/30 hover:bg-indigo-500/50 text-indigo-100 border border-indigo-400/30 text-xs font-semibold cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Chuyển sang Quản lý (PM)</span>
              </button>
            </div>
          )}
        </div>

        {/* Last Action Undo Banner (Manager only) */}
        {isManager && lastUndoItem && (
          <div
            data-testid="action-center-last-change-banner"
            className="mt-2.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 text-emerald-100">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>
                <strong>Đã áp dụng gần nhất:</strong> {lastUndoItem.description}
              </span>
            </div>
            <button
              type="button"
              onClick={handleUndo}
              className="px-2.5 py-0.5 rounded-lg bg-white text-slate-900 font-bold text-[11px] hover:bg-emerald-50 cursor-pointer"
            >
              ↶ Hoàn tác ngay
            </button>
          </div>
        )}
      </div>

      {/* Progressive Disclosure Bar: Simple Top-3 Summary vs Full Filter Bar */}
      <div className="px-4 sm:px-5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {!isManager ? (
            <span className="text-xs text-slate-600 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>
                Chế độ mô phỏng trải nghiệm <strong>Thành viên</strong> trên giao diện frontend — ẩn các công cụ điều phối lịch dự án & phân công lại của Quản lý.
              </span>
            </span>
          ) : !showAllIssues && categoryFilter === 'all' ? (
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <span className="font-bold text-indigo-950">
                🎯 3 cảnh báo quan trọng nhất
              </span>
              {hiddenIssuesCount > 0 && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-500">
                    Ẩn {hiddenIssuesCount} cảnh báo khác để giao diện gọn nhẹ
                  </span>
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  categoryFilter === 'all'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Tất cả ({allIssues.length})
              </button>

              {(
                [
                  'overdue',
                  'blocked',
                  'dependency_conflict',
                  'workload_overload',
                  'milestone_at_risk',
                ] as ActionIssueCategory[]
              ).map((cat) => {
                const cfg = ACTION_ISSUE_CATEGORY_CONFIG[cat];
                const count = categoryCounts[cat];
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`action-filter-${cat}`}
                    onClick={() => {
                      setShowAllIssues(true);
                      setCategoryFilter(cat);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer border inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{cfg.shortLabel}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                        active
                          ? 'bg-white/20 text-white'
                          : count > 0
                          ? cfg.badgeClass
                          : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {allIssues.length > 3 && (
          <button
            type="button"
            data-testid="toggle-all-issues-btn"
            onClick={() => {
              if (showAllIssues || categoryFilter !== 'all') {
                setShowAllIssues(false);
                setCategoryFilter('all');
              } else {
                setShowAllIssues(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border border-indigo-200 bg-indigo-50/80 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            {showAllIssues || categoryFilter !== 'all' ? (
              <>
                <span>Thu gọn về 3 cảnh báo quan trọng</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <span>Xem tất cả {allIssues.length} vấn đề & Bộ lọc</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        )}
      </div>

      {/* Main Content: Compact Issue Cards + Contextual Smart Impact Preview (Manager Only) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200">
        {/* LEFT COLUMN: Actionable Issues */}
        <div
          className={`${
            isManager && selectedIssue ? 'xl:col-span-5' : 'xl:col-span-12'
          } p-3.5 sm:p-4 space-y-2.5 max-h-[640px] overflow-y-auto bg-slate-50/40`}
        >
          {visibleIssues.length === 0 ? (
            <div className="p-6 text-center bg-white rounded-2xl border border-slate-200">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-1.5" />
              <p className="text-sm font-bold text-slate-800">
                {isManager
                  ? 'Không có cảnh báo nào trong nhóm này'
                  : `Hiện không có cảnh báo quá hạn hay bị chặn nào của ${currentUser.name}`}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Mọi công việc đang mở đều nằm trong tiến độ an toàn.
              </p>
            </div>
          ) : (
            <div
              className={
                isManager && selectedIssue
                  ? 'space-y-2.5'
                  : 'grid grid-cols-1 lg:grid-cols-3 gap-3'
              }
            >
              {visibleIssues.map((issue) => {
                const catCfg = ACTION_ISSUE_CATEGORY_CONFIG[issue.category];
                const sevCfg = ACTION_ISSUE_SEVERITY_CONFIG[issue.severity];
                const isSelected = isManager && selectedIssue?.id === issue.id;
                const isEvidenceExpanded = Boolean(
                  expandedEvidenceIds[issue.id]
                );
                const liveTask = tasks.find((t) => t.id === issue.taskId);

                return (
                  <div
                    key={issue.id}
                    data-testid={`action-issue-card-${issue.id}`}
                    onClick={() => handleSelectIssue(issue)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer bg-white flex flex-col justify-between gap-2.5 ${
                      isSelected
                        ? 'border-indigo-600 ring-2 ring-indigo-500/20 shadow-md'
                        : 'border-slate-200/90 hover:border-indigo-300 shadow-2xs'
                    }`}
                  >
                    <div className="space-y-1.5">
                      {/* Row 1: Compact Severity + Category + Project Code */}
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${sevCfg.badgeClass}`}
                          >
                            {sevCfg.label}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              issue.id.startsWith('issue-personal-') &&
                              liveTask &&
                              liveTask.dueDate >= DEMO_TODAY &&
                              liveTask.status !== 'blocked'
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : catCfg.badgeClass
                            }`}
                          >
                            {issue.id.startsWith('issue-personal-') &&
                            liveTask &&
                            liveTask.dueDate >= DEMO_TODAY &&
                            liveTask.status !== 'blocked'
                              ? 'Sắp đến hạn'
                              : catCfg.shortLabel}
                          </span>
                        </div>
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500"
                          title={issue.projectName}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: issue.projectColor }}
                          />
                          {issue.projectCode}
                        </span>
                      </div>

                      {/* Row 2: What happened? (Concise Headline) */}
                      <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 leading-snug line-clamp-2">
                        {issue.title}
                      </h3>

                      {/* Row 3: Main impact (1 concise sentence by default) */}
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        <strong className="text-slate-800">Ảnh hưởng:</strong>{' '}
                        {getConciseIssueImpact(issue)}
                      </p>

                      {/* Progressive Disclosure: Full Business Details, Task Codes, Evidence & Rules */}
                      {isEvidenceExpanded && (
                        <div
                          data-testid={`issue-evidence-box-${issue.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-1.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/90 text-[11px] text-slate-600 space-y-1"
                        >
                          <p>
                            <strong className="text-slate-800">
                              Chi tiết tác động dây chuyền:
                            </strong>{' '}
                            {issue.impactSummary}
                          </p>
                          <p>
                            <strong className="text-indigo-700">
                              Hướng xử lý gợi ý:
                            </strong>{' '}
                            {issue.actionHint}
                          </p>
                          <p>
                            <strong className="text-slate-800">
                              Bằng chứng dữ liệu:
                            </strong>{' '}
                            {issue.evidence}
                          </p>
                          <p>
                            <strong className="text-slate-800">
                              Quy tắc đánh giá:
                            </strong>{' '}
                            {issue.severityRule}
                          </p>
                          <div className="pt-1 flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-200/60">
                            <span>Phụ trách: {issue.assigneeName}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProjectId(issue.projectId);
                                if (issue.category === 'workload_overload') {
                                  navigate('/workload');
                                } else {
                                  setActiveProjectView('timeline');
                                  navigate('/projects');
                                }
                              }}
                              className="text-indigo-600 hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>
                                {issue.category === 'workload_overload'
                                  ? 'Mở bảng Workload'
                                  : 'Mở trên Timeline'}
                              </span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Row 4: Footer — Expand Toggle + Role-Specific Action Controls */}
                    <div
                      className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5 text-[11px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        data-testid={`toggle-issue-evidence-${issue.id}`}
                        onClick={(e) => toggleIssueEvidence(issue.id, e)}
                        className="text-slate-500 hover:text-slate-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          {isEvidenceExpanded ? 'Ẩn chi tiết' : 'Chi tiết'}
                        </span>
                        {isEvidenceExpanded ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>

                      {isManager ? (
                        <button
                          type="button"
                          data-testid={`open-resolution-${issue.id}`}
                          onClick={() => handleSelectIssue(issue)}
                          className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white'
                          }`}
                        >
                          <span>
                            {isSelected ? 'Đang xem xử lý' : 'Xem cách xử lý'}
                          </span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      ) : (
                        /* TEAM MEMBER ACTIONS: View Details, Update Status, Report Blocked (NO Manager Reschedule/Reassign) */
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`member-view-task-${issue.taskId}`}
                            onClick={() => setSelectedTaskId(issue.taskId)}
                            className="px-2 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Chi tiết</span>
                          </button>

                          {liveTask && (
                            <>
                              <select
                                aria-label={`Cập nhật trạng thái ${liveTask.code}`}
                                data-testid={`member-status-select-${issue.taskId}`}
                                value={liveTask.status}
                                onChange={(e) =>
                                  void updateTaskApi(liveTask.id, {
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
                                className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 font-semibold text-[11px] cursor-pointer"
                              >
                                {(
                                  [
                                    'todo',
                                    'in_progress',
                                    'review',
                                    'blocked',
                                    'completed',
                                  ] as TaskStatus[]
                                ).map((st) => (
                                  <option key={st} value={st}>
                                    {TASK_STATUS_CONFIG[st].label}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                data-testid={`member-report-blocked-${issue.taskId}`}
                                onClick={() =>
                                  void updateTaskApi(liveTask.id, {
                                    status:
                                      liveTask.status === 'blocked'
                                        ? 'in_progress'
                                        : 'blocked',
                                  }).catch((err) =>
                                    addToast({
                                      title: 'Cập nhật trạng thái thất bại',
                                      description:
                                        err instanceof Error ? err.message : 'Không thể cập nhật.',
                                      type: 'error',
                                    })
                                  )
                                }
                                className={`px-2 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer border ${
                                  liveTask.status === 'blocked'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                }`}
                              >
                                <Ban className="w-3 h-3" />
                                <span>
                                  {liveTask.status === 'blocked'
                                    ? 'Gỡ bị chặn'
                                    : 'Báo bị chặn'}
                                </span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Contextual Smart Impact Preview & Resolution Panel (MANAGER ONLY) */}
        {isManager && selectedIssue && targetTask && targetProject && (
          <div
            data-testid="smart-impact-preview-panel"
            className="xl:col-span-7 p-4 sm:p-5 bg-white space-y-3.5 animate-in fade-in duration-150"
          >
            {/* Panel Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                    Xem trước Tác động (Chưa lưu thay đổi)
                  </span>
                  <span className="text-xs font-mono font-semibold text-slate-500">
                    [{targetProject.code}] {targetProject.name}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Xử lý: [{targetTask.code}] {targetTask.title}
                </h3>
                <p className="text-xs text-slate-600">
                  {selectedIssue.impactSummary}
                </p>
              </div>

              <button
                type="button"
                data-testid="close-impact-preview-btn"
                onClick={handleCancelPreview}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                title="Đóng bảng xem trước"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Resolution Option Switcher: Option A (Reschedule) vs Option B (Reassign) */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                data-testid="tab-option-reschedule"
                onClick={() => setActiveTab('reschedule')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'reschedule'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarClock className="w-4 h-4" />
                <span>Phương án A: Điều chỉnh Lịch trình</span>
              </button>

              <button
                type="button"
                data-testid="tab-option-reassign"
                onClick={() => setActiveTab('reassign')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'reassign'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>Phương án B: Chuyển Người phụ trách</span>
              </button>
            </div>

            {/* =========================================================
                OPTION A: RESCHEDULE IMPACT PREVIEW (2-Tier Progressive Disclosure)
               ========================================================= */}
            {activeTab === 'reschedule' && reschedulePreview && (
              <div className="space-y-3.5">
                {/* TIER 1: Quick Scenario Presets + Before/After Comparison + Key Impact */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      Chọn kịch bản dời lịch nhanh:
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="preset-reschedule-from-today"
                        onClick={() => applyReschedulePreset('from_today')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          activePresetLabel === 'from_today'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Từ ngày tham chiếu ({formatDateVN(DEMO_TODAY, 'dd/MM')}, giữ thời lượng)
                      </button>
                      <button
                        type="button"
                        data-testid="preset-reschedule-extend-5d"
                        onClick={() => applyReschedulePreset('extend_5d')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          activePresetLabel === 'extend_5d'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Gia hạn ngắn (+3 ngày)
                      </button>
                      <button
                        type="button"
                        data-testid="preset-reschedule-shift-3d"
                        onClick={() => applyReschedulePreset('shift_3d')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          activePresetLabel === 'shift_3d'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Lùi toàn bộ +3 ngày
                      </button>
                    </div>
                  </div>

                  {targetTask.status === 'blocked' && (
                    <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={unblockTargetTask}
                        onChange={(e) => setUnblockTargetTask(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>
                        Đồng thời gỡ trạng thái <strong>Bị chặn</strong> →{' '}
                        <strong>Đang thực hiện</strong> cho [{targetTask.code}]
                      </span>
                    </label>
                  )}
                </div>

                {/* TIER 1: Before vs After Comparison + Key Impact Summary */}
                <div className="p-3.5 rounded-2xl border border-indigo-200 bg-indigo-50/40 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                        So sánh Trước & Sau ([{targetTask.code}])
                      </span>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs font-mono">
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-500 line-through">
                          {formatDateVN(reschedulePreview.originalStartDate)} –{' '}
                          {formatDateVN(reschedulePreview.originalDueDate)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                        <span
                          data-testid="preview-effective-dates"
                          className="px-2.5 py-0.5 rounded bg-indigo-600 text-white font-bold"
                        >
                          {formatDateVN(reschedulePreview.effectiveStartDate)} –{' '}
                          {formatDateVN(reschedulePreview.effectiveDueDate)}
                        </span>
                        <span className="text-indigo-700 font-bold">
                          ({reschedulePreview.deltaDays >= 0 ? '+' : ''}
                          {reschedulePreview.deltaDays} ngày)
                        </span>
                      </div>
                    </div>

                    <div className="text-xs font-semibold text-slate-700 bg-white px-3 py-1.5 rounded-xl border border-indigo-100">
                      <GitBranch className="w-3.5 h-3.5 text-indigo-600 inline mr-1" />
                      {reschedulePreview.dependentChanges.length > 0 ? (
                        <span>
                          Tự động dời theo:{' '}
                          <strong>
                            {reschedulePreview.dependentChanges.length} việc phía sau
                          </strong>
                        </span>
                      ) : (
                        <span>Không làm trễ việc phía sau</span>
                      )}
                    </div>
                  </div>

                  {/* Milestone Key Impact Summary (Tier 1) */}
                  {reschedulePreview.milestoneImpacts.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 pt-2 border-t border-indigo-200/60">
                      {reschedulePreview.milestoneImpacts.map((ms) => (
                        <div
                          key={ms.milestoneId}
                          data-testid={`milestone-impact-${ms.milestoneCode}`}
                          className={`p-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                            ms.isShifted
                              ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                              : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <Flag className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                            <span className="font-bold">
                              Cột mốc [{ms.milestoneCode}] {ms.milestoneTitle}:
                            </span>
                          </div>
                          <div className="font-mono text-xs font-bold shrink-0">
                            {ms.isShifted ? (
                              <span className="px-2 py-0.5 rounded bg-amber-200/80 text-amber-950">
                                {formatDateVN(ms.oldDueDate)} →{' '}
                                {formatDateVN(ms.newDueDate)} (+{ms.deltaDays}N)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                Giữ nguyên {formatDateVN(ms.newDueDate)}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Unresolved Constraints / Honest Blocker Warning (Tier 1) */}
                {reschedulePreview.unresolvedConstraints.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1 text-xs text-amber-900">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Lưu ý quan trọng trước khi áp dụng:</span>
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                      {reschedulePreview.unresolvedConstraints.map((msg, i) => (
                        <li key={i}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* TIER 2 TOGGLE: Expandable Deep Details (Dependent Table + Custom Date Inputs) */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    data-testid="toggle-deep-impact-details"
                    onClick={() =>
                      setShowDeepImpactDetails((prev) => !prev)
                    }
                    className="w-full px-3.5 py-2 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <span>
                      Chi tiết chuyên sâu: Bảng lịch dây chuyền (
                      {reschedulePreview.dependentChanges.length} việc) & Tùy chỉnh ngày cụ thể
                    </span>
                    {showDeepImpactDetails ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>

                  {showDeepImpactDetails && (
                    <div className="p-3.5 bg-white space-y-3 border-t border-slate-200">
                      {/* Custom Date Inputs */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Ngày bắt đầu đề xuất
                          </label>
                          <input
                            type="date"
                            aria-label="Ngày bắt đầu đề xuất"
                            value={proposedStartDate}
                            onChange={(e) => {
                              setActivePresetLabel('custom');
                              setProposedStartDate(e.target.value);
                              if (e.target.value > proposedDueDate) {
                                setProposedDueDate(e.target.value);
                              }
                            }}
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono font-semibold text-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Hạn hoàn thành đề xuất
                          </label>
                          <input
                            type="date"
                            aria-label="Hạn hoàn thành đề xuất"
                            value={proposedDueDate}
                            min={proposedStartDate}
                            onChange={(e) => {
                              setActivePresetLabel('custom');
                              setProposedDueDate(e.target.value);
                            }}
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono font-semibold text-slate-800"
                          />
                        </div>
                      </div>

                      {/* Full Dependent Tasks Table */}
                      {reschedulePreview.dependentChanges.length === 0 ? (
                        <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600">
                          Khoảng dời lịch này nằm trong khoảng đệm cho phép — không làm xê dịch ngày của các công việc phụ thuộc phía sau.
                        </div>
                      ) : (
                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                                <th className="py-2 px-3">Hạng mục phụ thuộc</th>
                                <th className="py-2 px-3">Lịch hiện tại</th>
                                <th className="py-2 px-3">Lịch mới dự kiến</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {reschedulePreview.dependentChanges.map((ch) => (
                                <tr
                                  key={ch.taskId}
                                  className="hover:bg-slate-50/80"
                                >
                                  <td className="py-2 px-3">
                                    <div className="font-semibold text-slate-900">
                                      <span className="font-mono text-indigo-600 mr-1">
                                        [{ch.taskCode}]
                                      </span>
                                      {ch.taskTitle}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      {ch.reason}
                                    </div>
                                  </td>
                                  <td className="py-2 px-3 font-mono text-[11px] text-slate-400 line-through whitespace-nowrap">
                                    {formatDateVN(ch.oldStartDate, 'dd/MM')} –{' '}
                                    {formatDateVN(ch.oldDueDate, 'dd/MM/yyyy')}
                                  </td>
                                  <td className="py-2 px-3 font-mono text-[11px] font-bold text-indigo-700 whitespace-nowrap">
                                    {formatDateVN(ch.newStartDate, 'dd/MM')} –{' '}
                                    {formatDateVN(ch.newDueDate, 'dd/MM/yyyy')}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Confirm / Cancel Transactional Footer (Always Visible in Tier 1) */}
                <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedTaskId(targetTask.id)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Mở chi tiết công việc
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="cancel-reschedule-preview-btn"
                      onClick={handleCancelPreview}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Hủy xem trước
                    </button>
                    <button
                      type="button"
                      data-testid="confirm-reschedule-preview-btn"
                      onClick={handleConfirmReschedule}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Xác nhận & Áp dụng (
                        {reschedulePreview.schedulePreview.changes.length} việc)
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* =========================================================
                OPTION B: REASSIGN IMPACT PREVIEW (2-Tier Progressive Disclosure)
               ========================================================= */}
            {activeTab === 'reassign' && (
              <div className="space-y-3.5">
                {/* Member Selector */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    Chọn thành viên nhận bàn giao [{targetTask.code}] (
                    {targetTask.estimatedHours}h ước tính):
                  </label>
                  <select
                    aria-label="Chọn nhân sự điều phối lại"
                    data-testid="reassign-member-select"
                    value={proposedAssigneeId}
                    onChange={(e) => setProposedAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900"
                  >
                    {users
                      .filter((u) => u.id !== targetTask.assigneeId)
                      .map((u) => {
                        const isProjMember = targetProject.memberIds.includes(
                          u.id
                        );
                        const preview = computeActionReassignPreview(
                          users,
                          projects,
                          tasks,
                          targetTask.id,
                          u.id
                        );
                        const p = preview?.proposedAssignee;
                        return (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.role}){' '}
                            {isProjMember
                              ? '• Thành viên dự án'
                              : '• Hỗ trợ liên dự án'}{' '}
                            {p
                              ? `— Tải tuần: ${p.currentPlannedHours}h → ${p.projectedPlannedHours}h/${p.capacityHours}h (${p.projectedUtilizationPercent}%)`
                              : ''}
                          </option>
                        );
                      })}
                  </select>
                </div>

                {/* Before / After Capacity Comparison Cards */}
                {reassignPreview && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Current Assignee Card */}
                      <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Người phụ trách hiện tại (Trước)
                        </span>
                        {reassignPreview.currentAssignee ? (
                          <>
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                user={reassignPreview.currentAssignee.user}
                                size="sm"
                              />
                              <div>
                                <p className="text-xs font-bold text-slate-900">
                                  {reassignPreview.currentAssignee.user.name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {reassignPreview.currentAssignee.user.role}
                                </p>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-mono">
                              <span
                                className={
                                  reassignPreview.currentAssignee.wasOverloaded
                                    ? 'text-rose-600 font-bold line-through'
                                    : 'text-slate-500 line-through'
                                }
                              >
                                {
                                  reassignPreview.currentAssignee
                                    .currentPlannedHours
                                }
                                h/
                                {reassignPreview.currentAssignee.capacityHours}h (
                                {
                                  reassignPreview.currentAssignee
                                    .currentUtilizationPercent
                                }
                                %)
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                              <span
                                data-testid="reassign-current-projected"
                                className={`px-2 py-0.5 rounded font-bold ${
                                  reassignPreview.currentAssignee
                                    .willBeOverloaded
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                {
                                  reassignPreview.currentAssignee
                                    .projectedPlannedHours
                                }
                                h/
                                {reassignPreview.currentAssignee.capacityHours}h (
                                {
                                  reassignPreview.currentAssignee
                                    .projectedUtilizationPercent
                                }
                                %)
                              </span>
                            </div>
                          </>
                        ) : (
                          <p className="text-xs text-slate-500 py-2">
                            Chưa có người phụ trách (Unassigned)
                          </p>
                        )}
                      </div>

                      {/* Proposed Assignee Card */}
                      <div className="p-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          Người nhận bàn giao (Sau)
                        </span>
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            user={reassignPreview.proposedAssignee.user}
                            size="sm"
                          />
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {reassignPreview.proposedAssignee.user.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {reassignPreview.proposedAssignee.user.role}
                            </p>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-indigo-200/60 flex items-center justify-between text-xs font-mono">
                          <span className="text-slate-500 line-through">
                            {
                              reassignPreview.proposedAssignee
                                .currentPlannedHours
                            }
                            h/{reassignPreview.proposedAssignee.capacityHours}h (
                            {
                              reassignPreview.proposedAssignee
                                .currentUtilizationPercent
                            }
                            %)
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                          <span
                            data-testid="reassign-proposed-projected"
                            className={`px-2 py-0.5 rounded font-bold ${
                              reassignPreview.proposedAssignee.willBeOverloaded
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {
                              reassignPreview.proposedAssignee
                                .projectedPlannedHours
                            }
                            h/{reassignPreview.proposedAssignee.capacityHours}h (
                            {
                              reassignPreview.proposedAssignee
                                .projectedUtilizationPercent
                            }
                            %)
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Capacity Status Summary (Tier 1) */}
                    {reassignPreview.capacityWarning ? (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800">
                        <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{reassignPreview.capacityWarning}</span>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          Tải nguồn lực tuần của{' '}
                          <strong>
                            {reassignPreview.proposedAssignee.user.name}
                          </strong>{' '}
                          sau khi nhận thêm{' '}
                          <strong>
                            +{reassignPreview.taskWeeklyHoursInCurrentWeek}h
                          </strong>{' '}
                          vẫn nằm trong ngưỡng an toàn (
                          {reassignPreview.proposedAssignee.projectedPlannedHours}
                          h/{reassignPreview.proposedAssignee.capacityHours}h).
                        </span>
                      </div>
                    )}

                    {/* Cross-project member notice when assigning to someone not yet in project.memberIds */}
                    {!reassignPreview.isEligibleProjectMember && (
                      <div
                        data-testid="cross-project-member-notice"
                        className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-[11px] text-amber-900"
                      >
                        <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Hỗ trợ liên dự án:</strong>{' '}
                          {reassignPreview.proposedAssignee.user.name} hiện chưa nằm trong danh sách thành viên dự án [{targetProject.code}]. Khi xác nhận, hệ thống sẽ tự động thêm thành viên này vào dự án (và tự động khôi phục nguyên trạng nếu bạn Hoàn tác).
                        </span>
                      </div>
                    )}

                    {/* Tier 2 Expandable Note for Reassign */}
                    <details className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] text-slate-600">
                      <summary className="font-semibold text-slate-700 cursor-pointer">
                        Chi tiết quy tắc tính tải tuần & bảo toàn lịch trình
                      </summary>
                      <p className="mt-1.5 leading-relaxed">
                        Việc chuyển giao người phụ trách giúp cân bằng lại định mức giờ làm việc trong tuần tham chiếu; hệ thống giữ nguyên ngày bắt đầu/kết thúc hiện tại của công việc và không tự ý giả định nhân sự mới sẽ hoàn thành nhanh hơn nếu chưa cập nhật ước tính mới.
                      </p>
                    </details>

                    {/* Confirm / Cancel Footer */}
                    <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('/workload')}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer inline-flex items-center gap-1"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Xem toàn bộ bảng Workload</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid="cancel-reassign-preview-btn"
                          onClick={handleCancelPreview}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          Hủy xem trước
                        </button>
                        <button
                          type="button"
                          data-testid="confirm-reassign-preview-btn"
                          onClick={handleConfirmReassign}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            Xác nhận Bàn giao cho{' '}
                            {reassignPreview.proposedAssignee.user.name}
                          </span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
