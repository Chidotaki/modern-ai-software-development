import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isWeekend,
  parseISO,
  startOfWeek,
} from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  ActionCenterIssue,
  ActionIssueCategory,
  ActionIssueSeverity,
  ActionReassignPreview,
  ActionReschedulePreview,
  MemberAllocationComparison,
  MilestoneImpactItem,
  Project,
  ProjectHealth,
  ProjectStatus,
  ScheduleChangeItem,
  ScheduleConflictPreview,
  Task,
  TaskPriority,
  TaskStatus,
  User,
} from '../models/types';

// Fixed demo & regression-test reference date (canonical demo dataset spans 2026-10 to 2026-12)
export const DEMO_TODAY = '2026-11-07';

// Actual runtime local calendar date (YYYY-MM-DD), separated from the fixed demo/test anchor
export function getRuntimeCalendarDate(now = new Date()): string {
  return format(now, 'yyyy-MM-dd');
}

export const TASK_STATUS_CONFIG: Record<
  TaskStatus,
  { label: string; badgeClass: string; dotClass: string; barColor: string }
> = {
  todo: {
    label: 'Cần làm',
    badgeClass: 'bg-ledger-subtle text-[#2c383d] border-ledger-hairline',
    dotClass: 'bg-[#526066]',
    barColor: '#526066',
  },
  in_progress: {
    label: 'Đang thực hiện',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-500',
    barColor: '#3b82f6',
  },
  review: {
    label: 'Chờ duyệt',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    dotClass: 'bg-violet-500',
    barColor: '#8b5cf6',
  },
  blocked: {
    label: 'Bị chặn',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
    barColor: '#f43f5e',
  },
  completed: {
    label: 'Hoàn thành',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    barColor: '#10b981',
  },
  cancelled: {
    label: 'Đã hủy',
    badgeClass: 'bg-ledger-subtle text-ledger-muted border-ledger-hairline line-through',
    dotClass: 'bg-ledger-muted',
    barColor: '#94a3b8',
  },
};

export const TASK_PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; badgeClass: string; textClass: string }
> = {
  low: {
    label: 'Thấp',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    textClass: 'text-slate-500',
  },
  medium: {
    label: 'Trung bình',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    textClass: 'text-sky-600',
  },
  high: {
    label: 'Cao',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    textClass: 'text-amber-600',
  },
  urgent: {
    label: 'Khẩn cấp',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    textClass: 'text-rose-600',
  },
};

export const PROJECT_STATUS_CONFIG: Record<
  ProjectStatus,
  { label: string; badgeClass: string }
