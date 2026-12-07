import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';
import { addDays, format, parseISO } from 'date-fns';
import {
  Project,
  ProjectPhase,
  ProjectStatus,
  ProjectViewMode,
  RolePerspective,
  ScheduleConflictPreview,
  ScheduleHistorySnapshot,
  Task,
  TaskComment,
  TaskPriority,
  TaskStatus,
  User,
} from '../models/types';
import { DEMO_USERS, INITIAL_PROJECTS, INITIAL_TASKS, PROJECT_TEMPLATES } from '../data/demoData';
import { projectsApi } from '../api/projects';
import {
  tasksApi,
  type BatchProjectUpdateItem,
  type BatchTaskUpdateItem,
} from '../api/tasks';
import {
  computeActionReassignPreview,
  computeActionReschedulePreview,
  computeScheduleConflictPreview,
  DEMO_TODAY,
  evaluatePredecessorConstraints,
  formatDateVN,
  generateUniqueTaskCode,
  getTaskAndAllDescendantIds,
  wouldCreateDependencyCycle,
} from '../utils/calculations';

export interface ToastNotification {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

interface CreateProjectInput {
  name: string;
  code?: string;
  description: string;
  industry: string;
  templateId: string;
  startDate: string;
  managerId: string;
  memberIds: string[];
  color: string;
}

interface QuickAddTaskInput {
  projectId: string;
  phaseId?: string;
  parentId?: string | null;
  title: string;
  assigneeId: string | null;
  dueDate: string;
  startDate?: string;
  priority?: TaskPriority;
  estimatedHours?: number;
  description?: string;
  isMilestone?: boolean;
  predecessorIds?: string[];
}

interface AppState {
  users: User[];
  projects: Project[];
  tasks: Task[];
  selectedProjectId: string;
  activeProjectView: ProjectViewMode;
  rolePerspective: RolePerspective;
  currentUserId: string;
  selectedTaskId: string | null;
  isCreateProjectModalOpen: boolean;
  preselectedTemplateId: string | null;
  scheduleConflictPreview: ScheduleConflictPreview | null;
  undoStack: ScheduleHistorySnapshot[];
  redoStack: ScheduleHistorySnapshot[];
  projectTaskSeq: Record<string, number>;
  toasts: ToastNotification[];
  sidebarCollapsed: boolean;
  globalSearchQuery: string;
  projectsLoading: boolean;
  projectsLoaded: boolean;
  projectsApiError: string | null;
  tasksLoading: boolean;
  tasksLoaded: boolean;
  tasksApiError: string | null;

  // Actions
  setSelectedProjectId: (projectId: string) => void;
  setActiveProjectView: (view: ProjectViewMode) => void;
  setRolePerspective: (role: RolePerspective) => void;
  setCurrentUserId: (userId: string) => void;
  setSelectedTaskId: (taskId: string | null) => void;
  openCreateProjectModal: (templateId?: string | null) => void;
  closeCreateProjectModal: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setGlobalSearchQuery: (q: string) => void;

  // Notifications
  addToast: (toast: Omit<ToastNotification, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Project CRUD (sync helpers kept for domain/unit tests; *Api methods are authoritative for UI)
  initializeWorkspaceFromApi: () => Promise<void>;
  loadProjectsFromApi: () => Promise<void>;
  createProjectFromTemplate: (input: CreateProjectInput) => Project;
  createProjectFromTemplateApi: (input: CreateProjectInput) => Promise<Project>;
  updateProject: (projectId: string, updates: Partial<Project>) => void;
  updateProjectApi: (projectId: string, updates: Partial<Project>) => Promise<Project>;
  deleteProject: (projectId: string) => void;
  deleteProjectApi: (projectId: string) => Promise<void>;

  // Task CRUD (sync helpers kept for domain/unit tests; *Api methods are authoritative for UI)
  loadTasksFromApi: (projectId?: string) => Promise<void>;
  quickAddTask: (input: QuickAddTaskInput) => Task;
  quickAddTaskApi: (input: QuickAddTaskInput) => Promise<Task>;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  updateTaskApi: (taskId: string, updates: Partial<Task>) => Promise<Task | null>;
  deleteTask: (taskId: string) => void;
  deleteTaskApi: (taskId: string) => Promise<void>;
  addCommentToTask: (taskId: string, text: string, userId?: string) => void;
  addCommentToTaskApi: (taskId: string, text: string, userId?: string) => Promise<TaskComment>;

  // Dependencies & Smart Timeline Scheduling
  addTaskDependency: (taskId: string, predecessorId: string) => { ok: boolean; message: string };
  addTaskDependencyApi: (taskId: string, predecessorId: string) => Promise<{ ok: boolean; message: string }>;
  removeTaskDependency: (taskId: string, predecessorId: string) => void;
  removeTaskDependencyApi: (taskId: string, predecessorId: string) => Promise<void>;
  proposeTaskScheduleChange: (
    taskId: string,
    newStartDate: string,
    newDueDate: string
  ) => {
    hasDependentsImpact: boolean;
    hasPredecessorViolation: boolean;
    preview: ScheduleConflictPreview;
  };
  proposeTaskScheduleChangeApi: (
    taskId: string,
    newStartDate: string,
    newDueDate: string
  ) => Promise<{
    hasDependentsImpact: boolean;
    hasPredecessorViolation: boolean;
    preview: ScheduleConflictPreview;
  }>;
  commitScheduleConflictPreview: () => void;
  commitScheduleConflictPreviewApi: () => Promise<void>;
  cancelScheduleConflictPreview: () => void;
  commitDirectScheduleChange: (
    taskId: string,
    newStartDate: string,
    newDueDate: string,
    description?: string
  ) => void;
  commitDirectScheduleChangeApi: (
    taskId: string,
    newStartDate: string,
    newDueDate: string,
    description?: string
  ) => Promise<void>;
  applyActionRescheduleResolution: (
    taskId: string,
    proposedStartDate: string,
    proposedDueDate: string,
    options?: {
      unblockTargetTask?: boolean;
      updateProjectEndDate?: boolean;
      description?: string;
    }
  ) => void;
  applyActionRescheduleResolutionApi: (
    taskId: string,
    proposedStartDate: string,
    proposedDueDate: string,
    options?: {
      unblockTargetTask?: boolean;
      updateProjectEndDate?: boolean;
      description?: string;
    }
  ) => Promise<void>;
  applyActionReassignResolution: (
    taskId: string,
    newAssigneeId: string,
    description?: string
  ) => void;
  applyActionReassignResolutionApi: (
    taskId: string,
    newAssigneeId: string,
    description?: string
  ) => Promise<void>;
  undoScheduleChange: () => void;
  undoScheduleChangeApi: () => Promise<void>;
  redoScheduleChange: () => void;
  redoScheduleChangeApi: () => Promise<void>;

  // Reset Demo Data
  resetDemoData: () => void;
  resetDemoDataApi: () => Promise<void>;
}

// Monotonic request tokens + global FIFO write queue to serialize all single-entity & batch mutations
let authSessionEpoch = 0;
let latestProjectsLoadSeq = 0;
let latestTasksLoadSeq = 0;
let latestBatchMutationSeq = 0;
const taskMutationSeq = new Map<string, number>();
let globalWriteQueue: Promise<unknown> = Promise.resolve();

function enqueueEntityMutation<T>(_key: string, fn: () => Promise<T>): Promise<T> {
  const capturedEpoch = authSessionEpoch;
  const next = globalWriteQueue.catch(() => undefined).then(() => {
    if (capturedEpoch !== authSessionEpoch) {
      return Promise.reject(new Error('Session changed; stale mutation aborted'));
    }
    return fn();
  });
  globalWriteQueue = next.catch(() => undefined);
  return next;
}

export function resetWorkspaceForAccountSwitch(): void {
  authSessionEpoch++;
  latestProjectsLoadSeq++;
  latestTasksLoadSeq++;
  latestBatchMutationSeq++;
  taskMutationSeq.clear();
  globalWriteQueue = Promise.resolve();

  useAppStore.setState({
    projects: [],
    tasks: [],
    selectedProjectId: '',
    selectedTaskId: null,
    scheduleConflictPreview: null,
    undoStack: [],
    redoStack: [],
    projectTaskSeq: {},
    globalSearchQuery: '',
    toasts: [],
    projectsLoaded: false,
    tasksLoaded: false,
    projectsLoading: false,
    tasksLoading: false,
    projectsApiError: null,
    tasksApiError: null,
  });

  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem('nexoflow-pm-demo-v1');
  }
}

function invalidateInFlightProjectLoad(): void {
  latestProjectsLoadSeq++;
}

function invalidateInFlightTaskLoad(): void {
  latestTasksLoadSeq++;
}

function nextTaskSeq(taskId: string): number {
  const next = (taskMutationSeq.get(taskId) ?? 0) + 1;
  taskMutationSeq.set(taskId, next);
  return next;
}

function isLatestTaskSeq(taskId: string, seq: number): boolean {
  return taskMutationSeq.get(taskId) === seq;
}

function buildQuickAddTask(
  state: Pick<AppState, 'projects' | 'tasks' | 'projectTaskSeq'>,
  input: QuickAddTaskInput
) {
  const project = state.projects.find((p) => p.id === input.projectId);
  const projectTasks = state.tasks.filter((t) => t.projectId === input.projectId);
  const defaultPhaseId =
    input.phaseId || project?.phases[0]?.id || 'ph-default';

  const lastSeq = state.projectTaskSeq[input.projectId] || 0;
  const { code, sequenceNumber } = generateUniqueTaskCode(
    project?.code,
    projectTasks,
    lastSeq
  );

  const rawDueDate =
    input.dueDate || format(addDays(parseISO(DEMO_TODAY), 4), 'yyyy-MM-dd');
  const rawStartDate =
    input.startDate ||
    (rawDueDate >= DEMO_TODAY
      ? DEMO_TODAY
      : format(addDays(parseISO(rawDueDate), -3), 'yyyy-MM-dd'));

  const validPredecessorIds = Array.from(
    new Set(
      (input.predecessorIds || []).filter((pid) =>
        projectTasks.some((pt) => pt.id === pid)
      )
    )
  );
  const validParentId =
    input.parentId && projectTasks.some((pt) => pt.id === input.parentId)
      ? input.parentId
      : null;

  const isMilestone = Boolean(input.isMilestone);
  const requestedStart = rawStartDate <= rawDueDate ? rawStartDate : rawDueDate;
  const requestedDue = isMilestone ? requestedStart : rawDueDate;

  const predCheck = evaluatePredecessorConstraints(
    projectTasks,
    validPredecessorIds,
    requestedStart,
    requestedDue,
    isMilestone
  );

  const newTask: Task = {
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    code,
    projectId: input.projectId,
    phaseId: defaultPhaseId,
    parentId: validParentId,
    title: input.title.trim(),
    description: input.description?.trim() || '',
    status: 'todo',
    priority: input.priority || 'medium',
    assigneeId: input.assigneeId,
    startDate: predCheck.validStartDate,
    dueDate: predCheck.validDueDate,
    estimatedHours: isMilestone ? 0 : input.estimatedHours ?? 12,
    progress: 0,
    isMilestone,
    predecessorIds: validPredecessorIds,
    comments: [],
    updatedAt: DEMO_TODAY,
  };

  return { newTask, sequenceNumber, predCheck };
}

function buildProjectAndTasksFromTemplate(input: CreateProjectInput) {
  const template =
    PROJECT_TEMPLATES.find((t) => t.id === input.templateId) || PROJECT_TEMPLATES[0];

  const projectId = `proj-${Date.now()}`;
  const codePrefix =
    input.code?.trim().toUpperCase() ||
    input.name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 4) ||
    'PRJ';

