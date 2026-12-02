export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'blocked' | 'completed' | 'cancelled';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed';

export type ProjectHealth = 'on_track' | 'at_risk' | 'off_track';

export type RolePerspective = 'manager' | 'member';

export type TimelineScale = 'day' | 'week' | 'month';

export type ProjectViewMode = 'list' | 'board' | 'calendar' | 'timeline';

export interface User {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  avatarColor: string;
  initials: string;
  weeklyCapacityHours: number; // e.g., 40 or 32
  skills: string[];
}

export interface ProjectPhase {
  id: string;
  projectId: string;
  name: string;
  order: number;
  color: string;
}

export interface TaskComment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface Task {
  id: string;
  code: string;
  projectId: string;
  phaseId: string;
  parentId?: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  startDate: string; // YYYY-MM-DD
  dueDate: string;   // YYYY-MM-DD
  estimatedHours: number;
  progress: number;  // 0 - 100
  isMilestone?: boolean;
  predecessorIds: string[]; // Finish-to-Start dependency task IDs
  comments: TaskComment[];
  tags?: string[];
  updatedAt: string;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  description: string;
  industry: string;
  templateId: string;
  status: ProjectStatus;
  health: ProjectHealth;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  managerId: string;
  memberIds: string[];
  color: string;
  phases: ProjectPhase[];
  createdAt: string;
}

export interface TemplatePhaseBlueprint {
  name: string;
  color: string;
  tasks: {
    title: string;
    description: string;
    offsetStartDays: number;
    durationDays: number;
    estimatedHours: number;
    priority: TaskPriority;
    isMilestone?: boolean;
    dependsOnIndex?: number; // index within template tasks
    subtasks?: {
      title: string;
      offsetStartDays: number;
      durationDays: number;
      estimatedHours: number;
      priority: TaskPriority;
    }[];
  }[];
}

export interface ProjectTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  iconName: string;
  accentColor: string;
  defaultDurationDays: number;
  recommendedFor: string;
  phases: TemplatePhaseBlueprint[];
}

export interface ScheduleChangeItem {
  taskId: string;
  taskTitle: string;
  taskCode: string;
  oldStartDate: string;
  oldDueDate: string;
  newStartDate: string;
  newDueDate: string;
  requestedStartDate?: string;
  requestedDueDate?: string;
  isDirectTarget: boolean;
  reason: string;
}

export interface ScheduleConflictPreview {
  triggerTaskId: string;
  triggerTaskTitle: string;
  changes: ScheduleChangeItem[];
  pendingDependency?: {
    taskId: string;
    predecessorId: string;
  };
  hasPredecessorViolation?: boolean;
  predecessorViolationMessage?: string;
  minRequiredStartDate?: string;
  requestedStartDate?: string;
  requestedDueDate?: string;
  controllingPredecessorCode?: string;
  controllingPredecessorTitle?: string;
  controllingPredecessorDueDate?: string;
}

export interface ScheduleHistorySnapshot {
  id: string;
  description: string;
  timestamp: string;
  taskSnapshots: {
    taskId: string;
    startDate: string;
    dueDate: string;
    predecessorIds: string[];
    status?: TaskStatus;
    assigneeId?: string | null;
    progress?: number;
    updatedAt?: string;
  }[];
  projectSnapshots?: {
    projectId: string;
    endDate: string;
    memberIds?: string[];
  }[];
}

export type ActionIssueCategory =
  | 'overdue'
  | 'due_soon'
  | 'blocked'
  | 'dependency_conflict'
  | 'workload_overload'
  | 'milestone_at_risk';

export type ActionIssueSeverity = 'critical' | 'high' | 'medium';

export type ActionResolutionType = 'reschedule' | 'reassign';

export interface ActionCenterIssue {
  id: string;
  category: ActionIssueCategory;
  severity: ActionIssueSeverity;
  severityRule: string;
  title: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  projectColor: string;
  taskId: string;
  taskCode: string;
  taskTitle: string;
  milestoneId?: string;
  milestoneCode?: string;
  milestoneTitle?: string;
  milestoneDueDate?: string;
  assigneeId?: string | null;
  assigneeName?: string;
  evidence: string;
  impactSummary: string;
  actionHint: string;
  AffectedDependentsCount: number;
  affectedMilestoneIds: string[];
  recommendedActions: ActionResolutionType[];
  defaultResolutionTab: ActionResolutionType;
}

export interface MilestoneImpactItem {
  milestoneId: string;
  milestoneCode: string;
  milestoneTitle: string;
  oldDueDate: string;
  newDueDate: string;
  deltaDays: number;
  oldBufferDays: number;
  newBufferDays: number;
  isShifted: boolean;
  exceedsProjectEndDate: boolean;
}

export interface ActionReschedulePreview {
  targetTaskId: string;
  targetTaskCode: string;
  targetTaskTitle: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  projectEndDate: string;
  proposedProjectEndDate: string;
  originalStartDate: string;
  originalDueDate: string;
  proposedStartDate: string;
  proposedDueDate: string;
  effectiveStartDate: string;
  effectiveDueDate: string;
  deltaDays: number;
  unblockTargetTask: boolean;
  schedulePreview: ScheduleConflictPreview;
  dependentChanges: ScheduleChangeItem[];
  milestoneImpacts: MilestoneImpactItem[];
  unresolvedConstraints: string[];
}

export interface MemberAllocationComparison {
  user: User;
  currentPlannedHours: number;
  projectedPlannedHours: number;
  capacityHours: number;
  currentUtilizationPercent: number;
  projectedUtilizationPercent: number;
  wasOverloaded: boolean;
  willBeOverloaded: boolean;
  deltaHours: number;
}

export interface ActionReassignPreview {
  taskId: string;
  taskCode: string;
  taskTitle: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  taskWeeklyHoursInCurrentWeek: number;
  taskTotalEstimatedHours: number;
  currentAssignee: MemberAllocationComparison | null;
  proposedAssignee: MemberAllocationComparison;
  capacityWarning: string | null;
  isEligibleProjectMember: boolean;
}