> = {
  planning: {
    label: 'Đang lập kế hoạch',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  active: {
    label: 'Đang triển khai',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  on_hold: {
    label: 'Tạm dừng',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  completed: {
    label: 'Đã hoàn thành',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export const PROJECT_HEALTH_CONFIG: Record<
  ProjectHealth,
  { label: string; badgeClass: string; dotClass: string }
> = {
  on_track: {
    label: 'Đúng tiến độ',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  at_risk: {
    label: 'Có rủi ro',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  off_track: {
    label: 'Chậm tiến độ',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
  },
};

export function formatDateVN(dateStr: string, pattern = 'dd/MM/yyyy'): string {
  try {
    return format(parseISO(dateStr), pattern, { locale: vi });
  } catch {
    return dateStr;
  }
}

/**
 * Returns tasks used for metrics calculations.
 * Rule (Section 11):
 * - Avoid counting parent tasks twice when subtasks exist.
 * - Exclude milestones from effort/task-count denominator (milestones are tracked as milestones).
 */
export function getCalculableWorkTasks(tasks: Task[]): Task[] {
  const parentIdsWithChildren = new Set<string>();
  for (const t of tasks) {
    if (t.parentId) {
      parentIdsWithChildren.add(t.parentId);
    }
  }
  return tasks.filter((t) => !t.isMilestone && !parentIdsWithChildren.has(t.id));
}

export function isTaskOverdue(task: Task, today = DEMO_TODAY): boolean {
  if (task.status === 'completed' || task.status === 'cancelled') return false;
  return task.dueDate < today;
}

/** Date-only deadlines include today and the next seven calendar days. */
export function isTaskDueSoon(task: Task, today = DEMO_TODAY): boolean {
  if (task.status === 'completed' || task.status === 'cancelled') return false;
  const daysLeft = differenceInCalendarDays(parseISO(task.dueDate), parseISO(today));
  return daysLeft >= 0 && daysLeft <= 7;
}

export interface ProjectMetrics {
  projectId: string;
  totalTasks: number;           // Excludes cancelled & parent containers
  completedTasks: number;
  inProgressTasks: number;
  reviewTasks: number;
  todoTasks: number;
  blockedTasks: number;
  cancelledTasks: number;
  overdueTasks: number;
  unassignedTasks: number;
  completionRatio: number;      // % of completed / non-cancelled tasks
  weightedProgress: number;     // % weighted by estimatedHours
  totalEstimatedHours: number;
  remainingEstimatedHours: number;
  completedHours: number;
  milestonesTotal: number;
  milestonesCompleted: number;
  computedHealth: ProjectHealth;
}

export function calculateProjectMetrics(
  project: Project,
  allTasks: Task[],
  today = DEMO_TODAY
): ProjectMetrics {
  const projectTasks = allTasks.filter((t) => t.projectId === project.id);
  const milestones = projectTasks.filter((t) => t.isMilestone && t.status !== 'cancelled');
  const workTasks = getCalculableWorkTasks(projectTasks);

  const cancelledTasks = workTasks.filter((t) => t.status === 'cancelled').length;
  const activeDenominatorTasks = workTasks.filter((t) => t.status !== 'cancelled');

  const totalTasks = activeDenominatorTasks.length;
  const completedTasks = activeDenominatorTasks.filter((t) => t.status === 'completed').length;
  const inProgressTasks = activeDenominatorTasks.filter((t) => t.status === 'in_progress').length;
  const reviewTasks = activeDenominatorTasks.filter((t) => t.status === 'review').length;
  const todoTasks = activeDenominatorTasks.filter((t) => t.status === 'todo').length;
  const blockedTasks = activeDenominatorTasks.filter((t) => t.status === 'blocked').length;

  const overdueTasks = activeDenominatorTasks.filter((t) => isTaskOverdue(t, today)).length;
  const unassignedTasks = activeDenominatorTasks.filter(
    (t) => !t.assigneeId && t.status !== 'completed'
  ).length;

  const completionRatio = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  let totalEstimatedHours = 0;
  let weightedDoneHours = 0;
  let remainingEstimatedHours = 0;
  let completedHours = 0;

  for (const t of activeDenominatorTasks) {
    const hrs = Math.max(0, t.estimatedHours || 0);
    totalEstimatedHours += hrs;
    const effectiveProgress = t.status === 'completed' ? 100 : t.progress;
    weightedDoneHours += (hrs * effectiveProgress) / 100;
    if (t.status === 'completed') {
      completedHours += hrs;
    } else {
      // Documented Remaining-Effort Rule: Unfinished tasks contribute their scheduled hours until completed
      remainingEstimatedHours += hrs;
    }
  }

  const weightedProgress =
    totalEstimatedHours > 0
      ? Math.round((weightedDoneHours / totalEstimatedHours) * 100)
      : completionRatio;

  let computedHealth: ProjectHealth = 'on_track';
  if (project.status === 'completed') {
    computedHealth = 'on_track';
  } else if (overdueTasks >= 2 || blockedTasks >= 2) {
    computedHealth = 'off_track';
  } else if (overdueTasks >= 1 || blockedTasks >= 1) {
    computedHealth = 'at_risk';
  }

  return {
    projectId: project.id,
    totalTasks,
    completedTasks,
    inProgressTasks,
    reviewTasks,
    todoTasks,
    blockedTasks,
    cancelledTasks,
    overdueTasks,
    unassignedTasks,
    completionRatio,
    weightedProgress,
    totalEstimatedHours,
    remainingEstimatedHours,
    completedHours,
    milestonesTotal: milestones.length,
    milestonesCompleted: milestones.filter((m) => m.status === 'completed').length,
    computedHealth,
  };
}

/**
 * Compute parent task rollup progress & dates for display in hierarchical views
 */
export function getParentTaskRollup(parentTask: Task, allProjectTasks: Task[]) {
  const children = allProjectTasks.filter(
    (t) => t.parentId === parentTask.id && t.status !== 'cancelled'
  );
  if (children.length === 0) {
    return {
      hasChildren: false,
      childCount: 0,
      completedChildCount: 0,
      progress: parentTask.status === 'completed' ? 100 : parentTask.progress,
      estimatedHours: parentTask.estimatedHours,
    };
  }
  const completedChildCount = children.filter((c) => c.status === 'completed').length;
  const totalHrs = children.reduce((acc, c) => acc + (c.estimatedHours || 0), 0);
  const progress = Math.round(
    children.reduce(
      (acc, c) => acc + (c.status === 'completed' ? 100 : c.progress),
      0
    ) / children.length
  );
  return {
    hasChildren: true,
    childCount: children.length,
    completedChildCount,
    progress,
    estimatedHours: totalHrs || parentTask.estimatedHours,
  };
}

/**
 * Collects `rootTaskId` and all of its descendants recursively across any nesting depth
 * (children, grandchildren, great-grandchildren, etc.).
 * Prevents P0-03 (orphan descendants on delete).
 */
export function getTaskAndAllDescendantIds(
  tasks: Task[],
  rootTaskId: string
): Set<string> {
  const removedIds = new Set<string>([rootTaskId]);
  const queue: string[] = [rootTaskId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    for (const t of tasks) {
      if (t.parentId === currentId && !removedIds.has(t.id)) {
        removedIds.add(t.id);
        queue.push(t.id);
      }
    }
  }

  return removedIds;
}

/**
 * Prevent circular dependencies: checks if adding `candidatePredecessorId` as a predecessor
 * of `taskId` would create a cycle in the dependency graph.
 */
export function wouldCreateDependencyCycle(
  tasks: Task[],
  taskId: string,
  candidatePredecessorId: string
): boolean {
  if (taskId === candidatePredecessorId) return true;
  const taskMap = new Map<string, Task>(tasks.map((t) => [t.id, t]));

  // Check if `taskId` is already an ancestor (predecessor) of `candidatePredecessorId`
  const visited = new Set<string>();
  const stack = [candidatePredecessorId];

  while (stack.length > 0) {
    const currentId = stack.pop()!;
    if (currentId === taskId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const currentTask = taskMap.get(currentId);
    if (currentTask) {
      for (const predId of currentTask.predecessorIds) {
        if (!visited.has(predId)) {
          stack.push(predId);
        }
      }
    }
  }
  return false;
}

export interface PredecessorConstraintEvaluation {
  hasPredecessorViolation: boolean;
  minRequiredStartDate: string | null;
  controllingPredecessor: Task | null;
  requestedStartDate: string;
  requestedDueDate: string;
  validStartDate: string;
  validDueDate: string;
  reason: string | null;
}

/**
 * Shared Finish-to-Start (FS) validation layer used across all schedule entry points:
 * Quick Add, Task Detail Form, Gantt Drag/Resize, Direct Store Updates, and Dependency Creation.
 * Rule: If a task has predecessors in the same project, its startDate must be >= max(predecessor.dueDate) + 1 day.
 */
export function evaluatePredecessorConstraints(
  projectTasks: Task[],
  predecessorIds: string[],
  requestedStartDate: string,
  requestedDueDate: string,
  isMilestone = false
): PredecessorConstraintEvaluation {
  const safeStart = requestedStartDate || DEMO_TODAY;
  const safeRawDue = requestedDueDate || safeStart;
  const normalizedDueDate = isMilestone
    ? safeStart
    : safeRawDue >= safeStart
    ? safeRawDue
    : safeStart;

  const validPreds = projectTasks.filter((t) => predecessorIds.includes(t.id));
  if (validPreds.length === 0) {
    return {
      hasPredecessorViolation: false,
      minRequiredStartDate: null,
      controllingPredecessor: null,
      requestedStartDate: safeStart,
      requestedDueDate: normalizedDueDate,
      validStartDate: safeStart,
      validDueDate: normalizedDueDate,
      reason: null,
    };
  }

  const sortedPreds = [...validPreds].sort((a, b) =>
    b.dueDate.localeCompare(a.dueDate)
  );
  const controllingPredecessor = sortedPreds[0];
  const minRequiredStartDate = format(
    addDays(parseISO(controllingPredecessor.dueDate), 1),
    'yyyy-MM-dd'
  );

  if (safeStart < minRequiredStartDate) {
    const durationDays = isMilestone
      ? 0
      : Math.max(
          0,
          differenceInCalendarDays(
            parseISO(normalizedDueDate),
            parseISO(safeStart)
          )
        );
    const validStartDate = minRequiredStartDate;
    const validDueDate = format(
      addDays(parseISO(validStartDate), durationDays),
      'yyyy-MM-dd'
    );
    const reason = `Vi phạm ràng buộc Hoàn thành-Bắt đầu (FS): Công việc tiền nhiệm [${
      controllingPredecessor.code
    }] "${controllingPredecessor.title}" hoàn thành ngày ${formatDateVN(
      controllingPredecessor.dueDate
    )}, nên ngày bắt đầu sớm nhất hợp lệ là ${formatDateVN(
      minRequiredStartDate
    )}.`;

    return {
      hasPredecessorViolation: true,
      minRequiredStartDate,
      controllingPredecessor,
      requestedStartDate: safeStart,
      requestedDueDate: normalizedDueDate,
      validStartDate,
      validDueDate,
      reason,
    };
  }

  return {
    hasPredecessorViolation: false,
    minRequiredStartDate,
    controllingPredecessor,
    requestedStartDate: safeStart,
    requestedDueDate: normalizedDueDate,
    validStartDate: safeStart,
    validDueDate: normalizedDueDate,
    reason: null,
  };
}

/**
 * Generates a monotonically increasing, collision-free task code per project.
 * Prevents duplicate codes when tasks are deleted and new tasks are added afterward.
 */
export function generateUniqueTaskCode(
  projectCode: string | undefined,
  projectTasks: Task[],
  lastSequenceNumber = 0
): { code: string; sequenceNumber: number } {
  const prefix = (projectCode?.split('-')[0] || 'TSK').trim().toUpperCase();
  const existingCodes = new Set(
    projectTasks.map((t) => t.code.trim().toUpperCase())
  );

  let maxExistingNumericSuffix = 0;
  for (const t of projectTasks) {
    // Match codes like WEB-219 or WEB-102.1 -> extract main number 219 / 102
    const match = t.code.trim().match(/^[A-Z0-9]+-(\d+)(?:\.\d+)?$/i);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxExistingNumericSuffix) {
        maxExistingNumericSuffix = parsed;
      }
    }
  }

  const baselineCount = 200 + projectTasks.length;
  let nextNum =
    Math.max(baselineCount, maxExistingNumericSuffix, lastSequenceNumber) + 1;

  while (existingCodes.has(`${prefix}-${nextNum}`)) {
    nextNum += 1;
  }

  return {
    code: `${prefix}-${nextNum}`,
    sequenceNumber: nextNum,
  };
}

/**
 * Given a proposed date change on `triggerTaskId`, validate both:
 * 1. Upstream predecessors of `triggerTaskId` (Finish-to-Start: startDate >= max(predecessor.dueDate) + 1 day)
 * 2. Downstream dependents of `triggerTaskId` (within the same project)
 * and generate a preview of the valid schedule adjustments.
 */
export function computeScheduleConflictPreview(
  tasks: Task[],
  triggerTaskId: string,
  newStartDate: string,
  newDueDate: string
): ScheduleConflictPreview {
  const taskMap = new Map<string, Task>(tasks.map((t) => [t.id, { ...t }]));
  const triggerTask = taskMap.get(triggerTaskId);
  if (!triggerTask) {
    return { triggerTaskId, triggerTaskTitle: '', changes: [] };
  }

  const projectTasks = tasks.filter((t) => t.projectId === triggerTask.projectId);

  // 1. Validate upstream predecessors of triggerTask
  const predCheck = evaluatePredecessorConstraints(
    projectTasks,
    triggerTask.predecessorIds,
    newStartDate,
    newDueDate,
    triggerTask.isMilestone
  );

  const effectiveStartDate = predCheck.validStartDate;
  const effectiveDueDate = predCheck.validDueDate;

  const changes: ScheduleChangeItem[] = [
    {
      taskId: triggerTask.id,
      taskTitle: triggerTask.title,
      taskCode: triggerTask.code,
      oldStartDate: triggerTask.startDate,
      oldDueDate: triggerTask.dueDate,
      newStartDate: effectiveStartDate,
      newDueDate: effectiveDueDate,
      requestedStartDate: predCheck.requestedStartDate,
      requestedDueDate: predCheck.requestedDueDate,
      isDirectTarget: true,
      reason:
        predCheck.reason || 'Thay đổi lịch trực tiếp trên Timeline / Biểu mẫu',
    },
  ];

  // Update trigger task in working map
  const updatedDates = new Map<string, { startDate: string; dueDate: string }>();
  updatedDates.set(triggerTaskId, {
    startDate: effectiveStartDate,
    dueDate: effectiveDueDate,
  });

  // 2. BFS propagation for Finish-to-Start dependents within the same project
  const queue: string[] = [triggerTaskId];
  const processed = new Set<string>();

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const currentTask = taskMap.get(currentId)!;

    // Find all tasks in the same project that have `currentId` in their `predecessorIds`
    const dependents = projectTasks.filter((t) =>
      t.predecessorIds.includes(currentId)
    );

    for (const dep of dependents) {
      const existingDepDates = updatedDates.get(dep.id) || {
        startDate: dep.startDate,
        dueDate: dep.dueDate,
      };

      // Finish-to-Start rule across ALL predecessors of `dep` in the project
      let latestPredDue = '';
      let latestPredTask: Task = currentTask;
      for (const pid of dep.predecessorIds) {
        const pTask = taskMap.get(pid);
        if (!pTask || pTask.projectId !== dep.projectId) continue;
        const pDue = updatedDates.get(pid)?.dueDate || pTask.dueDate;
        if (!latestPredDue || pDue > latestPredDue) {
          latestPredDue = pDue;
          latestPredTask = pTask;
        }
      }

      if (!latestPredDue) continue;

      const minRequiredStart = format(
        addDays(parseISO(latestPredDue), 1),
        'yyyy-MM-dd'
      );

      if (existingDepDates.startDate < minRequiredStart) {
        const durationDays = dep.isMilestone
          ? 0
          : Math.max(
              0,
              differenceInCalendarDays(
                parseISO(existingDepDates.dueDate),
                parseISO(existingDepDates.startDate)
              )
            );
        const proposedStart = minRequiredStart;
        const proposedDue = format(
          addDays(parseISO(proposedStart), durationDays),
          'yyyy-MM-dd'
        );

        updatedDates.set(dep.id, {
          startDate: proposedStart,
          dueDate: proposedDue,
        });

        const existingChangeIdx = changes.findIndex((c) => c.taskId === dep.id);
        const changeItem: ScheduleChangeItem = {
          taskId: dep.id,
          taskTitle: dep.title,
          taskCode: dep.code,
          oldStartDate: dep.startDate,
          oldDueDate: dep.dueDate,
          newStartDate: proposedStart,
          newDueDate: proposedDue,
          isDirectTarget: false,
          reason: `Phụ thuộc hoàn thành-bắt đầu (FS) vào [${latestPredTask.code}] "${latestPredTask.title}"`,
        };

        if (existingChangeIdx >= 0) {
          changes[existingChangeIdx] = changeItem;
        } else {
          changes.push(changeItem);
        }

        if (!processed.has(dep.id)) {
          processed.add(dep.id);
          queue.push(dep.id);
        }
      }
    }
  }

  return {
    triggerTaskId,
    triggerTaskTitle: triggerTask.title,
    changes,
    hasPredecessorViolation: predCheck.hasPredecessorViolation,
    predecessorViolationMessage: predCheck.reason || undefined,
    minRequiredStartDate: predCheck.minRequiredStartDate || undefined,
    requestedStartDate: predCheck.requestedStartDate,
    requestedDueDate: predCheck.requestedDueDate,
    controllingPredecessorCode: predCheck.controllingPredecessor?.code,
    controllingPredecessorTitle: predCheck.controllingPredecessor?.title,
    controllingPredecessorDueDate: predCheck.controllingPredecessor?.dueDate,
  };
}

/**
 * WORKLOAD & CAPACITY ENGINE
 * Documented Rule (Section 9 & Section 11):
 * - Only non-completed, non-cancelled calculable work tasks consume remaining planned capacity.
 * - A task's estimatedHours are distributed evenly across working days (Mon–Fri) between startDate and dueDate.
 * - If a task is scheduled solely on weekend days, its hours are distributed across its scheduled calendar days.
 */
export interface TaskWeeklyAllocation {
  task: Task;
  projectName: string;
  projectColor: string;
  weeklyHours: number;
  totalTaskHours: number;
}

export interface MemberWeeklyWorkload {
  user: User;
  capacityHours: number;
  plannedHours: number;
  utilizationPercent: number;
  isOverloaded: boolean;
  overloadHours: number;
  availableHours: number;
  allocations: TaskWeeklyAllocation[];
  dailyHours: { date: string; dayLabel: string; hours: number }[];
}

export function getWorkingDaysInRange(startStr: string, endStr: string): string[] {
  try {
    const start = parseISO(startStr);
    const end = parseISO(endStr);
    if (isAfter(start, end)) return [startStr];
    const allDays = eachDayOfInterval({ start, end });
    const workDays = allDays.filter((d) => !isWeekend(d));
    const targetDays = workDays.length > 0 ? workDays : allDays;
    return targetDays.map((d) => format(d, 'yyyy-MM-dd'));
  } catch {
    return [startStr];
  }
}

export function getWeekDateRange(referenceDateStr = DEMO_TODAY) {
  const ref = parseISO(referenceDateStr);
  const start = startOfWeek(ref, { weekStartsOn: 1 }); // Monday
  const end = endOfWeek(ref, { weekStartsOn: 1 });     // Sunday
  const days = eachDayOfInterval({ start, end });
  return {
    weekStart: format(start, 'yyyy-MM-dd'),
    weekEnd: format(end, 'yyyy-MM-dd'),
    weekLabel: `${format(start, 'dd/MM')} – ${format(end, 'dd/MM/yyyy')}`,
    days: days.map((d) => ({
      date: format(d, 'yyyy-MM-dd'),
      dayLabel: format(d, 'EEE dd/MM', { locale: vi }),
      shortLabel: format(d, 'EEEEEE', { locale: vi }),
      isWeekend: isWeekend(d),
    })),
  };
}

export function calculateTeamWeeklyWorkload(
  users: User[],
  projects: Project[],
  allTasks: Task[],
  weekReferenceDate = DEMO_TODAY,
  projectFilterId = 'all'
): {
  weekInfo: ReturnType<typeof getWeekDateRange>;
  memberWorkloads: MemberWeeklyWorkload[];
  unassignedTasks: Task[];
} {
  const weekInfo = getWeekDateRange(weekReferenceDate);
  const weekDaySet = new Set(weekInfo.days.map((d) => d.date));
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  const filteredTasks =
    projectFilterId === 'all'
      ? allTasks
      : allTasks.filter((t) => t.projectId === projectFilterId);

  const calculableTasks = getCalculableWorkTasks(filteredTasks).filter(
    (t) => t.status !== 'completed' && t.status !== 'cancelled'
  );

  // Unassigned active tasks
  const unassignedTasks = calculableTasks.filter((t) => !t.assigneeId);

  const memberWorkloads: MemberWeeklyWorkload[] = users.map((user) => {
    const userTasks = calculableTasks.filter((t) => t.assigneeId === user.id);
    const dailyMap = new Map<string, number>();
    weekInfo.days.forEach((d) => dailyMap.set(d.date, 0));

    const allocations: TaskWeeklyAllocation[] = [];
    let totalPlannedHours = 0;

    for (const task of userTasks) {
      const workDays = getWorkingDaysInRange(task.startDate, task.dueDate);
      const hoursPerDay = workDays.length > 0 ? task.estimatedHours / workDays.length : 0;

      let taskWeekHours = 0;
      for (const wd of workDays) {
        if (weekDaySet.has(wd)) {
          taskWeekHours += hoursPerDay;
          dailyMap.set(wd, (dailyMap.get(wd) || 0) + hoursPerDay);
        }
      }

      const roundedTaskWeekHours = Math.round(taskWeekHours * 10) / 10;
      if (roundedTaskWeekHours > 0) {
        const proj = projectMap.get(task.projectId);
        allocations.push({
          task,
          projectName: proj?.name || 'Dự án',
          projectColor: proj?.color || '#6366f1',
          weeklyHours: roundedTaskWeekHours,
          totalTaskHours: task.estimatedHours,
        });
        totalPlannedHours += roundedTaskWeekHours;
      }
    }

    const plannedHours = Math.round(totalPlannedHours * 10) / 10;
    const capacityHours = user.weeklyCapacityHours;
    const utilizationPercent =
      capacityHours > 0 ? Math.round((plannedHours / capacityHours) * 100) : 0;
    const isOverloaded = plannedHours > capacityHours;
    const overloadHours = isOverloaded
      ? Math.round((plannedHours - capacityHours) * 10) / 10
      : 0;
    const availableHours = !isOverloaded
      ? Math.round((capacityHours - plannedHours) * 10) / 10
      : 0;

    return {
      user,
      capacityHours,
      plannedHours,
      utilizationPercent,
      isOverloaded,
      overloadHours,
      availableHours,
      allocations: allocations.sort((a, b) => b.weeklyHours - a.weeklyHours),
      dailyHours: weekInfo.days.map((d) => ({
        date: d.date,
        dayLabel: d.dayLabel,
        hours: Math.round((dailyMap.get(d.date) || 0) * 10) / 10,
      })),
    };
  });

  return {
    weekInfo,
    memberWorkloads,
    unassignedTasks,
  };
}

/**
 * ACTION CENTER & SMART IMPACT PREVIEW ENGINE
 * Deterministic business rules for Guided Project Management:
 * 1. Detect problems (overdue, blocked, dependency_conflict, workload_overload, milestone_at_risk)
 * 2. Understand impact (downstream dependents, milestones, weekly capacity)
 * 3. Preview solutions (Reschedule / Reassign) without mutating persistent state
 */

export const ACTION_ISSUE_CATEGORY_CONFIG: Record<
  ActionIssueCategory,
  { label: string; shortLabel: string; badgeClass: string; iconColor: string }
> = {
  due_soon: {
    label: 'Công việc sắp đến hạn',
    shortLabel: 'Sắp đến hạn',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    iconColor: 'text-sky-600',
  },
  overdue: {
    label: 'Công việc quá hạn',
    shortLabel: 'Quá hạn',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    iconColor: 'text-rose-600',
  },
  blocked: {
    label: 'Công việc bị chặn',
    shortLabel: 'Bị chặn',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    iconColor: 'text-amber-600',
  },
  dependency_conflict: {
    label: 'Chờ công việc trước hoàn thành',
    shortLabel: 'Chờ việc trước',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    iconColor: 'text-purple-600',
  },
  workload_overload: {
    label: 'Quá tải nguồn lực tuần',
    shortLabel: 'Quá tải tuần',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    iconColor: 'text-orange-600',
  },
  milestone_at_risk: {
    label: 'Cột mốc có nguy cơ trễ',
    shortLabel: 'Rủi ro cột mốc',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    iconColor: 'text-indigo-600',
  },
};

export const ACTION_ISSUE_SEVERITY_CONFIG: Record<
  ActionIssueSeverity,
  { label: string; badgeClass: string; order: number }
> = {
  critical: {
    label: 'Nghiêm trọng',
    badgeClass: 'bg-rose-600 text-white border-rose-600',
    order: 1,
  },
  high: {
    label: 'Ưu tiên cao',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    order: 2,
  },
  medium: {
    label: 'Cần chú ý',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    order: 3,
  },
};

/**
 * Traverses downstream Finish-to-Start dependents within the same project via BFS.
 */
export function getDownstreamDependents(
  projectTasks: Task[],
  rootTaskId: string
): { dependents: Task[]; milestones: Task[] } {
  const visited = new Set<string>([rootTaskId]);
  const queue: string[] = [rootTaskId];
  const dependents: Task[] = [];
  const milestones: Task[] = [];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    for (const t of projectTasks) {
      if (
        t.status !== 'cancelled' &&
        t.predecessorIds.includes(currentId) &&
        !visited.has(t.id)
      ) {
        visited.add(t.id);
        queue.push(t.id);
        if (t.isMilestone) {
          milestones.push(t);
        } else {
          dependents.push(t);
        }
      }
    }
  }

  return { dependents, milestones };
}

/**
 * Traverses upstream Finish-to-Start predecessors within the same project via BFS.
 */
export function getUpstreamPredecessors(
  projectTasks: Task[],
  rootTaskId: string
): Task[] {
  const taskMap = new Map(projectTasks.map((t) => [t.id, t]));
  const root = taskMap.get(rootTaskId);
  if (!root) return [];

  const visited = new Set<string>([rootTaskId]);
  const queue: string[] = [...root.predecessorIds];
  const upstream: Task[] = [];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const t = taskMap.get(currentId);
    if (t && t.status !== 'cancelled') {
      upstream.push(t);
      for (const pid of t.predecessorIds) {
        if (!visited.has(pid)) {
          queue.push(pid);
        }
      }
    }
  }

  return upstream;
}

/**
 * Deterministic Action Center Issue Detection Engine.
 * Categories:
 * 1. `overdue`: Non-blocked active work tasks with `dueDate < today`.
 * 2. `blocked`: Active tasks with `status === 'blocked'` (includes overdue escalation evidence if past dueDate, avoiding duplicate task alerts between `overdue` and `blocked`).
 * 3. `dependency_conflict`: Active non-blocked tasks where a predecessor violates FS (`startDate <= pred.dueDate`) OR an overdue unfinished predecessor creates an imminent FS collision (`pred.dueDate < today && task.startDate <= today + 2 days`).
 * 4. `workload_overload`: Team members whose planned weekly hours exceed `weeklyCapacityHours` in the reference week.
 * 5. `milestone_at_risk`: Uncompleted milestones whose upstream dependency chain has overdue/blocked bottlenecks or compressed buffer (<= 3 days).
 */
export function detectActionCenterIssues(
  projects: Project[],
  allTasks: Task[],
  users: User[],
  today = DEMO_TODAY,
  projectFilterId = 'all'
): ActionCenterIssue[] {
  const issues: ActionCenterIssue[] = [];
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const scopedProjects =
    projectFilterId === 'all'
      ? projects
      : projects.filter((p) => p.id === projectFilterId);

  for (const project of scopedProjects) {
    const projectTasks = allTasks.filter(
      (t) => t.projectId === project.id && t.status !== 'cancelled'
    );
    const workTasks = getCalculableWorkTasks(projectTasks);
    const taskMap = new Map(projectTasks.map((t) => [t.id, t]));
    const emittedPrimaryTaskIds = new Set<string>();

    // 1. OVERDUE TASKS (active non-blocked work tasks with dueDate < today)
    for (const task of workTasks) {
      if (task.status === 'completed' || task.status === 'blocked') continue;
      if (!isTaskOverdue(task, today)) continue;
      emittedPrimaryTaskIds.add(task.id);

      const overdueDays = Math.max(
        1,
        differenceInCalendarDays(parseISO(today), parseISO(task.dueDate))
      );
      const { dependents, milestones } = getDownstreamDependents(
        projectTasks,
        task.id
      );
      const assignee = task.assigneeId ? userMap.get(task.assigneeId) : null;
      const primaryMilestone = milestones[0];

      const isCritical =
        dependents.length > 0 ||
        milestones.length > 0 ||
        task.priority === 'urgent';
      const severity: ActionIssueSeverity = isCritical
        ? 'critical'
        : overdueDays >= 3 || task.priority === 'high'
        ? 'high'
        : 'medium';

      const severityRule = isCritical
        ? `Nghiêm trọng: Quá hạn ${overdueDays} ngày và làm tắc nghẽn ${dependents.length} công việc phụ thuộc${
            primaryMilestone ? ` cùng cột mốc [${primaryMilestone.code}]` : ''
          }.`
        : `Ưu tiên cao: Đã quá hạn ${overdueDays} ngày so với mốc chuẩn (${formatDateVN(
            today
          )}).`;

      issues.push({
        id: `issue-overdue-${task.id}`,
        category: 'overdue',
        severity,
        severityRule,
        title: `[${task.code}] Quá hạn ${overdueDays} ngày: ${task.title}`,
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        projectColor: project.color,
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        milestoneId: primaryMilestone?.id,
        milestoneCode: primaryMilestone?.code,
        milestoneTitle: primaryMilestone?.title,
        milestoneDueDate: primaryMilestone?.dueDate,
        assigneeId: task.assigneeId,
        assigneeName: assignee?.name || 'Chưa phân công',
        evidence: `Hạn hoàn thành ${formatDateVN(
          task.dueDate
        )} (trễ ${overdueDays} ngày so với ${formatDateVN(
          today
        )}), tiến độ hiện tại ${task.progress}%.`,
        impactSummary:
          dependents.length > 0 || milestones.length > 0
            ? `Làm chậm ${dependents.length} công việc phía sau (${dependents
                .map((d) => d.code)
                .join(', ')})${
                primaryMilestone
                  ? ` và có nguy cơ làm trễ cột mốc [${primaryMilestone.code}] (${formatDateVN(
                      primaryMilestone.dueDate
                    )})`
                  : ''
              }.`
            : 'Chưa có công việc phía sau bị chặn, nhưng đang làm giảm sức khỏe tiến độ dự án.',
        actionHint:
          'Dời lịch từ ngày tham chiếu để cập nhật các việc phía sau, hoặc chuyển người hỗ trợ.',
        AffectedDependentsCount: dependents.length,
        affectedMilestoneIds: milestones.map((m) => m.id),
        recommendedActions: ['reschedule', 'reassign'],
        defaultResolutionTab: 'reschedule',
      });
    }

    // 2. BLOCKED TASKS (active tasks with status === 'blocked')
    for (const task of workTasks) {
      if (task.status !== 'blocked') continue;
      emittedPrimaryTaskIds.add(task.id);

      const isAlsoOverdue = task.dueDate < today;
      const overdueDays = isAlsoOverdue
        ? Math.max(
            1,
            differenceInCalendarDays(parseISO(today), parseISO(task.dueDate))
          )
        : 0;
      const { dependents, milestones } = getDownstreamDependents(
        projectTasks,
        task.id
      );
      const assignee = task.assigneeId ? userMap.get(task.assigneeId) : null;
      const primaryMilestone = milestones[0];
      const latestComment =
        task.comments.length > 0
          ? task.comments[task.comments.length - 1].text
          : null;

      const isCritical =
        isAlsoOverdue || dependents.length >= 2 || milestones.length > 0;
      const severity: ActionIssueSeverity = isCritical
        ? 'critical'
        : dependents.length >= 1 || task.priority === 'urgent'
        ? 'high'
        : 'medium';

      const severityRule = isAlsoOverdue
        ? `Nghiêm trọng: Đang bị chặn VÀ đã quá hạn ${overdueDays} ngày (hạn ${formatDateVN(
            task.dueDate
          )}).`
        : isCritical
        ? `Nghiêm trọng: Điểm nghẽn chặn đường găng của ${dependents.length} công việc và ${milestones.length} cột mốc.`
        : 'Ưu tiên cao: Công việc đang ở trạng thái Bị chặn cần tháo gỡ.';

      issues.push({
        id: `issue-blocked-${task.id}`,
        category: 'blocked',
        severity,
        severityRule,
        title: `[${task.code}] Đang bị chặn${
          isAlsoOverdue ? ` & Quá hạn ${overdueDays} ngày` : ''
        }: ${task.title}`,
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        projectColor: project.color,
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        milestoneId: primaryMilestone?.id,
        milestoneCode: primaryMilestone?.code,
        milestoneTitle: primaryMilestone?.title,
        milestoneDueDate: primaryMilestone?.dueDate,
        assigneeId: task.assigneeId,
        assigneeName: assignee?.name || 'Chưa phân công',
        evidence: `${
          isAlsoOverdue
            ? `Quá hạn ${overdueDays} ngày (hạn ${formatDateVN(task.dueDate)}). `
            : `Lịch dự kiến ${formatDateVN(task.startDate)} – ${formatDateVN(
                task.dueDate
              )}. `
        }${
          latestComment
            ? `Ghi chú điểm nghẽn: "${latestComment}"`
            : 'Trạng thái công việc đang đánh dấu Bị chặn.'
        }`,
        impactSummary:
          dependents.length > 0 || milestones.length > 0
            ? `Chặn trực tiếp ${dependents.length} công việc tiếp theo (${dependents
                .map((d) => d.code)
                .join(', ')})${
                primaryMilestone
                  ? ` và cột mốc [${primaryMilestone.code}]`
                  : ''
              }.`
            : 'Cần tháo gỡ vướng mắc hoặc điều chỉnh lịch để tránh trễ giai đoạn.',
        actionHint:
          'Tháo gỡ vướng mắc rồi dời lịch thực tế, hoặc phân công người xử lý điểm nghẽn.',
        AffectedDependentsCount: dependents.length,
        affectedMilestoneIds: milestones.map((m) => m.id),
        recommendedActions: ['reschedule', 'reassign'],
        defaultResolutionTab: 'reschedule',
      });
    }

    // 3. DEPENDENCY CONFLICTS (FS violation with unfinished predecessor or imminent chain collision from overdue predecessors)
    const twoDaysAfterToday = format(addDays(parseISO(today), 2), 'yyyy-MM-dd');
    for (const task of workTasks) {
      if (
        task.status === 'completed' ||
        task.predecessorIds.length === 0 ||
        emittedPrimaryTaskIds.has(task.id)
      )
        continue;

      const unfinishedPredecessorIds = task.predecessorIds.filter((pid) => {
        const p = taskMap.get(pid);
        return p && p.status !== 'completed' && p.status !== 'cancelled';
      });
      if (unfinishedPredecessorIds.length === 0) continue;

      const predEval = evaluatePredecessorConstraints(
        projectTasks,
        unfinishedPredecessorIds,
        task.startDate,
        task.dueDate,
        task.isMilestone
      );

      // Find unfinished overdue predecessors pushing against this task's start window
      const overdueUnfinishedPreds = task.predecessorIds
        .map((pid) => taskMap.get(pid))
        .filter(
          (p): p is Task =>
            Boolean(p) &&
            p!.status !== 'completed' &&
            p!.status !== 'cancelled' &&
            p!.dueDate < today
        );

      const hasDirectFsViolation = predEval.hasPredecessorViolation;
      const hasImminentChainCollision =
        !hasDirectFsViolation &&
        task.status !== 'blocked' &&
        overdueUnfinishedPreds.length > 0 &&
        task.startDate <= twoDaysAfterToday;

      if (!hasDirectFsViolation && !hasImminentChainCollision) continue;

      const { dependents, milestones } = getDownstreamDependents(
        projectTasks,
        task.id
      );
      const assignee = task.assigneeId ? userMap.get(task.assigneeId) : null;
      const primaryMilestone = milestones[0];
      const bottleneckPred =
        predEval.controllingPredecessor || overdueUnfinishedPreds[0];

      // For resolution, if the conflict is caused by an overdue predecessor, allow rescheduling the task (or predecessor)
      const severity: ActionIssueSeverity =
        hasDirectFsViolation || milestones.length > 0 ? 'critical' : 'high';
      const severityRule = hasDirectFsViolation
        ? `Nghiêm trọng (Quy tắc FS): Ngày bắt đầu (${formatDateVN(
            task.startDate
          )}) sớm hơn hoặc trùng ngày kết thúc của tiền nhiệm [${
            bottleneckPred?.code
          }] (${formatDateVN(bottleneckPred?.dueDate || '')}).`
        : `Ưu tiên cao (Quy tắc FS): Công việc dự kiến bắt đầu ngày ${formatDateVN(
            task.startDate
          )} nhưng ${overdueUnfinishedPreds.length} công việc tiền nhiệm (${overdueUnfinishedPreds
            .map((p) => `[${p.code}]`)
            .join(', ')}) đã quá hạn và chưa hoàn tất.`;

      issues.push({
        id: `issue-dep-conflict-${task.id}`,
        category: 'dependency_conflict',
        severity,
        severityRule,
        title: `[${task.code}] Cần chờ ${
          hasDirectFsViolation
            ? `[${bottleneckPred?.code}]`
            : overdueUnfinishedPreds.map((p) => `[${p.code}]`).join(', ')
        } hoàn thành: ${task.title}`,
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        projectColor: project.color,
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        milestoneId: primaryMilestone?.id,
        milestoneCode: primaryMilestone?.code,
        milestoneTitle: primaryMilestone?.title,
        milestoneDueDate: primaryMilestone?.dueDate,
        assigneeId: task.assigneeId,
        assigneeName: assignee?.name || 'Chưa phân công',
        evidence: hasDirectFsViolation
          ? predEval.reason || 'Vi phạm phụ thuộc Hoàn thành - Bắt đầu (FS).'
          : `[${task.code}] xếp lịch bắt đầu ${formatDateVN(
              task.startDate
            )}, nhưng tiền nhiệm ${overdueUnfinishedPreds
              .map(
                (p) =>
                  `[${p.code}] "${p.title}" (hạn ${formatDateVN(
                    p.dueDate
                  )}, tiến độ ${p.progress}%)`
              )
              .join(' & ')} chưa hoàn thành (ràng buộc Finish-to-Start).`,
        impactSummary: `Chưa thể bắt đầu [${
          task.code
        }] vào ngày ${formatDateVN(
          task.startDate
        )} vì việc trước chưa xong; kéo theo ${
          dependents.length > 0
            ? `${dependents.length} việc tiếp theo (${dependents
                .map((d) => d.code)
                .join(', ')})`
            : 'lịch của công việc này bị đẩy lùi'
        }${
          primaryMilestone
            ? ` và ảnh hưởng tới cột mốc [${primaryMilestone.code}]`
            : ''
        }.`,
        actionHint:
          'Lùi lịch bắt đầu sau khi việc trước hoàn tất, hoặc tăng người hỗ trợ.',
        AffectedDependentsCount: dependents.length,
        affectedMilestoneIds: milestones.map((m) => m.id),
        recommendedActions: ['reschedule', 'reassign'],
        defaultResolutionTab: 'reschedule',
      });
    }

    // 5. MILESTONES POTENTIALLY AFFECTED BY SCHEDULE CHANGES (milestone_at_risk)
    const milestones = projectTasks.filter(
      (t) => t.isMilestone && t.status !== 'completed'
    );
    for (const ms of milestones) {
      const upstreamTasks = getUpstreamPredecessors(projectTasks, ms.id);
      const overdueUpstream = upstreamTasks.filter((u) =>
        isTaskOverdue(u, today)
      );
      const blockedUpstream = upstreamTasks.filter(
        (u) => u.status === 'blocked'
      );

      // Compute current buffer between latest direct predecessor due date and milestone date
      const directPreds = ms.predecessorIds
        .map((pid) => taskMap.get(pid))
        .filter((p): p is Task => Boolean(p));
      const maxPredDue =
        directPreds.length > 0
          ? [...directPreds].sort((a, b) =>
              b.dueDate.localeCompare(a.dueDate)
            )[0].dueDate
          : ms.startDate;
      const bufferDays = differenceInCalendarDays(
        parseISO(ms.dueDate),
        parseISO(maxPredDue)
      );

      const isMilestoneOverdue = ms.dueDate < today;
      const hasRisk =
        isMilestoneOverdue ||
        overdueUpstream.length > 0 ||
        blockedUpstream.length > 0 ||
        bufferDays <= 2;

      if (!hasRisk) continue;

      // Primary actionable task to resolve the milestone risk:
      // Prefer the earliest overdue or blocked upstream task; fallback to direct predecessor or milestone itself
      const bottleneckTask =
        overdueUpstream[0] ||
        blockedUpstream[0] ||
        directPreds[0] ||
        ms;

      const { dependents: bnDependents, milestones: bnMilestones } =
        getDownstreamDependents(projectTasks, bottleneckTask.id);
      const assignee = bottleneckTask.assigneeId
        ? userMap.get(bottleneckTask.assigneeId)
        : null;

      const severity: ActionIssueSeverity =
        isMilestoneOverdue ||
        (overdueUpstream.length > 0 && blockedUpstream.length > 0) ||
        bufferDays <= 0
          ? 'critical'
          : 'high';

      const severityRule =
        overdueUpstream.length > 0 || blockedUpstream.length > 0
          ? `Rủi ro cột mốc: Chuỗi đường găng dẫn tới [${ms.code}] có ${overdueUpstream.length} việc quá hạn và ${blockedUpstream.length} việc bị chặn (khoảng đệm hiện tại: ${bufferDays} ngày).`
          : `Rủi ro cột mốc: Khoảng đệm tiến độ trước cột mốc [${ms.code}] chỉ còn ${bufferDays} ngày.`;

      issues.push({
        id: `issue-milestone-${ms.id}`,
        category: 'milestone_at_risk',
        severity,
        severityRule,
        title: `[${ms.code}] Nguy cơ trễ cột mốc (${formatDateVN(
          ms.dueDate
        )}): ${ms.title}`,
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        projectColor: project.color,
        taskId: bottleneckTask.id,
        taskCode: bottleneckTask.code,
        taskTitle: bottleneckTask.title,
        milestoneId: ms.id,
        milestoneCode: ms.code,
        milestoneTitle: ms.title,
        milestoneDueDate: ms.dueDate,
        assigneeId: bottleneckTask.assigneeId,
        assigneeName: assignee?.name || 'Chưa phân công',
        evidence: `Cột mốc [${ms.code}] ấn định ngày ${formatDateVN(
          ms.dueDate
        )}, nhưng chuỗi công việc tiền nhiệm đang có ${
          overdueUpstream.length > 0
            ? `việc quá hạn (${overdueUpstream.map((t) => `[${t.code}]`).join(', ')})`
            : ''
        }${
          overdueUpstream.length > 0 && blockedUpstream.length > 0 ? ' và ' : ''
        }${
          blockedUpstream.length > 0
            ? `việc bị chặn (${blockedUpstream.map((t) => `[${t.code}]`).join(', ')})`
            : ''
        }.`,
        impactSummary: `Việc [${bottleneckTask.code}] đang trễ làm co hẹp thời gian chuẩn bị của ${bnDependents.length} việc tiếp theo và đe dọa hạn cột mốc [${
          ms.code
        }] (${formatDateVN(ms.dueDate)}).`,
        actionHint:
          'Xem trước kịch bản dời lịch hoặc bổ sung người phụ trách cho việc đang nghẽn.',
        AffectedDependentsCount: bnDependents.length,
        affectedMilestoneIds:
          bnMilestones.length > 0 ? bnMilestones.map((m) => m.id) : [ms.id],
        recommendedActions: ['reschedule', 'reassign'],
        defaultResolutionTab: 'reschedule',
      });
    }
  }

  // 4. WEEKLY WORKLOAD OVER-ALLOCATION (workload_overload)
  const { weekInfo, memberWorkloads } = calculateTeamWeeklyWorkload(
    users,
    projects,
    allTasks,
    today,
    'all'
  );

  for (const mw of memberWorkloads) {
    if (!mw.isOverloaded) continue;

    // Filter allocations to scoped project if projectFilterId !== 'all'
    const scopedAllocations =
      projectFilterId === 'all'
        ? mw.allocations
        : mw.allocations.filter((a) => a.task.projectId === projectFilterId);

    if (scopedAllocations.length === 0) continue;

    const primaryAllocation = scopedAllocations[0]; // Highest weekly hours task in scope
    const primaryTask = primaryAllocation.task;
    const proj = projectMap.get(primaryTask.projectId) || projects[0];
    const { dependents, milestones } = getDownstreamDependents(
      allTasks.filter((t) => t.projectId === proj.id),
      primaryTask.id
    );

    const severity: ActionIssueSeverity =
      mw.utilizationPercent >= 120 || mw.overloadHours >= 8
        ? 'critical'
        : 'high';

    issues.push({
      id: `issue-workload-${mw.user.id}`,
      category: 'workload_overload',
      severity,
      severityRule: `Định mức tuần (${weekInfo.weekLabel}): Tải kế hoạch ${mw.plannedHours}h / ${mw.capacityHours}h (${mw.utilizationPercent}%, vượt ${mw.overloadHours}h).`,
      title: `Quá tải nguồn lực: ${mw.user.name} (${mw.plannedHours}h/${mw.capacityHours}h tuần này)`,
      projectId: proj.id,
      projectCode: proj.code,
      projectName: proj.name,
      projectColor: proj.color,
      taskId: primaryTask.id,
      taskCode: primaryTask.code,
      taskTitle: primaryTask.title,
      milestoneId: milestones[0]?.id,
      milestoneCode: milestones[0]?.code,
      milestoneTitle: milestones[0]?.title,
      milestoneDueDate: milestones[0]?.dueDate,
      assigneeId: mw.user.id,
      assigneeName: mw.user.name,
      evidence: `Trong tuần ${weekInfo.weekLabel}, ${mw.user.name} đang gánh ${
        mw.allocations.length
      } công việc đồng thời (${mw.allocations
        .map((a) => `[${a.task.code}] ${a.weeklyHours}h`)
        .join(' + ')} = ${mw.plannedHours}h / định mức ${mw.capacityHours}h).`,
      impactSummary: `Nguy cơ chậm tiến độ tại [${primaryTask.code}] "${primaryTask.title}" (${primaryAllocation.weeklyHours}h/tuần) do vượt định mức ${mw.overloadHours}h.`,
      actionHint:
        'Chuyển bớt công việc sang thành viên còn trống giờ tuần này, hoặc giãn lịch.',
      AffectedDependentsCount: dependents.length,
      affectedMilestoneIds: milestones.map((m) => m.id),
      recommendedActions: ['reassign', 'reschedule'],
      defaultResolutionTab: 'reassign',
    });
  }

  // Sort deterministically: critical -> high -> medium, then by category priority
  const categoryOrder: Record<ActionIssueCategory, number> = {
    due_soon: 6,
    overdue: 1,
    blocked: 2,
    dependency_conflict: 3,
    workload_overload: 4,
    milestone_at_risk: 5,
  };

  return issues.sort((a, b) => {
    const sevDiff =
      ACTION_ISSUE_SEVERITY_CONFIG[a.severity].order -
      ACTION_ISSUE_SEVERITY_CONFIG[b.severity].order;
    if (sevDiff !== 0) return sevDiff;
    return categoryOrder[a.category] - categoryOrder[b.category];
  });
}

/**
 * Returns a concise 1-line impact headline for the default collapsed Action Center card
 * ("Simple by Default: What happened -> Main impact -> Action button"), while full
 * technical codes, evidence, and rules remain in the expandable detail section.
 */
export function getConciseIssueImpact(issue: ActionCenterIssue): string {
  const depCount = issue.AffectedDependentsCount;
  const hasMilestone = Boolean(issue.milestoneCode);

  if (issue.category === 'due_soon') {
    if (depCount > 0) {
      return `Hạn hoàn thành cận kề; có ${depCount} việc tiếp theo đang chờ kết quả.`;
    }
    return 'Hạn hoàn thành cận kề trong tuần này, cần ưu tiên hoàn tất.';
  }

  if (issue.category === 'overdue') {
    if (depCount > 0 && hasMilestone) {
      return `Làm chậm ${depCount} việc tiếp theo và ảnh hưởng cột mốc ${
        issue.milestoneDueDate ? `(${formatDateVN(issue.milestoneDueDate, 'dd/MM')})` : ''
      }.`;
    }
    if (depCount > 0) {
      return `Làm chậm ${depCount} công việc phụ thuộc phía sau.`;
    }
    return 'Đang trễ hạn hoàn thành, ảnh hưởng trực tiếp tiến độ dự án.';
  }

  if (issue.category === 'blocked') {
    if (depCount > 0 && hasMilestone) {
      return `Đang chặn ${depCount} việc tiếp theo và cột mốc dự án.`;
    }
    if (depCount > 0) {
      return `Đang chặn trực tiếp ${depCount} công việc tiếp theo.`;
    }
    return 'Công việc đang tạm ngưng do vướng mắc cần tháo gỡ.';
  }

  if (issue.category === 'dependency_conflict') {
    if (depCount > 0 || hasMilestone) {
      return `Chưa thể bắt đầu đúng lịch vì việc trước chưa xong; kéo lùi các việc sau.`;
    }
    return 'Chưa thể bắt đầu đúng ngày dự kiến vì công việc trước chưa hoàn tất.';
  }

  if (issue.category === 'workload_overload') {
    return `Khối lượng công việc trong tuần vượt định mức chuẩn, dễ gây chậm hạn.`;
  }

  if (issue.category === 'milestone_at_risk') {
    return `Khoảng thời gian dự phòng trước cột mốc bị thu hẹp do có việc đang trễ.`;
  }

  return issue.impactSummary;
}

/**
 * Role-Scoped Personal Alerts for Team Member Perspective (`rolePerspective === 'member'`).
 * Returns only alerts relevant to `memberId`'s assigned tasks so a Team Member
 * focuses on personal execution (view details, update status, report blocked)
 * without manager-only portfolio coordination controls.
 */
export function detectMemberPersonalIssues(
  projects: Project[],
  allTasks: Task[],
  users: User[],
  memberId: string,
  today = DEMO_TODAY,
  projectFilterId = 'all'
): ActionCenterIssue[] {
  const allDetected = detectActionCenterIssues(
    projects,
    allTasks,
    users,
    today,
    projectFilterId
  );

  // 1. Keep detected issues where this member is the assigned owner (deduplicated by taskId so the same task never appears twice in personal view)
  const personalIssues: ActionCenterIssue[] = [];
  const coveredTaskIds = new Set<string>();
  for (const iss of allDetected) {
    if (iss.assigneeId === memberId && !coveredTaskIds.has(iss.taskId)) {
      personalIssues.push(iss);
      coveredTaskIds.add(iss.taskId);
    }
  }

  // 2. Also surface any active work tasks assigned to this member that are due soon (within 7 days)
  // so the member has complete visibility of their personal actionable queue
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const member = users.find((u) => u.id === memberId);
  const workTasks = getCalculableWorkTasks(allTasks).filter(
    (t) =>
      t.assigneeId === memberId &&
      t.status !== 'completed' &&
      t.status !== 'cancelled' &&
      (projectFilterId === 'all' || t.projectId === projectFilterId)
  );

  for (const task of workTasks) {
    if (coveredTaskIds.has(task.id)) continue;
    const project = projectMap.get(task.projectId);
    if (!project) continue;

    const daysLeft = differenceInCalendarDays(
      parseISO(task.dueDate),
      parseISO(today)
    );
    if (!isTaskDueSoon(task, today)) continue;

    const projectTasks = allTasks.filter(
      (pt) => pt.projectId === project.id && pt.status !== 'cancelled'
    );
    const { dependents, milestones } = getDownstreamDependents(
      projectTasks,
      task.id
    );
    const primaryMilestone = milestones[0];

    personalIssues.push({
      id: `issue-personal-${task.id}`,
      category: 'due_soon',
      severity: daysLeft <= 1 || task.priority === 'urgent' ? 'high' : 'medium',
      severityRule:
        daysLeft <= 1
          ? `Ưu tiên cá nhân: Hạn hoàn thành vào ${formatDateVN(
              task.dueDate
            )} (còn ${Math.max(0, daysLeft)} ngày), tiến độ hiện tại ${task.progress}%.`
          : `Công việc cá nhân sắp đến hạn (${formatDateVN(task.dueDate)}).`,
      title: `Sắp đến hạn (${formatDateVN(task.dueDate, 'dd/MM')}): ${task.title}`,
      projectId: project.id,
      projectCode: project.code,
      projectName: project.name,
      projectColor: project.color,
      taskId: task.id,
      taskCode: task.code,
      taskTitle: task.title,
      milestoneId: primaryMilestone?.id,
      milestoneCode: primaryMilestone?.code,
      milestoneTitle: primaryMilestone?.title,
      milestoneDueDate: primaryMilestone?.dueDate,
      assigneeId: memberId,
      assigneeName: member?.name || 'Thành viên',
      evidence: `Mã việc [${task.code}], hạn hoàn thành ${formatDateVN(
        task.dueDate
      )}, tiến độ ${task.progress}%, ước tính ${task.estimatedHours}h.`,
      impactSummary:
        dependents.length > 0
          ? `Công việc tiếp theo đang chờ kết quả: ${dependents
              .map((d) => `[${d.code}]`)
              .join(', ')}.`
          : 'Cần hoàn thành đúng hạn để đảm bảo tiến độ giai đoạn.',
      actionHint:
        'Cập nhật trạng thái thực tế hoặc báo Bị chặn nếu phát sinh vướng mắc.',
      AffectedDependentsCount: dependents.length,
      affectedMilestoneIds: milestones.map((m) => m.id),
      recommendedActions: ['reschedule'],
      defaultResolutionTab: 'reschedule',
    });
  }

  return personalIssues;
}

/**
 * Pure Option A Preview: Computes the full impact of rescheduling `targetTaskId`
 * to `proposedStartDate .. proposedDueDate` WITHOUT mutating store state.
 */
export function computeActionReschedulePreview(
  projects: Project[],
  tasks: Task[],
  targetTaskId: string,
  proposedStartDate: string,
  proposedDueDate: string,
  options?: { unblockTargetTask?: boolean }
): ActionReschedulePreview | null {
  const targetTask = tasks.find((t) => t.id === targetTaskId);
  if (!targetTask) return null;
  const project = projects.find((p) => p.id === targetTask.projectId);
  if (!project) return null;

  const projectTasks = tasks.filter(
    (t) => t.projectId === project.id && t.status !== 'cancelled'
  );
  const taskMap = new Map(projectTasks.map((t) => [t.id, t]));

  const schedulePreview = computeScheduleConflictPreview(
    tasks,
    targetTaskId,
    proposedStartDate,
    proposedDueDate
  );

  const directChange = schedulePreview.changes[0];
  const effectiveStartDate = directChange
    ? directChange.newStartDate
    : proposedStartDate;
  const effectiveDueDate = directChange
    ? directChange.newDueDate
    : proposedDueDate;

  const deltaDays = differenceInCalendarDays(
    parseISO(effectiveDueDate),
    parseISO(targetTask.dueDate)
  );

  const dependentChanges = schedulePreview.changes.filter(
    (c) => !c.isDirectTarget
  );

  const changeMap = new Map(
    schedulePreview.changes.map((c) => [
      c.taskId,
      { startDate: c.newStartDate, dueDate: c.newDueDate },
    ])
  );

  // Evaluate impact on all downstream milestones in the project
  const { milestones: downstreamMilestones } = getDownstreamDependents(
    projectTasks,
    targetTaskId
  );
  const allRelevantMilestones =
    downstreamMilestones.length > 0
      ? downstreamMilestones
      : projectTasks.filter((t) => t.isMilestone && t.status !== 'completed');

  const milestoneImpacts: MilestoneImpactItem[] = allRelevantMilestones.map(
    (ms) => {
      const changed = changeMap.get(ms.id);
      const newMsDueDate = changed ? changed.dueDate : ms.dueDate;
      const msDelta = differenceInCalendarDays(
        parseISO(newMsDueDate),
        parseISO(ms.dueDate)
      );

      const directPreds = ms.predecessorIds
        .map((pid) => taskMap.get(pid))
        .filter((p): p is Task => Boolean(p));

      const oldLatestPredDue =
        directPreds.length > 0
          ? [...directPreds].sort((a, b) =>
              b.dueDate.localeCompare(a.dueDate)
            )[0].dueDate
          : ms.startDate;

      const newLatestPredDue =
        directPreds.length > 0
          ? [...directPreds]
              .map((p) => changeMap.get(p.id)?.dueDate || p.dueDate)
              .sort((a, b) => b.localeCompare(a))[0]
          : newMsDueDate;

      const oldBufferDays = Math.max(
        0,
        differenceInCalendarDays(
          parseISO(ms.dueDate),
          parseISO(oldLatestPredDue)
        )
      );
      const newBufferDays = Math.max(
        0,
        differenceInCalendarDays(
          parseISO(newMsDueDate),
          parseISO(newLatestPredDue)
        )
      );

      return {
        milestoneId: ms.id,
        milestoneCode: ms.code,
        milestoneTitle: ms.title,
        oldDueDate: ms.dueDate,
        newDueDate: newMsDueDate,
        deltaDays: msDelta,
        oldBufferDays,
        newBufferDays,
        isShifted: msDelta !== 0,
        exceedsProjectEndDate: newMsDueDate > project.endDate,
      };
    }
  );

  // Calculate proposed project endDate if any task/milestone exceeds current project.endDate
  let maxNewDueDate = project.endDate;
  for (const ch of schedulePreview.changes) {
    if (ch.newDueDate > maxNewDueDate) {
      maxNewDueDate = ch.newDueDate;
    }
  }

  // Unresolved scheduling constraints
  const unresolvedConstraints: string[] = [];
  if (
    schedulePreview.hasPredecessorViolation &&
    schedulePreview.predecessorViolationMessage
  ) {
    unresolvedConstraints.push(
      `${schedulePreview.predecessorViolationMessage} (Hệ thống đã tự động chuẩn hóa về ngày hợp lệ sớm nhất: ${formatDateVN(
        effectiveStartDate
      )} – ${formatDateVN(effectiveDueDate)}).`
    );
  }

  const unblockTargetTask = Boolean(options?.unblockTargetTask);
  if (targetTask.status === 'blocked' && !unblockTargetTask) {
    unresolvedConstraints.push(
      `Lưu ý: Việc dời lịch chỉ cập nhật ngày kế hoạch chứ chưa giải quyết nguyên nhân gây chặn của [${targetTask.code}]. Hãy bật tùy chọn "Đồng thời gỡ trạng thái Bị chặn" nếu vướng mắc thực tế đã được xử lý.`
    );
  }

  const blockedDownstream = dependentChanges
    .map((c) => taskMap.get(c.taskId))
    .filter((t): t is Task => Boolean(t) && t!.status === 'blocked');
  for (const bt of blockedDownstream) {
    unresolvedConstraints.push(
      `Công việc phụ thuộc [${bt.code}] "${bt.title}" đang ở trạng thái "Bị chặn" — cần tháo gỡ điểm nghẽn nghiệp vụ song song với việc cập nhật lịch.`
    );
  }

  if (maxNewDueDate > project.endDate) {
    unresolvedConstraints.push(
      `Lịch mới đẩy ngày hoàn tất vượt quá khung kết thúc dự kiến của dự án (${formatDateVN(
        project.endDate
      )} → ${formatDateVN(maxNewDueDate)}).`
    );
  }

  return {
    targetTaskId: targetTask.id,
    targetTaskCode: targetTask.code,
    targetTaskTitle: targetTask.title,
    projectId: project.id,
    projectCode: project.code,
    projectName: project.name,
    projectEndDate: project.endDate,
    proposedProjectEndDate: maxNewDueDate,
    originalStartDate: targetTask.startDate,
    originalDueDate: targetTask.dueDate,
    proposedStartDate,
    proposedDueDate,
    effectiveStartDate,
    effectiveDueDate,
    deltaDays,
    unblockTargetTask,
    schedulePreview,
    dependentChanges,
    milestoneImpacts,
    unresolvedConstraints,
  };
}

/**
 * Pure Option B Preview: Computes the weekly workload impact of reassigning `taskId`
 * to `proposedAssigneeId` WITHOUT mutating store state.
 */
export function computeActionReassignPreview(
  users: User[],
  projects: Project[],
  tasks: Task[],
  taskId: string,
  proposedAssigneeId: string,
  today = DEMO_TODAY
): ActionReassignPreview | null {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return null;
  const project = projects.find((p) => p.id === task.projectId);
  if (!project) return null;
  const proposedUser = users.find((u) => u.id === proposedAssigneeId);
  if (!proposedUser) return null;

  const beforeWorkload = calculateTeamWeeklyWorkload(
    users,
    projects,
    tasks,
    today,
    'all'
  );
  const simulatedTasks = tasks.map((t) =>
    t.id === taskId ? { ...t, assigneeId: proposedAssigneeId } : t
  );
  const afterWorkload = calculateTeamWeeklyWorkload(
    users,
    projects,
    simulatedTasks,
    today,
    'all'
  );

  const buildComparison = (userId: string): MemberAllocationComparison | null => {
    const beforeMw = beforeWorkload.memberWorkloads.find(
      (m) => m.user.id === userId
    );
    const afterMw = afterWorkload.memberWorkloads.find(
      (m) => m.user.id === userId
    );
    if (!beforeMw || !afterMw) return null;
    return {
      user: beforeMw.user,
      currentPlannedHours: beforeMw.plannedHours,
      projectedPlannedHours: afterMw.plannedHours,
      capacityHours: beforeMw.capacityHours,
      currentUtilizationPercent: beforeMw.utilizationPercent,
      projectedUtilizationPercent: afterMw.utilizationPercent,
      wasOverloaded: beforeMw.isOverloaded,
      willBeOverloaded: afterMw.isOverloaded,
      deltaHours:
        Math.round((afterMw.plannedHours - beforeMw.plannedHours) * 10) / 10,
    };
  };

  const currentAssigneeComparison = task.assigneeId
    ? buildComparison(task.assigneeId)
    : null;
  const proposedAssigneeComparison = buildComparison(proposedAssigneeId);
  if (!proposedAssigneeComparison) return null;

  // How many hours does this task contribute in the current reference week?
  const taskAllocInAfter = afterWorkload.memberWorkloads
    .find((m) => m.user.id === proposedAssigneeId)
    ?.allocations.find((a) => a.task.id === taskId);
  const taskWeeklyHoursInCurrentWeek = taskAllocInAfter
    ? taskAllocInAfter.weeklyHours
    : 0;

  let capacityWarning: string | null = null;
  if (proposedAssigneeComparison.willBeOverloaded) {
    const overBy =
      Math.round(
        (proposedAssigneeComparison.projectedPlannedHours -
          proposedAssigneeComparison.capacityHours) *
          10
      ) / 10;
    capacityWarning = `Cảnh báo định mức: Sau khi nhận thêm [${task.code}], tải tuần của ${proposedUser.name} sẽ lên tới ${proposedAssigneeComparison.projectedPlannedHours}h/${proposedAssigneeComparison.capacityHours}h (${proposedAssigneeComparison.projectedUtilizationPercent}%, vượt định mức ${overBy}h).`;
  }

  return {
    taskId: task.id,
    taskCode: task.code,
    taskTitle: task.title,
    projectId: project.id,
    projectCode: project.code,
    projectName: project.name,
    taskWeeklyHoursInCurrentWeek,
    taskTotalEstimatedHours: task.estimatedHours,
    currentAssignee: currentAssigneeComparison,
    proposedAssignee: proposedAssigneeComparison,
    capacityWarning,
    isEligibleProjectMember: project.memberIds.includes(proposedAssigneeId),
  };
}