  const baseStart = parseISO(input.startDate || DEMO_TODAY);
  const endDate = format(
    addDays(baseStart, template.defaultDurationDays),
    'yyyy-MM-dd'
  );

  const phases: ProjectPhase[] = [];
  const generatedTasks: Task[] = [];
  const flatTopTaskIds: string[] = [];
  let taskCounter = 101;

  const memberPool =
    input.memberIds.length > 0
      ? input.memberIds
      : [input.managerId, 'u-lan', 'u-minh', 'u-binh'];

  template.phases.forEach((phaseBp, pIdx) => {
    const phaseId = `ph-${projectId}-${pIdx + 1}`;
    phases.push({
      id: phaseId,
      projectId,
      name: phaseBp.name,
      order: pIdx + 1,
      color: phaseBp.color,
    });

    phaseBp.tasks.forEach((taskBp, tIdx) => {
      const taskId = `t-${projectId}-${taskCounter}`;
      const taskCode = `${codePrefix}-${taskCounter}`;
      taskCounter++;

      const tStart = format(
        addDays(baseStart, taskBp.offsetStartDays),
        'yyyy-MM-dd'
      );
      const tDue = format(
        addDays(
          baseStart,
          taskBp.offsetStartDays + Math.max(0, taskBp.durationDays - 1)
        ),
        'yyyy-MM-dd'
      );

      const predecessorIds: string[] = [];
      if (
        typeof taskBp.dependsOnIndex === 'number' &&
        flatTopTaskIds[taskBp.dependsOnIndex]
      ) {
        predecessorIds.push(flatTopTaskIds[taskBp.dependsOnIndex]);
      }

      const assignedMember =
        memberPool[(pIdx + tIdx) % memberPool.length] || input.managerId;

      generatedTasks.push({
        id: taskId,
        code: taskCode,
        projectId,
        phaseId,
        parentId: null,
        title: taskBp.title,
        description: taskBp.description,
        status: pIdx === 0 && tIdx === 0 ? 'in_progress' : 'todo',
        priority: taskBp.priority,
        assigneeId: assignedMember,
        startDate: tStart,
        dueDate: tDue,
        estimatedHours: taskBp.estimatedHours,
        progress: pIdx === 0 && tIdx === 0 ? 35 : 0,
        isMilestone: taskBp.isMilestone || false,
        predecessorIds,
        comments: [],
        updatedAt: DEMO_TODAY,
      });

      flatTopTaskIds.push(taskId);

      if (taskBp.subtasks && taskBp.subtasks.length > 0) {
        taskBp.subtasks.forEach((subBp, sIdx) => {
          const subId = `${taskId}-sub-${sIdx + 1}`;
          const subStart = format(
            addDays(baseStart, subBp.offsetStartDays),
            'yyyy-MM-dd'
          );
          const subDue = format(
            addDays(
              baseStart,
              subBp.offsetStartDays + Math.max(0, subBp.durationDays - 1)
            ),
            'yyyy-MM-dd'
          );
          generatedTasks.push({
            id: subId,
            code: `${taskCode}.${sIdx + 1}`,
            projectId,
            phaseId,
            parentId: taskId,
            title: subBp.title,
            description: `Công việc con thuộc hạng mục "${taskBp.title}"`,
            status: sIdx === 0 ? 'in_progress' : 'todo',
            priority: subBp.priority,
            assigneeId:
              memberPool[(pIdx + tIdx + sIdx) % memberPool.length] ||
              assignedMember,
            startDate: subStart,
            dueDate: subDue,
            estimatedHours: subBp.estimatedHours,
            progress: sIdx === 0 ? 40 : 0,
            isMilestone: false,
            predecessorIds: [],
            comments: [],
            updatedAt: DEMO_TODAY,
          });
        });
      }
    });
  });

  const newProject: Project = {
    id: projectId,
    code: codePrefix,
    name: input.name.trim(),
    description: input.description.trim(),
    industry: input.industry,
    templateId: template.id,
    status: 'active',
    health: 'on_track',
    startDate: input.startDate || DEMO_TODAY,
    endDate,
    managerId: input.managerId,
    memberIds: Array.from(new Set([input.managerId, ...memberPool])),
    color: input.color || template.accentColor,
    phases,
    createdAt: DEMO_TODAY,
  };

  return { newProject, generatedTasks, template, phases };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      users: DEMO_USERS,
      projects: INITIAL_PROJECTS,
      tasks: INITIAL_TASKS,
      selectedProjectId: 'proj-mkt', // Default to Marketing Campaign or first project
      activeProjectView: 'list',
      rolePerspective: 'manager',
      currentUserId: 'u-huong',
      selectedTaskId: null,
      isCreateProjectModalOpen: false,
      preselectedTemplateId: null,
      scheduleConflictPreview: null,
      undoStack: [],
      redoStack: [],
      projectTaskSeq: {},
      toasts: [],
      sidebarCollapsed: false,
      globalSearchQuery: '',
      projectsLoading: false,
      projectsLoaded: false,
      projectsApiError: null,
      tasksLoading: false,
      tasksLoaded: false,
      tasksApiError: null,

      setSelectedProjectId: (projectId) => set({ selectedProjectId: projectId }),
      setActiveProjectView: (view) => set({ activeProjectView: view }),
      setRolePerspective: (role) =>
        set({
          rolePerspective: role,
          currentUserId: role === 'manager' ? 'u-huong' : 'u-lan',
        }),
      setCurrentUserId: (userId) => set({ currentUserId: userId }),
      setSelectedTaskId: (taskId) => set({ selectedTaskId: taskId }),
      openCreateProjectModal: (templateId = null) =>
        set({ isCreateProjectModalOpen: true, preselectedTemplateId: templateId }),
      closeCreateProjectModal: () =>
        set({ isCreateProjectModalOpen: false, preselectedTemplateId: null }),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setGlobalSearchQuery: (q) => set({ globalSearchQuery: q }),

      addToast: (toast) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((state) => ({
          toasts: [...state.toasts.slice(-3), { ...toast, id }],
        }));
        setTimeout(() => {
          set((state) => ({
            toasts: state.toasts.filter((t) => t.id !== id),
          }));
        }, 4000);
      },

      dismissToast: (id) =>
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        })),

      initializeWorkspaceFromApi: async () => {
        // Strict hydration order: Projects (+ safe legacy migration) FIRST, then Tasks
        await get().loadProjectsFromApi();
        await get().loadTasksFromApi();
      },

      loadProjectsFromApi: async () => {
        const seq = ++latestProjectsLoadSeq;
        set({ projectsLoading: true, projectsApiError: null });
        try {
          // Security: never auto-import shared browser localStorage into an authenticated user's account
          const backendProjects = await projectsApi.list();
          if (seq !== latestProjectsLoadSeq) return;

          set((prev) => ({
            projects: backendProjects,
            projectsLoading: false,
            projectsLoaded: true,
            projectsApiError: null,
            selectedProjectId: backendProjects.some((p) => p.id === prev.selectedProjectId)
              ? prev.selectedProjectId
              : (backendProjects[0]?.id ?? ''),
          }));
        } catch (err) {
          if (seq !== latestProjectsLoadSeq) return;
          const message =
            err instanceof Error ? err.message : 'Không thể tải danh sách dự án từ máy chủ';
          set({ projectsLoading: false, projectsApiError: message });
          get().addToast({
            title: 'Lỗi kết nối máy chủ dự án',
            description: message,
            type: 'error',
          });
        }
      },

      createProjectFromTemplate: (input) => {
        const { newProject, generatedTasks, template, phases } =
          buildProjectAndTasksFromTemplate(input);

        set((prev) => ({
          projects: [newProject, ...prev.projects],
          tasks: [...prev.tasks, ...generatedTasks],
          selectedProjectId: newProject.id,
          isCreateProjectModalOpen: false,
          preselectedTemplateId: null,
        }));

        get().addToast({
          title: 'Đã khởi tạo dự án thành công',
          description: `Dự án "${newProject.name}" đã được tạo từ mẫu "${template.name}" với ${phases.length} giai đoạn và ${generatedTasks.length} công việc.`,
          type: 'success',
        });

        return newProject;
      },

      createProjectFromTemplateApi: async (input) => {
        return enqueueEntityMutation('project:create', async () => {
          const { newProject, generatedTasks, template, phases } =
            buildProjectAndTasksFromTemplate(input);

          // Atomically persist Project + template-generated Tasks in SQLite FIRST
          const response = await projectsApi.create(newProject, generatedTasks);
          const { tasks: persistedTasks, ...createdProject } = response;
          const finalTasks = Array.isArray(persistedTasks) ? persistedTasks : generatedTasks;

          invalidateInFlightProjectLoad();
          invalidateInFlightTaskLoad();
          set((prev) => ({
            projects: [createdProject, ...prev.projects],
            tasks: [...prev.tasks, ...finalTasks],
            selectedProjectId: createdProject.id,
            isCreateProjectModalOpen: false,
            preselectedTemplateId: null,
            projectsApiError: null,
            tasksApiError: null,
          }));

          get().addToast({
            title: 'Đã khởi tạo dự án thành công',
            description: `Dự án "${createdProject.name}" đã được lưu vào cơ sở dữ liệu với ${phases.length} giai đoạn và ${finalTasks.length} công việc.`,
            type: 'success',
          });

          return createdProject;
        });
      },

      updateProject: (projectId, updates) => {
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === projectId ? { ...p, ...updates } : p
          ),
        }));
        get().addToast({
          title: 'Đã cập nhật thông tin dự án',
          type: 'success',
        });
      },

      updateProjectApi: async (projectId, updates) => {
        return enqueueEntityMutation(`project:${projectId}`, async () => {
          const updatedProject = await projectsApi.update(projectId, updates);
          invalidateInFlightProjectLoad();
          set((state) => ({
            projects: state.projects.map((p) =>
              p.id === projectId ? updatedProject : p
            ),
            projectsApiError: null,
          }));
          get().addToast({
            title: 'Đã cập nhật thông tin dự án',
            type: 'success',
          });
          return updatedProject;
        });
      },

      deleteProject: (projectId) => {
        set((state) => {
          const remaining = state.projects.filter((p) => p.id !== projectId);
          return {
            projects: remaining,
            tasks: state.tasks.filter((t) => t.projectId !== projectId),
            selectedProjectId:
              state.selectedProjectId === projectId
                ? remaining[0]?.id || ''
                : state.selectedProjectId,
          };
        });
        get().addToast({
          title: 'Đã xóa dự án',
          type: 'info',
        });
      },

      deleteProjectApi: async (projectId) => {
        return enqueueEntityMutation(`project:${projectId}`, async () => {
          // Delete from SQLite FIRST; do not remove local tasks if backend deletion fails
          await projectsApi.remove(projectId);
          invalidateInFlightProjectLoad();
          invalidateInFlightTaskLoad();
          set((state) => {
            const remaining = state.projects.filter((p) => p.id !== projectId);
            return {
              projects: remaining,
              tasks: state.tasks.filter((t) => t.projectId !== projectId),
              selectedProjectId:
                state.selectedProjectId === projectId
                  ? remaining[0]?.id || ''
                  : state.selectedProjectId,
              projectsApiError: null,
            };
          });
          get().addToast({
            title: 'Đã xóa dự án',
            description: 'Dự án và các công việc liên quan đã được xóa.',
            type: 'info',
          });
        });
      },

      loadTasksFromApi: async (projectId) => {
        const seq = ++latestTasksLoadSeq;
        set({ tasksLoading: true, tasksApiError: null });
        try {
          const backendTasks = projectId
            ? await tasksApi.listByProject(projectId)
            : await tasksApi.list();
          if (seq !== latestTasksLoadSeq) return;

          set((prev) => ({
            tasks: projectId
              ? [
                  ...prev.tasks.filter((t) => t.projectId !== projectId),
                  ...backendTasks,
                ]
              : backendTasks,
            tasksLoading: false,
            tasksLoaded: true,
            tasksApiError: null,
          }));
        } catch (err) {
          if (seq !== latestTasksLoadSeq) return;
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể tải danh sách công việc từ máy chủ';
          set({ tasksLoading: false, tasksApiError: message });
          get().addToast({
            title: 'Lỗi kết nối máy chủ công việc',
            description: message,
            type: 'error',
          });
        }
      },

      quickAddTask: (input) => {
        const state = get();
        const { newTask, sequenceNumber, predCheck } = buildQuickAddTask(state, input);

        set((prev) => ({
          tasks: [...prev.tasks, newTask],
          projectTaskSeq: {
            ...prev.projectTaskSeq,
            [input.projectId]: sequenceNumber,
          },
        }));

        if (predCheck.hasPredecessorViolation) {
          get().addToast({
            title: 'Đã tự động điều chỉnh lịch theo phụ thuộc (FS)',
            description: `[${newTask.code}] được xếp lịch ${formatDateVN(
              newTask.startDate
            )} – ${formatDateVN(newTask.dueDate)} (${predCheck.reason})`,
            type: 'warning',
          });
        } else {
          get().addToast({
            title: 'Đã thêm công việc mới',
            description: `[${newTask.code}] ${newTask.title}`,
            type: 'success',
          });
        }

        return newTask;
      },

      quickAddTaskApi: async (input) => {
        return enqueueEntityMutation('task:create', async () => {
          const state = get();
          const { newTask, sequenceNumber, predCheck } = buildQuickAddTask(state, input);

          // Persist to SQLite FIRST; never leave partial local task if API fails
          const created = await tasksApi.create(newTask);
          invalidateInFlightTaskLoad();

          set((prev) => ({
            tasks: [...prev.tasks, created],
            projectTaskSeq: {
              ...prev.projectTaskSeq,
              [input.projectId]: sequenceNumber,
            },
            tasksApiError: null,
          }));

          if (predCheck.hasPredecessorViolation) {
            get().addToast({
              title: 'Đã tự động điều chỉnh lịch theo phụ thuộc (FS)',
              description: `[${created.code}] được xếp lịch ${formatDateVN(
                created.startDate
              )} – ${formatDateVN(created.dueDate)} (${predCheck.reason})`,
              type: 'warning',
            });
          } else {
            get().addToast({
              title: 'Đã thêm công việc mới',
              description: `[${created.code}] ${created.title}`,
              type: 'success',
            });
          }

          return created;
        });
      },

      updateTask: (taskId, updates) => {
        const state = get();
        const existing = state.tasks.find((t) => t.id === taskId);
        if (!existing) return;
        // Frontend perspective guard, including stale Dashboard/drawer callbacks.
        // This demo guard does not replace server-side authorization.
        if (state.rolePerspective === 'member' && updates.status !== undefined &&
            existing.assigneeId !== state.currentUserId) return;

        const projectTasks = state.tasks.filter(
          (t) => t.projectId === existing.projectId
        );

        // Sanitize predecessorIds if provided in updates (same project & no cycles)
        let sanitizedPredecessorIds = existing.predecessorIds;
        if (updates.predecessorIds !== undefined) {
          sanitizedPredecessorIds = Array.from(
            new Set(
              updates.predecessorIds.filter(
                (pid) =>
                  pid !== taskId &&
                  projectTasks.some((pt) => pt.id === pid) &&
                  !wouldCreateDependencyCycle(state.tasks, taskId, pid)
              )
            )
          );
        }

        const nextIsMilestone =
          updates.isMilestone !== undefined
            ? updates.isMilestone
            : existing.isMilestone;

        const hasDateOrDepUpdate =
          updates.startDate !== undefined ||
          updates.dueDate !== undefined ||
          updates.predecessorIds !== undefined ||
          updates.isMilestone !== undefined;

        const candidateStart = updates.startDate ?? existing.startDate;
        const rawCandidateDue = updates.dueDate ?? existing.dueDate;
        const candidateDue = nextIsMilestone
          ? candidateStart
          : rawCandidateDue >= candidateStart
          ? rawCandidateDue
          : candidateStart;

        // Apply non-schedule fields first
        const nonDateUpdates: Partial<Task> = { ...updates };
        delete nonDateUpdates.startDate;
        delete nonDateUpdates.dueDate;
        if (updates.predecessorIds !== undefined) {
          nonDateUpdates.predecessorIds = sanitizedPredecessorIds;
        }

        set((prev) => ({
          tasks: prev.tasks.map((t) => {
            if (t.id !== taskId) return t;
            const merged = { ...t, ...nonDateUpdates, updatedAt: DEMO_TODAY };
            if (updates.status === 'completed' && updates.progress === undefined) {
              merged.progress = 100;
            } else if (
              updates.status &&
              updates.status !== 'completed' &&
              t.status === 'completed' &&
              updates.progress === undefined
            ) {
              merged.progress = 50;
            }
            return merged;
          }),
        }));

        if (hasDateOrDepUpdate) {
          // Route schedule changes through the unified FS validation & conflict preview pipeline
          const currentTaskAfterNonDate = get().tasks.find((t) => t.id === taskId);
          if (!currentTaskAfterNonDate) return;

          const dateChanged =
            candidateStart !== currentTaskAfterNonDate.startDate ||
            candidateDue !== currentTaskAfterNonDate.dueDate;

          const predCheck = evaluatePredecessorConstraints(
            get().tasks.filter((t) => t.projectId === existing.projectId),
            sanitizedPredecessorIds,
            candidateStart,
            candidateDue,
            Boolean(nextIsMilestone)
          );

          if (dateChanged || predCheck.hasPredecessorViolation) {
            get().proposeTaskScheduleChange(taskId, candidateStart, candidateDue);
          }
        }
      },

      deleteTask: (taskId) => {
        set((state) => {
          const removedIds = getTaskAndAllDescendantIds(state.tasks, taskId);
          const hasPreviewOverlap =
            state.scheduleConflictPreview?.changes.some((c) =>
              removedIds.has(c.taskId)
            ) ||
            (state.scheduleConflictPreview?.pendingDependency &&
              (removedIds.has(state.scheduleConflictPreview.pendingDependency.taskId) ||
                removedIds.has(
                  state.scheduleConflictPreview.pendingDependency.predecessorId
                )));

          return {
            tasks: state.tasks
              .filter((t) => !removedIds.has(t.id))
              .map((t) => ({
                ...t,
                predecessorIds: t.predecessorIds.filter(
                  (pid) => !removedIds.has(pid)
                ),
              })),
            selectedTaskId:
              state.selectedTaskId && removedIds.has(state.selectedTaskId)
                ? null
                : state.selectedTaskId,
            scheduleConflictPreview: hasPreviewOverlap
              ? null
              : state.scheduleConflictPreview,
          };
        });
        get().addToast({
          title: 'Đã xóa công việc và các công việc con liên quan',
          type: 'info',
        });
      },

      addCommentToTask: (taskId, text, userId) => {
        const state = get();
        const authorId = userId || state.currentUserId;
        set((prev) => ({
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  comments: [
                    ...t.comments,
                    {
                      id: `cm-${Date.now()}`,
                      userId: authorId,
                      text: text.trim(),
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }
              : t
          ),
        }));
      },

      updateTaskApi: async (taskId, updates) => {
        return enqueueEntityMutation(`task:${taskId}`, async () => {
          const state = get();
          const existing = state.tasks.find((t) => t.id === taskId);
          if (!existing) return null;
          if (
            state.rolePerspective === 'member' &&
            updates.status !== undefined &&
            existing.assigneeId !== state.currentUserId
          ) {
            return null;
          }

          const projectTasks = state.tasks.filter((t) => t.projectId === existing.projectId);
          let sanitizedPredecessorIds = existing.predecessorIds;
          if (updates.predecessorIds !== undefined) {
            sanitizedPredecessorIds = Array.from(
              new Set(
                updates.predecessorIds.filter(
                  (pid) =>
                    pid !== taskId &&
                    projectTasks.some((pt) => pt.id === pid) &&
                    !wouldCreateDependencyCycle(state.tasks, taskId, pid)
                )
              )
            );
          }

          const nextIsMilestone =
            updates.isMilestone !== undefined ? updates.isMilestone : existing.isMilestone;
          const hasDateOrDepUpdate =
            updates.startDate !== undefined ||
            updates.dueDate !== undefined ||
            updates.predecessorIds !== undefined ||
            updates.isMilestone !== undefined;

          const candidateStart = updates.startDate ?? existing.startDate;
          const rawCandidateDue = updates.dueDate ?? existing.dueDate;
          const candidateDue = nextIsMilestone
            ? candidateStart
            : rawCandidateDue >= candidateStart
            ? rawCandidateDue
            : candidateStart;

          const apiUpdates: Partial<Omit<Task, 'id' | 'projectId'>> = {
            ...updates,
            updatedAt: DEMO_TODAY,
          };
          delete (apiUpdates as Partial<Task>).id;
          delete (apiUpdates as Partial<Task>).projectId;
          if (updates.predecessorIds !== undefined) {
            apiUpdates.predecessorIds = sanitizedPredecessorIds;
          }
          if (updates.status === 'completed' && updates.progress === undefined) {
            apiUpdates.progress = 100;
          } else if (
            updates.status &&
            updates.status !== 'completed' &&
            existing.status === 'completed' &&
            updates.progress === undefined
          ) {
            apiUpdates.progress = 50;
          }

          // If schedule change causes FS conflict or downstream propagation, open preview first
          if (hasDateOrDepUpdate) {
            const dateChanged =
              candidateStart !== existing.startDate || candidateDue !== existing.dueDate;
            const predCheck = evaluatePredecessorConstraints(
              projectTasks,
              sanitizedPredecessorIds,
              candidateStart,
              candidateDue,
              Boolean(nextIsMilestone)
            );
            if (dateChanged || predCheck.hasPredecessorViolation) {
              const preview = computeScheduleConflictPreview(
                state.tasks,
                taskId,
                candidateStart,
                candidateDue
              );
              const hasDependentsImpact = preview.changes.length > 1;
              if (hasDependentsImpact || preview.hasPredecessorViolation) {
                set({ scheduleConflictPreview: preview });
                return null;
              }
              apiUpdates.startDate = candidateStart;
              apiUpdates.dueDate = candidateDue;
            }
          }

          const seq = nextTaskSeq(taskId);
          const saved = await tasksApi.update(taskId, apiUpdates);
          if (!isLatestTaskSeq(taskId, seq)) return saved;

          invalidateInFlightTaskLoad();
          set((prev) => ({
            tasks: prev.tasks.map((t) => (t.id === taskId ? saved : t)),
            tasksApiError: null,
          }));
          return saved;
        });
      },

      deleteTaskApi: async (taskId) => {
        return enqueueEntityMutation(`task:${taskId}`, async () => {
          // Delete from SQLite FIRST (recursive descendants + predecessor cleanup)
          const res = await tasksApi.remove(taskId);
          const removedIds = new Set(res.deletedIds);
          invalidateInFlightTaskLoad();

          set((state) => {
            const hasPreviewOverlap =
              state.scheduleConflictPreview?.changes.some((c) => removedIds.has(c.taskId)) ||
              (state.scheduleConflictPreview?.pendingDependency &&
                (removedIds.has(state.scheduleConflictPreview.pendingDependency.taskId) ||
                  removedIds.has(
                    state.scheduleConflictPreview.pendingDependency.predecessorId
                  )));

            return {
              tasks: state.tasks
                .filter((t) => !removedIds.has(t.id))
                .map((t) => ({
                  ...t,
                  predecessorIds: t.predecessorIds.filter((pid) => !removedIds.has(pid)),
                })),
              selectedTaskId:
                state.selectedTaskId && removedIds.has(state.selectedTaskId)
                  ? null
                  : state.selectedTaskId,
              scheduleConflictPreview: hasPreviewOverlap
                ? null
                : state.scheduleConflictPreview,
              tasksApiError: null,
            };
          });

          get().addToast({
            title: 'Đã xóa công việc và các công việc con liên quan',
            type: 'info',
          });
        });
      },

      addCommentToTaskApi: async (taskId, text, userId) => {
        return enqueueEntityMutation(`task:${taskId}`, async () => {
          const state = get();
          const authorId = userId || state.currentUserId;
          const res = await tasksApi.addComment(taskId, {
            userId: authorId,
            text: text.trim(),
          });
          set((prev) => ({
            tasks: prev.tasks.map((t) => (t.id === taskId ? res.task : t)),
            tasksApiError: null,
          }));
          return res.comment;
        });
      },

      addTaskDependencyApi: async (taskId, predecessorId) => {
        return enqueueEntityMutation(`task:${taskId}`, async () => {
          const state = get();
          const target = state.tasks.find((t) => t.id === taskId);
          const pred = state.tasks.find((t) => t.id === predecessorId);
          if (!target || !pred) {
            return { ok: false, message: 'Không tìm thấy công việc.' };
          }
          if (target.projectId !== pred.projectId) {
            get().addToast({
              title: 'Không hỗ trợ phụ thuộc liên dự án',
              description:
                'Quan hệ Finish-to-Start chỉ áp dụng giữa các công việc trong cùng một dự án.',
              type: 'error',
            });
            return {
              ok: false,
              message: 'Không thể tạo phụ thuộc giữa hai dự án khác nhau.',
            };
          }
          if (taskId === predecessorId) {
            return { ok: false, message: 'Công việc không thể phụ thuộc vào chính nó.' };
          }
          if (target.predecessorIds.includes(predecessorId)) {
            return { ok: false, message: 'Quan hệ phụ thuộc này đã tồn tại.' };
          }
          if (wouldCreateDependencyCycle(state.tasks, taskId, predecessorId)) {
            get().addToast({
              title: 'Chặn phụ thuộc vòng tròn (Circular Dependency)',
              description: `Không thể đặt [${pred.code}] làm tiền nhiệm của [${target.code}] vì sẽ tạo vòng lặp vô hạn.`,
              type: 'error',
            });
            return { ok: false, message: 'Phát hiện phụ thuộc vòng tròn!' };
          }

          const simulatedTasks = state.tasks.map((t) =>
            t.id === taskId
              ? { ...t, predecessorIds: [...t.predecessorIds, predecessorId] }
              : t
          );

          const predDue = parseISO(pred.dueDate);
          const minTargetStart = format(addDays(predDue, 1), 'yyyy-MM-dd');

          if (target.startDate < minTargetStart) {
            const preview = computeScheduleConflictPreview(
              simulatedTasks,
              pred.id,
              pred.startDate,
              pred.dueDate
            );
            set({
              scheduleConflictPreview: {
                ...preview,
                pendingDependency: { taskId, predecessorId },
              },
            });
            return {
              ok: true,
              message: 'Đã mở hộp thoại Xem trước Tác động Lịch trình trước khi lưu phụ thuộc.',
            };
          }

          const nextPreds = [...target.predecessorIds, predecessorId];
          const saved = await tasksApi.update(taskId, {
            predecessorIds: nextPreds,
            updatedAt: DEMO_TODAY,
          });
          set((prev) => ({
            tasks: prev.tasks.map((t) => (t.id === taskId ? saved : t)),
            tasksApiError: null,
          }));
          get().addToast({
            title: 'Đã tạo phụ thuộc Finish-to-Start',
            description: `[${target.code}] sẽ thực hiện sau [${pred.code}].`,
            type: 'success',
          });
          return { ok: true, message: 'Đã thêm phụ thuộc thành công.' };
        });
      },

      removeTaskDependencyApi: async (taskId, predecessorId) => {
        return enqueueEntityMutation(`task:${taskId}`, async () => {
          const state = get();
          const target = state.tasks.find((t) => t.id === taskId);
          if (!target) return;
          const nextPreds = target.predecessorIds.filter((id) => id !== predecessorId);
          const saved = await tasksApi.update(taskId, {
            predecessorIds: nextPreds,
            updatedAt: DEMO_TODAY,
          });
          set((prev) => ({
            tasks: prev.tasks.map((t) => (t.id === taskId ? saved : t)),
            tasksApiError: null,
          }));
          get().addToast({
            title: 'Đã gỡ bỏ quan hệ phụ thuộc',
            type: 'info',
          });
        });
      },

      proposeTaskScheduleChangeApi: async (taskId, newStartDate, newDueDate) => {
        const state = get();
        const preview = computeScheduleConflictPreview(
          state.tasks,
          taskId,
          newStartDate,
          newDueDate
        );
        const hasDependentsImpact = preview.changes.length > 1;
        const hasPredecessorViolation = Boolean(preview.hasPredecessorViolation);

        if (hasDependentsImpact || hasPredecessorViolation) {
          set({ scheduleConflictPreview: preview });
          return { hasDependentsImpact, hasPredecessorViolation, preview };
        }

        await get().commitDirectScheduleChangeApi(taskId, newStartDate, newDueDate);
        return { hasDependentsImpact: false, hasPredecessorViolation: false, preview };
      },

      addTaskDependency: (taskId, predecessorId) => {
        const state = get();
        const target = state.tasks.find((t) => t.id === taskId);
        const pred = state.tasks.find((t) => t.id === predecessorId);
        if (!target || !pred) {
          return { ok: false, message: 'Không tìm thấy công việc.' };
        }
        // P0-02 Fix: Reject cross-project dependencies
        if (target.projectId !== pred.projectId) {
          get().addToast({
            title: 'Không thể tạo phụ thuộc liên dự án',
            description:
              'Quan hệ phụ thuộc Hoàn thành - Bắt đầu (FS) chỉ áp dụng giữa các công việc trong cùng một dự án.',
            type: 'error',
          });
          return {
            ok: false,
            message:
              'Không thể tạo phụ thuộc giữa hai dự án khác nhau. Chỉ hỗ trợ phụ thuộc trong cùng một dự án.',
          };
        }
        if (target.predecessorIds.includes(predecessorId)) {
          return { ok: false, message: 'Mối quan hệ phụ thuộc này đã tồn tại.' };
        }
        if (wouldCreateDependencyCycle(state.tasks, taskId, predecessorId)) {
          get().addToast({
            title: 'Phát hiện vòng lặp phụ thuộc (Circular Dependency)',
            description: `Không thể đặt "${target.title}" làm sau "${pred.title}" vì sẽ tạo vòng lặp lịch trình.`,
            type: 'error',
          });
          return {
            ok: false,
            message: 'Không thể tạo phụ thuộc vòng tròn (Circular Dependency).',
          };
        }

        // Simulate adding the predecessor to check if it causes a Finish-to-Start schedule conflict
        const simulatedTasks = state.tasks.map((t) =>
          t.id === taskId
            ? { ...t, predecessorIds: [...t.predecessorIds, predecessorId] }
            : t
        );

        const minStart = format(addDays(parseISO(pred.dueDate), 1), 'yyyy-MM-dd');
        if (target.startDate < minStart) {
          const preview = computeScheduleConflictPreview(
            simulatedTasks,
            pred.id,
            pred.startDate,
            pred.dueDate
          );
          if (preview.changes.length > 1) {
            // P0-01 Fix: Do NOT mutate tasks or undoStack before user confirmation!
            // Store pendingDependency inside scheduleConflictPreview so Confirm applies both atomically and Cancel leaves no trace.
            set({
              scheduleConflictPreview: {
                ...preview,
                pendingDependency: { taskId, predecessorId },
              },
            });
            return {
              ok: true,
              message:
                'Cần xác nhận điều chỉnh lịch trình trước khi áp dụng phụ thuộc.',
            };
          }
        }

        // No schedule conflict -> commit dependency immediately with Undo snapshot
        const snapshot: ScheduleHistorySnapshot = {
          id: `hist-${Date.now()}`,
          description: `Tạo phụ thuộc: "${target.title}" làm sau "${pred.title}"`,
          timestamp: new Date().toISOString(),
          taskSnapshots: state.tasks
            .filter((t) => t.projectId === target.projectId)
            .map((t) => ({
              taskId: t.id,
              startDate: t.startDate,
              dueDate: t.dueDate,
              predecessorIds: [...t.predecessorIds],
              status: t.status,
              assigneeId: t.assigneeId,
              progress: t.progress,
              updatedAt: t.updatedAt,
            })),
        };

        set((prev) => ({
          tasks: simulatedTasks,
          undoStack: [...prev.undoStack, snapshot],
          redoStack: [],
        }));

        get().addToast({
          title: 'Đã thiết lập phụ thuộc công việc',
          description: `"${target.title}" làm sau "${pred.title}"`,
          type: 'success',
        });

        return { ok: true, message: 'Đã thêm phụ thuộc thành công.' };
      },

      removeTaskDependency: (taskId, predecessorId) => {
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  predecessorIds: t.predecessorIds.filter((id) => id !== predecessorId),
                }
              : t
          ),
        }));
        get().addToast({
          title: 'Đã gỡ phụ thuộc công việc',
          type: 'info',
        });
      },

      proposeTaskScheduleChange: (taskId, newStartDate, newDueDate) => {
        const state = get();
        const preview = computeScheduleConflictPreview(
          state.tasks,
          taskId,
          newStartDate,
          newDueDate
        );

        const hasDependentsImpact = preview.changes.length > 1;
        const hasPredecessorViolation = Boolean(preview.hasPredecessorViolation);

        // If either upstream predecessor FS constraint is violated OR downstream dependents are affected:
        // Do NOT silently overwrite state.tasks with invalid dates! Open ScheduleConflictPreview modal.
        if (hasPredecessorViolation || hasDependentsImpact) {
          set({ scheduleConflictPreview: preview });
          if (hasPredecessorViolation && preview.predecessorViolationMessage) {
            get().addToast({
              title: 'Lịch đề xuất vi phạm phụ thuộc Hoàn thành - Bắt đầu (FS)',
              description: preview.predecessorViolationMessage,
              type: 'warning',
            });
          }
          return { hasDependentsImpact, hasPredecessorViolation, preview };
        }

        // Otherwise commit directly with Undo support
        const validDirectChange = preview.changes[0];
        get().commitDirectScheduleChange(
          taskId,
          validDirectChange ? validDirectChange.newStartDate : newStartDate,
          validDirectChange ? validDirectChange.newDueDate : newDueDate
        );
        return {
          hasDependentsImpact: false,
          hasPredecessorViolation: false,
          preview,
        };
      },

      commitDirectScheduleChange: (taskId, newStartDate, newDueDate, description) => {
        const state = get();
        const target = state.tasks.find((t) => t.id === taskId);
        if (!target) return;

        // Enforce FS validation even if commitDirectScheduleChange is called directly
        const preview = computeScheduleConflictPreview(
          state.tasks,
          taskId,
          newStartDate,
          newDueDate
        );
        const directChange = preview.changes[0];
        const finalStart = directChange ? directChange.newStartDate : newStartDate;
        const finalDue = directChange ? directChange.newDueDate : newDueDate;

        if (
          target.startDate === finalStart &&
          target.dueDate === finalDue &&
          preview.changes.length <= 1
        ) {
          if (preview.hasPredecessorViolation && preview.predecessorViolationMessage) {
            get().addToast({
              title: 'Đã giữ lịch hợp lệ theo phụ thuộc (FS)',
              description: preview.predecessorViolationMessage,
              type: 'warning',
            });
          }
          return;
        }

        const snapshot: ScheduleHistorySnapshot = {
          id: `hist-${Date.now()}`,
          description:
            description ||
            `Đổi lịch "${target.title}" (${target.startDate} → ${finalStart})`,
          timestamp: new Date().toISOString(),
          taskSnapshots: state.tasks
            .filter((t) => t.projectId === target.projectId)
            .map((t) => ({
              taskId: t.id,
              startDate: t.startDate,
              dueDate: t.dueDate,
              predecessorIds: [...t.predecessorIds],
              status: t.status,
              assigneeId: t.assigneeId,
              progress: t.progress,
              updatedAt: t.updatedAt,
            })),
        };

        const changeMap = new Map(
          preview.changes.map((c) => [
            c.taskId,
            { startDate: c.newStartDate, dueDate: c.newDueDate },
          ])
        );

        set((prev) => ({
          tasks: prev.tasks.map((t) => {
            const change = changeMap.get(t.id);
            if (!change) return t;
            return {
              ...t,
              startDate: change.startDate,
              dueDate: change.dueDate,
              updatedAt: DEMO_TODAY,
            };
          }),
          undoStack: [...prev.undoStack, snapshot],
          redoStack: [],
        }));

        get().addToast({
          title: preview.hasPredecessorViolation
            ? 'Đã điều chỉnh về lịch hợp lệ theo phụ thuộc (FS)'
            : 'Đã cập nhật lịch trình',
          description: `${target.code}: ${finalStart} → ${finalDue}`,
          type: preview.hasPredecessorViolation ? 'warning' : 'success',
        });
      },

      commitScheduleConflictPreview: () => {
        const state = get();
        const preview = state.scheduleConflictPreview;
        if (!preview || preview.changes.length === 0) return;

        const triggerTask = state.tasks.find((t) => t.id === preview.triggerTaskId);
        const projectId = triggerTask?.projectId;
        const pendingDep = preview.pendingDependency;

        const snapshot: ScheduleHistorySnapshot = {
          id: `hist-${Date.now()}`,
          description: pendingDep
            ? `Thiết lập phụ thuộc & dời lịch ${preview.changes.length - 1} công việc`
            : `Cập nhật lịch trình "${preview.triggerTaskTitle}" & ${
                preview.changes.length - 1
              } công việc phụ thuộc`,
          timestamp: new Date().toISOString(),
          taskSnapshots: state.tasks
            .filter((t) => !projectId || t.projectId === projectId)
            .map((t) => ({
              taskId: t.id,
              startDate: t.startDate,
              dueDate: t.dueDate,
              predecessorIds: [...t.predecessorIds],
              status: t.status,
              assigneeId: t.assigneeId,
              progress: t.progress,
              updatedAt: t.updatedAt,
            })),
        };

        const changeMap = new Map(
          preview.changes.map((c) => [
            c.taskId,
            { startDate: c.newStartDate, dueDate: c.newDueDate },
          ])
        );

        set((prev) => ({
          tasks: prev.tasks.map((t) => {
            const change = changeMap.get(t.id);
            const shouldAddDep =
              pendingDep &&
              t.id === pendingDep.taskId &&
              !t.predecessorIds.includes(pendingDep.predecessorId);

            if (!change && !shouldAddDep) return t;

            return {
              ...t,
              startDate: change ? change.startDate : t.startDate,
              dueDate: change ? change.dueDate : t.dueDate,
              predecessorIds: shouldAddDep
                ? [...t.predecessorIds, pendingDep.predecessorId]
                : t.predecessorIds,
              updatedAt: DEMO_TODAY,
            };
          }),
          scheduleConflictPreview: null,
          undoStack: [...prev.undoStack, snapshot],
          redoStack: [],
        }));

        get().addToast({
          title: 'Đã áp dụng điều chỉnh lịch thông minh',
          description: `Đã cập nhật ${preview.changes.length} công việc liên quan.`,
          type: 'success',
        });
      },

      cancelScheduleConflictPreview: () => {
        const hadPendingDep = Boolean(
          get().scheduleConflictPreview?.pendingDependency
        );
        set({ scheduleConflictPreview: null });
        get().addToast({
          title: hadPendingDep
            ? 'Đã hủy tạo phụ thuộc & thay đổi lịch'
            : 'Đã hủy thay đổi lịch trình',
          description: hadPendingDep
            ? 'Quan hệ phụ thuộc mới không được lưu và lịch trình giữ nguyên.'
            : 'Giữ nguyên lịch trình hiện tại của các công việc.',
          type: 'info',
        });
      },

      applyActionRescheduleResolution: (
        taskId,
        proposedStartDate,
        proposedDueDate,
        options
      ) => {
        const state = get();
        const preview = computeActionReschedulePreview(
          state.projects,
          state.tasks,
          taskId,
          proposedStartDate,
          proposedDueDate,
          { unblockTargetTask: options?.unblockTargetTask }
        );
        if (!preview || preview.schedulePreview.changes.length === 0) return;

        const targetTask = state.tasks.find((t) => t.id === taskId);
        const project = state.projects.find((p) => p.id === preview.projectId);
        if (!targetTask || !project) return;

        const shouldUnblock =
          Boolean(options?.unblockTargetTask) && targetTask.status === 'blocked';
        const shouldExtendProjectEnd =
          options?.updateProjectEndDate !== false &&
          preview.proposedProjectEndDate > project.endDate;

        const snapshot: ScheduleHistorySnapshot = {
          id: `hist-${Date.now()}`,
          description:
            options?.description ||
            `Action Center: Điều chỉnh lịch [${targetTask.code}] "${targetTask.title}"${
              preview.dependentChanges.length > 0
                ? ` & ${preview.dependentChanges.length} công việc phụ thuộc`
                : ''
            }`,
          timestamp: new Date().toISOString(),
          taskSnapshots: state.tasks
            .filter((t) => t.projectId === project.id)
            .map((t) => ({
              taskId: t.id,
              startDate: t.startDate,
              dueDate: t.dueDate,
              predecessorIds: [...t.predecessorIds],
              status: t.status,
              assigneeId: t.assigneeId,
              progress: t.progress,
              updatedAt: t.updatedAt,
            })),
          projectSnapshots: [
            {
              projectId: project.id,
              endDate: project.endDate,
              memberIds: [...project.memberIds],
            },
          ],
        };

        const changeMap = new Map(
          preview.schedulePreview.changes.map((c) => [
            c.taskId,
            { startDate: c.newStartDate, dueDate: c.newDueDate },
          ])
        );

        set((prev) => ({
          tasks: prev.tasks.map((t) => {
            const change = changeMap.get(t.id);
            const isTargetUnblocked = shouldUnblock && t.id === taskId;
            if (!change && !isTargetUnblocked) return t;
            return {
              ...t,
              startDate: change ? change.startDate : t.startDate,
              dueDate: change ? change.dueDate : t.dueDate,
              status: isTargetUnblocked ? 'in_progress' : t.status,
              updatedAt: DEMO_TODAY,
            };
          }),
          projects: shouldExtendProjectEnd
            ? prev.projects.map((p) =>
                p.id === project.id
                  ? { ...p, endDate: preview.proposedProjectEndDate }
                  : p
              )
            : prev.projects,
          scheduleConflictPreview: null,
          undoStack: [...prev.undoStack, snapshot],
          redoStack: [],
        }));

        get().addToast({
          title: 'Đã áp dụng giải pháp lịch trình từ Trung tâm Hành động',
          description: `[${targetTask.code}] (${formatDateVN(
            preview.effectiveStartDate
          )} – ${formatDateVN(preview.effectiveDueDate)})${
            preview.dependentChanges.length > 0
              ? ` • Tự động cập nhật ${preview.dependentChanges.length} việc phụ thuộc`
              : ''
          }`,
          type: 'success',
        });
      },

      applyActionReassignResolution: (taskId, newAssigneeId, description) => {
        const state = get();
        const preview = computeActionReassignPreview(
          state.users,
          state.projects,
          state.tasks,
          taskId,
          newAssigneeId
        );
        if (!preview) return;

        const targetTask = state.tasks.find((t) => t.id === taskId);
        const targetProject = state.projects.find(
          (p) => p.id === targetTask?.projectId
        );
        const newAssignee = state.users.find((u) => u.id === newAssigneeId);
        if (
          !targetTask ||
          !targetProject ||
          !newAssignee ||
          targetTask.assigneeId === newAssigneeId
        ) {
          return;
        }

        const snapshot: ScheduleHistorySnapshot = {
          id: `hist-${Date.now()}`,
          description:
            description ||
            `Action Center: Điều phối [${targetTask.code}] "${targetTask.title}" sang ${newAssignee.name}`,
          timestamp: new Date().toISOString(),
          taskSnapshots: [
            {
              taskId: targetTask.id,
              startDate: targetTask.startDate,
              dueDate: targetTask.dueDate,
              predecessorIds: [...targetTask.predecessorIds],
              status: targetTask.status,
              assigneeId: targetTask.assigneeId,
              progress: targetTask.progress,
              updatedAt: targetTask.updatedAt,
            },
          ],
          projectSnapshots: [
            {
              projectId: targetProject.id,
              endDate: targetProject.endDate,
              memberIds: [...targetProject.memberIds],
            },
          ],
        };

        set((prev) => ({
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? { ...t, assigneeId: newAssigneeId, updatedAt: DEMO_TODAY }
              : t
          ),
          projects: prev.projects.map((p) =>
            p.id === targetTask.projectId && !p.memberIds.includes(newAssigneeId)
              ? { ...p, memberIds: [...p.memberIds, newAssigneeId] }
              : p
          ),
          undoStack: [...prev.undoStack, snapshot],
          redoStack: [],
        }));

        get().addToast({
          title: 'Đã điều phối lại người phụ trách',
          description: `[${targetTask.code}] chuyển sang ${newAssignee.name} (${preview.proposedAssignee.projectedPlannedHours}h/${preview.proposedAssignee.capacityHours}h tuần này).`,
          type: 'success',
        });
      },

      undoScheduleChange: () => {
        const state = get();
        if (state.undoStack.length === 0) return;

        const lastSnapshot = state.undoStack[state.undoStack.length - 1];
        const snapTaskIds = new Set(lastSnapshot.taskSnapshots.map((s) => s.taskId));
        const snapProjectIds = new Set(
          (lastSnapshot.projectSnapshots || []).map((p) => p.projectId)
        );

        const redoSnapshot: ScheduleHistorySnapshot = {
          id: `redo-${Date.now()}`,
          description: lastSnapshot.description,
          timestamp: new Date().toISOString(),
          taskSnapshots: state.tasks
            .filter((t) => snapTaskIds.has(t.id))
            .map((t) => ({
              taskId: t.id,
              startDate: t.startDate,
              dueDate: t.dueDate,
              predecessorIds: [...t.predecessorIds],
              status: t.status,
              assigneeId: t.assigneeId,
              progress: t.progress,
              updatedAt: t.updatedAt,
            })),
          projectSnapshots: state.projects
            .filter((p) => snapProjectIds.has(p.id))
            .map((p) => ({
              projectId: p.id,
              endDate: p.endDate,
              memberIds: [...p.memberIds],
            })),
        };

        const restoreMap = new Map(
          lastSnapshot.taskSnapshots.map((s) => [s.taskId, s])
        );
        const restoreProjectMap = new Map(
          (lastSnapshot.projectSnapshots || []).map((p) => [p.projectId, p])
        );

        set((prev) => ({
          tasks: prev.tasks.map((t) => {
            const restored = restoreMap.get(t.id);
            if (!restored) return t;
            return {
              ...t,
              startDate: restored.startDate,
              dueDate: restored.dueDate,
              predecessorIds: [...restored.predecessorIds],
              status: restored.status !== undefined ? restored.status : t.status,
              assigneeId:
                restored.assigneeId !== undefined
                  ? restored.assigneeId
                  : t.assigneeId,
              progress:
                restored.progress !== undefined ? restored.progress : t.progress,
              updatedAt:
                restored.updatedAt !== undefined
                  ? restored.updatedAt
                  : t.updatedAt,
            };
          }),
          projects: prev.projects.map((p) => {
            const restoredProj = restoreProjectMap.get(p.id);
            if (!restoredProj) return p;
            return {
              ...p,
              endDate: restoredProj.endDate,
              memberIds:
                restoredProj.memberIds !== undefined
                  ? [...restoredProj.memberIds]
                  : p.memberIds,
            };
          }),
          undoStack: prev.undoStack.slice(0, -1),
          redoStack: [...prev.redoStack, redoSnapshot],
        }));

        get().addToast({
          title: 'Đã hoàn tác (Undo) thay đổi',
          description: lastSnapshot.description,
          type: 'info',
        });
      },

      redoScheduleChange: () => {
        const state = get();
        if (state.redoStack.length === 0) return;

        const nextSnapshot = state.redoStack[state.redoStack.length - 1];
        const snapTaskIds = new Set(nextSnapshot.taskSnapshots.map((s) => s.taskId));
        const snapProjectIds = new Set(
          (nextSnapshot.projectSnapshots || []).map((p) => p.projectId)
        );

        const undoSnapshot: ScheduleHistorySnapshot = {
          id: `undo-${Date.now()}`,
          description: nextSnapshot.description,
          timestamp: new Date().toISOString(),
          taskSnapshots: state.tasks
            .filter((t) => snapTaskIds.has(t.id))
            .map((t) => ({
              taskId: t.id,
              startDate: t.startDate,
              dueDate: t.dueDate,
              predecessorIds: [...t.predecessorIds],
              status: t.status,
              assigneeId: t.assigneeId,
              progress: t.progress,
              updatedAt: t.updatedAt,
            })),
          projectSnapshots: state.projects
            .filter((p) => snapProjectIds.has(p.id))
            .map((p) => ({
              projectId: p.id,
              endDate: p.endDate,
              memberIds: [...p.memberIds],
            })),
        };

        const restoreMap = new Map(
          nextSnapshot.taskSnapshots.map((s) => [s.taskId, s])
        );
        const restoreProjectMap = new Map(
          (nextSnapshot.projectSnapshots || []).map((p) => [p.projectId, p])
        );

        set((prev) => ({
          tasks: prev.tasks.map((t) => {
            const restored = restoreMap.get(t.id);
            if (!restored) return t;
            return {
              ...t,
              startDate: restored.startDate,
              dueDate: restored.dueDate,
              predecessorIds: [...restored.predecessorIds],
              status: restored.status !== undefined ? restored.status : t.status,
              assigneeId:
                restored.assigneeId !== undefined
                  ? restored.assigneeId
                  : t.assigneeId,
              progress:
                restored.progress !== undefined ? restored.progress : t.progress,
              updatedAt:
                restored.updatedAt !== undefined
                  ? restored.updatedAt
                  : t.updatedAt,
            };
          }),
          projects: prev.projects.map((p) => {
            const restoredProj = restoreProjectMap.get(p.id);
            if (!restoredProj) return p;
            return {
              ...p,
              endDate: restoredProj.endDate,
              memberIds:
                restoredProj.memberIds !== undefined
                  ? [...restoredProj.memberIds]
                  : p.memberIds,
            };
          }),
          redoStack: prev.redoStack.slice(0, -1),
          undoStack: [...prev.undoStack, undoSnapshot],
        }));

        get().addToast({
          title: 'Đã làm lại (Redo) thay đổi',
          description: nextSnapshot.description,
          type: 'info',
        });
      },

      commitDirectScheduleChangeApi: async (taskId, newStartDate, newDueDate, description) => {
        return enqueueEntityMutation('batch', async () => {
          const state = get();
          const target = state.tasks.find((t) => t.id === taskId);
          if (!target) return;

          const preview = computeScheduleConflictPreview(
            state.tasks,
            taskId,
            newStartDate,
            newDueDate
          );
          if (preview.hasPredecessorViolation || preview.changes.length > 1) {
            set({ scheduleConflictPreview: preview });
            return;
          }

          const effectiveStart = preview.changes[0]?.newStartDate ?? newStartDate;
          const effectiveDue = preview.changes[0]?.newDueDate ?? newDueDate;

          const snapshot: ScheduleHistorySnapshot = {
            id: `hist-${Date.now()}`,
            description:
              description ||
              `Cập nhật lịch [${target.code}] (${formatDateVN(effectiveStart)} – ${formatDateVN(
                effectiveDue
              )})`,
            timestamp: new Date().toISOString(),
            taskSnapshots: [
              {
                taskId: target.id,
                startDate: target.startDate,
                dueDate: target.dueDate,
                predecessorIds: [...target.predecessorIds],
                status: target.status,
                assigneeId: target.assigneeId,
                progress: target.progress,
                updatedAt: target.updatedAt,
              },
            ],
          };

          const seq = ++latestBatchMutationSeq;
          const res = await tasksApi.batchUpdate({
            tasks: [
              {
                id: taskId,
                updates: {
                  startDate: effectiveStart,
                  dueDate: effectiveDue,
                  updatedAt: DEMO_TODAY,
                },
              },
            ],
          });
          if (seq !== latestBatchMutationSeq) return;

          invalidateInFlightTaskLoad();
          const updatedMap = new Map(res.tasks.map((t) => [t.id, t]));
          set((prev) => ({
            tasks: prev.tasks.map((t) => updatedMap.get(t.id) ?? t),
            undoStack: [...prev.undoStack, snapshot],
            redoStack: [],
            tasksApiError: null,
          }));
        });
      },

      commitScheduleConflictPreviewApi: async () => {
        return enqueueEntityMutation('batch', async () => {
          const state = get();
          const preview = state.scheduleConflictPreview;
          if (!preview) return;

          const pendingDep = preview.pendingDependency;
          const affectedIds = new Set(preview.changes.map((c) => c.taskId));
          if (pendingDep) affectedIds.add(pendingDep.taskId);

          const snapshot: ScheduleHistorySnapshot = {
            id: `hist-${Date.now()}`,
            description: `Cập nhật lịch trình (${preview.changes.length} công việc)`,
            timestamp: new Date().toISOString(),
            taskSnapshots: state.tasks
              .filter((t) => affectedIds.has(t.id))
              .map((t) => ({
                taskId: t.id,
                startDate: t.startDate,
                dueDate: t.dueDate,
                predecessorIds: [...t.predecessorIds],
                status: t.status,
                assigneeId: t.assigneeId,
                progress: t.progress,
                updatedAt: t.updatedAt,
              })),
          };

          const taskPayloads: BatchTaskUpdateItem[] = [];
          const changeMap = new Map(preview.changes.map((c) => [c.taskId, c]));
          for (const id of affectedIds) {
            const existing = state.tasks.find((t) => t.id === id);
            if (!existing) continue;
            const change = changeMap.get(id);
            const nextPreds =
              pendingDep && pendingDep.taskId === id
                ? Array.from(new Set([...existing.predecessorIds, pendingDep.predecessorId]))
                : undefined;
            taskPayloads.push({
              id,
              updates: {
                ...(change
                  ? { startDate: change.newStartDate, dueDate: change.newDueDate }
                  : {}),
                ...(nextPreds !== undefined ? { predecessorIds: nextPreds } : {}),
                updatedAt: DEMO_TODAY,
              },
            });
          }

          const seq = ++latestBatchMutationSeq;
          const res = await tasksApi.batchUpdate({ tasks: taskPayloads });
          if (seq !== latestBatchMutationSeq) return;

          invalidateInFlightTaskLoad();
          const updatedMap = new Map(res.tasks.map((t) => [t.id, t]));
          set((prev) => ({
            tasks: prev.tasks.map((t) => updatedMap.get(t.id) ?? t),
            scheduleConflictPreview: null,
            undoStack: [...prev.undoStack, snapshot],
            redoStack: [],
            tasksApiError: null,
          }));

          get().addToast({
            title: 'Đã cập nhật lịch trình & phụ thuộc',
            description: `Đã đồng bộ ${res.tasks.length} công việc vào cơ sở dữ liệu.`,
            type: 'success',
          });
        });
      },

      applyActionRescheduleResolutionApi: async (
        taskId,
        proposedStartDate,
        proposedDueDate,
        options
      ) => {
        return enqueueEntityMutation('batch', async () => {
          const state = get();
          const preview = computeActionReschedulePreview(
            state.projects,
            state.tasks,
            taskId,
            proposedStartDate,
            proposedDueDate,
            { unblockTargetTask: options?.unblockTargetTask }
          );
          if (!preview || preview.schedulePreview.changes.length === 0) return;

          const targetTask = state.tasks.find((t) => t.id === taskId);
          const project = state.projects.find((p) => p.id === preview.projectId);
          if (!targetTask || !project) return;

          const shouldUnblock =
            Boolean(options?.unblockTargetTask) && targetTask.status === 'blocked';
          const shouldExtendProjectEnd =
            options?.updateProjectEndDate !== false &&
            preview.proposedProjectEndDate > project.endDate;

          const snapshot: ScheduleHistorySnapshot = {
            id: `hist-${Date.now()}`,
            description:
              options?.description ||
              `Action Center: Điều chỉnh lịch [${targetTask.code}] "${targetTask.title}"`,
            timestamp: new Date().toISOString(),
            taskSnapshots: state.tasks
              .filter((t) => t.projectId === project.id)
              .map((t) => ({
                taskId: t.id,
                startDate: t.startDate,
                dueDate: t.dueDate,
                predecessorIds: [...t.predecessorIds],
                status: t.status,
                assigneeId: t.assigneeId,
                progress: t.progress,
                updatedAt: t.updatedAt,
              })),
            projectSnapshots: [
              {
                projectId: project.id,
                endDate: project.endDate,
                memberIds: [...project.memberIds],
              },
            ],
          };

          const taskPayloads: BatchTaskUpdateItem[] = preview.schedulePreview.changes.map((c) => ({
            id: c.taskId,
            updates: {
              startDate: c.newStartDate,
              dueDate: c.newDueDate,
              ...(shouldUnblock && c.taskId === taskId ? { status: 'in_progress' as TaskStatus } : {}),
              updatedAt: DEMO_TODAY,
            },
          }));

          const projectPayloads: BatchProjectUpdateItem[] = shouldExtendProjectEnd
            ? [{ id: project.id, updates: { endDate: preview.proposedProjectEndDate } }]
            : [];

          const seq = ++latestBatchMutationSeq;
          const res = await tasksApi.batchUpdate({
            tasks: taskPayloads,
            projects: projectPayloads,
          });
          if (seq !== latestBatchMutationSeq) return;

          invalidateInFlightProjectLoad();
          invalidateInFlightTaskLoad();
          const updatedTasksMap = new Map(res.tasks.map((t) => [t.id, t]));
          const updatedProjectsMap = new Map(res.projects.map((p) => [p.id, p]));

          set((prev) => ({
            tasks: prev.tasks.map((t) => updatedTasksMap.get(t.id) ?? t),
            projects: prev.projects.map((p) => updatedProjectsMap.get(p.id) ?? p),
            scheduleConflictPreview: null,
            undoStack: [...prev.undoStack, snapshot],
            redoStack: [],
            projectsApiError: null,
            tasksApiError: null,
          }));

          get().addToast({
            title: 'Đã áp dụng giải pháp lịch trình từ Trung tâm Hành động',
            description: `[${targetTask.code}] (${formatDateVN(
              preview.effectiveStartDate
            )} – ${formatDateVN(preview.effectiveDueDate)})`,
            type: 'success',
          });
        });
      },

      applyActionReassignResolutionApi: async (taskId, newAssigneeId, description) => {
        return enqueueEntityMutation('batch', async () => {
          const state = get();
          const preview = computeActionReassignPreview(
            state.users,
            state.projects,
            state.tasks,
            taskId,
            newAssigneeId
          );
          if (!preview) return;

          const targetTask = state.tasks.find((t) => t.id === taskId);
          const targetProject = state.projects.find((p) => p.id === targetTask?.projectId);
          const newAssignee = state.users.find((u) => u.id === newAssigneeId);
          if (!targetTask || !targetProject || !newAssignee || targetTask.assigneeId === newAssigneeId) {
            return;
          }

          const snapshot: ScheduleHistorySnapshot = {
            id: `hist-${Date.now()}`,
            description:
              description ||
              `Action Center: Điều phối [${targetTask.code}] "${targetTask.title}" sang ${newAssignee.name}`,
            timestamp: new Date().toISOString(),
            taskSnapshots: [
              {
                taskId: targetTask.id,
                startDate: targetTask.startDate,
                dueDate: targetTask.dueDate,
                predecessorIds: [...targetTask.predecessorIds],
                status: targetTask.status,
                assigneeId: targetTask.assigneeId,
                progress: targetTask.progress,
                updatedAt: targetTask.updatedAt,
              },
            ],
            projectSnapshots: [
              {
                projectId: targetProject.id,
                endDate: targetProject.endDate,
                memberIds: [...targetProject.memberIds],
              },
            ],
          };

          const shouldAddMember = !targetProject.memberIds.includes(newAssigneeId);
          const projectPayloads: BatchProjectUpdateItem[] = shouldAddMember
            ? [
                {
                  id: targetProject.id,
                  updates: { memberIds: [...targetProject.memberIds, newAssigneeId] },
                },
              ]
            : [];

          const seq = ++latestBatchMutationSeq;
          const res = await tasksApi.batchUpdate({
            tasks: [
              {
                id: taskId,
                updates: { assigneeId: newAssigneeId, updatedAt: DEMO_TODAY },
              },
            ],
            projects: projectPayloads,
          });
          if (seq !== latestBatchMutationSeq) return;

          invalidateInFlightProjectLoad();
          invalidateInFlightTaskLoad();
          const updatedTasksMap = new Map(res.tasks.map((t) => [t.id, t]));
          const updatedProjectsMap = new Map(res.projects.map((p) => [p.id, p]));

          set((prev) => ({
            tasks: prev.tasks.map((t) => updatedTasksMap.get(t.id) ?? t),
            projects: prev.projects.map((p) => updatedProjectsMap.get(p.id) ?? p),
            undoStack: [...prev.undoStack, snapshot],
            redoStack: [],
            projectsApiError: null,
            tasksApiError: null,
          }));

          get().addToast({
            title: 'Đã điều phối lại người phụ trách',
            description: `[${targetTask.code}] chuyển sang ${newAssignee.name}.`,
            type: 'success',
          });
        });
      },

      undoScheduleChangeApi: async () => {
        return enqueueEntityMutation('batch', async () => {
          const state = get();
          if (state.undoStack.length === 0) return;

          const lastSnapshot = state.undoStack[state.undoStack.length - 1];
          const snapTaskIds = new Set(lastSnapshot.taskSnapshots.map((s) => s.taskId));
          const snapProjectIds = new Set(
            (lastSnapshot.projectSnapshots || []).map((p) => p.projectId)
          );

          const redoSnapshot: ScheduleHistorySnapshot = {
            id: `redo-${Date.now()}`,
            description: lastSnapshot.description,
            timestamp: new Date().toISOString(),
            taskSnapshots: state.tasks
              .filter((t) => snapTaskIds.has(t.id))
              .map((t) => ({
                taskId: t.id,
                startDate: t.startDate,
                dueDate: t.dueDate,
                predecessorIds: [...t.predecessorIds],
                status: t.status,
                assigneeId: t.assigneeId,
                progress: t.progress,
                updatedAt: t.updatedAt,
              })),
            projectSnapshots: state.projects
              .filter((p) => snapProjectIds.has(p.id))
              .map((p) => ({
                projectId: p.id,
                endDate: p.endDate,
                memberIds: [...p.memberIds],
              })),
          };

          const taskPayloads: BatchTaskUpdateItem[] = lastSnapshot.taskSnapshots
            .filter((s) => state.tasks.some((t) => t.id === s.taskId))
            .map((s) => ({
              id: s.taskId,
              updates: {
                startDate: s.startDate,
                dueDate: s.dueDate,
                predecessorIds: [...s.predecessorIds],
                ...(s.status !== undefined ? { status: s.status } : {}),
                ...(s.assigneeId !== undefined ? { assigneeId: s.assigneeId } : {}),
                ...(s.progress !== undefined ? { progress: s.progress } : {}),
                ...(s.updatedAt !== undefined ? { updatedAt: s.updatedAt } : {}),
              },
            }));

          const projectPayloads: BatchProjectUpdateItem[] = (lastSnapshot.projectSnapshots || [])
            .filter((p) => state.projects.some((existing) => existing.id === p.projectId))
            .map((p) => ({
              id: p.projectId,
              updates: {
                endDate: p.endDate,
                ...(p.memberIds !== undefined ? { memberIds: [...p.memberIds] } : {}),
              },
            }));

          if (taskPayloads.length === 0 && projectPayloads.length === 0) return;

          const seq = ++latestBatchMutationSeq;
          const res = await tasksApi.batchUpdate({
            tasks: taskPayloads,
            projects: projectPayloads,
          });
          if (seq !== latestBatchMutationSeq) return;

          invalidateInFlightProjectLoad();
          invalidateInFlightTaskLoad();
          const updatedTasksMap = new Map(res.tasks.map((t) => [t.id, t]));
          const updatedProjectsMap = new Map(res.projects.map((p) => [p.id, p]));

          set((prev) => ({
            tasks: prev.tasks.map((t) => updatedTasksMap.get(t.id) ?? t),
            projects: prev.projects.map((p) => updatedProjectsMap.get(p.id) ?? p),
            undoStack: prev.undoStack.slice(0, -1),
            redoStack: [...prev.redoStack, redoSnapshot],
            projectsApiError: null,
            tasksApiError: null,
          }));

          get().addToast({
            title: 'Đã hoàn tác (Undo) thay đổi',
            description: lastSnapshot.description,
            type: 'info',
          });
        });
      },

      redoScheduleChangeApi: async () => {
        return enqueueEntityMutation('batch', async () => {
          const state = get();
          if (state.redoStack.length === 0) return;

          const nextSnapshot = state.redoStack[state.redoStack.length - 1];
          const snapTaskIds = new Set(nextSnapshot.taskSnapshots.map((s) => s.taskId));
          const snapProjectIds = new Set(
            (nextSnapshot.projectSnapshots || []).map((p) => p.projectId)
          );

          const undoSnapshot: ScheduleHistorySnapshot = {
            id: `undo-${Date.now()}`,
            description: nextSnapshot.description,
            timestamp: new Date().toISOString(),
            taskSnapshots: state.tasks
              .filter((t) => snapTaskIds.has(t.id))
              .map((t) => ({
                taskId: t.id,
                startDate: t.startDate,
                dueDate: t.dueDate,
                predecessorIds: [...t.predecessorIds],
                status: t.status,
                assigneeId: t.assigneeId,
                progress: t.progress,
                updatedAt: t.updatedAt,
              })),
            projectSnapshots: state.projects
              .filter((p) => snapProjectIds.has(p.id))
              .map((p) => ({
                projectId: p.id,
                endDate: p.endDate,
                memberIds: [...p.memberIds],
              })),
          };

          const taskPayloads: BatchTaskUpdateItem[] = nextSnapshot.taskSnapshots
            .filter((s) => state.tasks.some((t) => t.id === s.taskId))
            .map((s) => ({
              id: s.taskId,
              updates: {
                startDate: s.startDate,
                dueDate: s.dueDate,
                predecessorIds: [...s.predecessorIds],
                ...(s.status !== undefined ? { status: s.status } : {}),
                ...(s.assigneeId !== undefined ? { assigneeId: s.assigneeId } : {}),
                ...(s.progress !== undefined ? { progress: s.progress } : {}),
                ...(s.updatedAt !== undefined ? { updatedAt: s.updatedAt } : {}),
              },
            }));

          const projectPayloads: BatchProjectUpdateItem[] = (nextSnapshot.projectSnapshots || [])
            .filter((p) => state.projects.some((existing) => existing.id === p.projectId))
            .map((p) => ({
              id: p.projectId,
              updates: {
                endDate: p.endDate,
                ...(p.memberIds !== undefined ? { memberIds: [...p.memberIds] } : {}),
              },
            }));

          if (taskPayloads.length === 0 && projectPayloads.length === 0) return;

          const seq = ++latestBatchMutationSeq;
          const res = await tasksApi.batchUpdate({
            tasks: taskPayloads,
            projects: projectPayloads,
          });
          if (seq !== latestBatchMutationSeq) return;

          invalidateInFlightProjectLoad();
          invalidateInFlightTaskLoad();
          const updatedTasksMap = new Map(res.tasks.map((t) => [t.id, t]));
          const updatedProjectsMap = new Map(res.projects.map((p) => [p.id, p]));

          set((prev) => ({
            tasks: prev.tasks.map((t) => updatedTasksMap.get(t.id) ?? t),
            projects: prev.projects.map((p) => updatedProjectsMap.get(p.id) ?? p),
            redoStack: prev.redoStack.slice(0, -1),
            undoStack: [...prev.undoStack, undoSnapshot],
            projectsApiError: null,
            tasksApiError: null,
          }));

          get().addToast({
            title: 'Đã làm lại (Redo) thay đổi',
            description: nextSnapshot.description,
            type: 'info',
          });
        });
      },

      resetDemoData: () => {
        set({
          users: DEMO_USERS,
          projects: INITIAL_PROJECTS,
          tasks: INITIAL_TASKS,
          selectedProjectId: 'proj-mkt',
          selectedTaskId: null,
          scheduleConflictPreview: null,
          undoStack: [],
          redoStack: [],
          projectTaskSeq: {},
          toasts: [],
          globalSearchQuery: '',
        });
        get().addToast({
          title: 'Đã khôi phục dữ liệu mẫu ban đầu',
          description: 'Toàn bộ 5 dự án, 8 nhân sự và 55 công việc đã được đặt lại trạng thái chuẩn.',
          type: 'info',
        });
      },

      resetDemoDataApi: async () => {
        return enqueueEntityMutation('reset-demo', async () => {
          // Reset SQLite demo projects AND tasks atomically FIRST; do not reset local state if API fails
          const { projects: resetProjects, tasks: resetTasks } = await projectsApi.resetDemo();
          invalidateInFlightProjectLoad();
          invalidateInFlightTaskLoad();
          set({
            users: DEMO_USERS,
            projects: resetProjects,
            tasks: resetTasks,
            selectedProjectId: resetProjects.some((p) => p.id === 'proj-mkt')
              ? 'proj-mkt'
              : (resetProjects[0]?.id ?? ''),
            selectedTaskId: null,
            scheduleConflictPreview: null,
            undoStack: [],
            redoStack: [],
            projectTaskSeq: {},
            toasts: [],
            globalSearchQuery: '',
            projectsApiError: null,
            tasksApiError: null,
          });
          get().addToast({
            title: 'Đã khôi phục dữ liệu mẫu ban đầu',
            description: `Toàn bộ ${resetProjects.length} dự án và ${resetTasks.length} công việc trong SQLite đã được đặt lại trạng thái chuẩn.`,
            type: 'info',
          });
        });
      },
    }),
    {
      name: 'nexoflow-pm-demo-v1',
      storage: createJSONStorage((): StateStorage => {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage;
        }
        const memoryMap = new Map<string, string>();
        return {
          getItem: (key) => memoryMap.get(key) ?? null,
          setItem: (key, value) => {
            memoryMap.set(key, value);
          },
          removeItem: (key) => {
            memoryMap.delete(key);
          },
        };
      }),
      partialize: (state) => ({
        activeProjectView: state.activeProjectView,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    }
  )
);
