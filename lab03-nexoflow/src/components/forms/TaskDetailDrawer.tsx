import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Flag,
  GitBranch,
  Layers,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { TaskPriority, TaskStatus } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  DEMO_TODAY,
  evaluatePredecessorConstraints,
  formatDateVN,
  isTaskOverdue,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
  wouldCreateDependencyCycle,
} from '../../utils/calculations';
import { UserAvatar } from '../common/UserAvatar';

export const TaskDetailDrawer: React.FC = () => {
  const {
    selectedTaskId,
    setSelectedTaskId,
    tasks,
    projects,
    users,
    updateTaskApi,
    deleteTaskApi,
    quickAddTaskApi,
    addTaskDependencyApi,
    removeTaskDependencyApi,
    addCommentToTaskApi,
    proposeTaskScheduleChangeApi,
    addToast,
  } = useAppStore();

  const [depSearch, setDepSearch] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [commentText, setCommentText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [depError, setDepError] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftHours, setDraftHours] = useState<number>(0);
  const [draftError, setDraftError] = useState('');
  const [submittingSubtask, setSubmittingSubtask] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [deletingTask, setDeletingTask] = useState(false);

  const task = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) : undefined;

  useEffect(() => {
    if (task) {
      setDraftTitle(task.title);
      setDraftDescription(task.description);
      setDraftHours(task.estimatedHours);
      setDraftError('');
      setConfirmDelete(false);
    }
  }, [task?.id, task?.title, task?.description, task?.estimatedHours]);

  if (!selectedTaskId || !task) return null;

  const safeUpdateTask = async (
    targetId: string,
    updates: Parameters<typeof updateTaskApi>[1]
  ) => {
    try {
      setDraftError('');
      await updateTaskApi(targetId, updates);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể cập nhật công việc.';
      setDraftError(msg);
      addToast({ title: 'Cập nhật thất bại', description: msg, type: 'error' });
    }
  };

  const commitDraftsIfChanged = async (): Promise<boolean> => {
    const trimmedTitle = draftTitle.trim();
    if (!trimmedTitle) {
      setDraftError('Tên công việc không được để trống.');
      return false;
    }
    const patch: Parameters<typeof updateTaskApi>[1] = {};
    if (trimmedTitle !== task.title) patch.title = trimmedTitle;
    if (draftDescription.trim() !== task.description) {
      patch.description = draftDescription.trim();
    }
    if (!task.isMilestone && draftHours !== task.estimatedHours) {
      patch.estimatedHours = Math.max(0, Number(draftHours) || 0);
    }
    if (Object.keys(patch).length === 0) return true;

    try {
      setDraftError('');
      await updateTaskApi(task.id, patch);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu thay đổi công việc.';
      setDraftError(msg);
      addToast({ title: 'Lưu thay đổi thất bại', description: msg, type: 'error' });
      return false;
    }
  };

  const handleCloseOrSwitch = async (nextTaskId: string | null) => {
    const ok = await commitDraftsIfChanged();
    if (ok) {
      setSelectedTaskId(nextTaskId);
    }
  };

  const project = projects.find((p) => p.id === task.projectId);
  const projectTasks = tasks.filter((t) => t.projectId === task.projectId);
  const subtasks = projectTasks.filter((t) => t.parentId === task.id);
  const parentTask = task.parentId
    ? projectTasks.find((t) => t.id === task.parentId)
    : null;

  const predecessors = task.predecessorIds
    .map((id) => projectTasks.find((t) => t.id === id))
    .filter(Boolean);

  const dependents = projectTasks.filter((t) => t.predecessorIds.includes(task.id));

  const candidatePredecessors = projectTasks.filter(
    (t) =>
      t.id !== task.id &&
      t.parentId !== task.id &&
      !task.predecessorIds.includes(t.id) &&
      (depSearch.trim() === '' ||
        t.title.toLowerCase().includes(depSearch.toLowerCase()) ||
        t.code.toLowerCase().includes(depSearch.toLowerCase()))
  );

  const overdue = isTaskOverdue(task, DEMO_TODAY);
  const fsConstraint = evaluatePredecessorConstraints(
    projectTasks,
    task.predecessorIds,
    task.startDate,
    task.dueDate,
    task.isMilestone
  );

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingSubtask || !newSubtaskTitle.trim()) return;
    setSubmittingSubtask(true);
    try {
      await quickAddTaskApi({
        projectId: task.projectId,
        phaseId: task.phaseId,
        parentId: task.id,
        title: newSubtaskTitle.trim(),
        assigneeId: task.assigneeId,
        startDate: task.startDate,
        dueDate: task.dueDate,
        estimatedHours: 8,
        priority: task.priority,
      });
      setNewSubtaskTitle('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể tạo công việc con.';
      setDraftError(msg);
      addToast({ title: 'Thêm công việc con thất bại', description: msg, type: 'error' });
    } finally {
      setSubmittingSubtask(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingComment || !commentText.trim()) return;
    setSubmittingComment(true);
    try {
      await addCommentToTaskApi(task.id, commentText.trim());
      setCommentText('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể gửi bình luận.';
      setDraftError(msg);
      addToast({ title: 'Gửi bình luận thất bại', description: msg, type: 'error' });
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleSelectPredecessor = async (predId: string) => {
    setDepError('');
    try {
      const res = await addTaskDependencyApi(task.id, predId);
      if (!res.ok) {
        setDepError(res.message);
      } else {
        setDepSearch('');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể thêm phụ thuộc.';
      setDepError(msg);
      addToast({ title: 'Thêm phụ thuộc thất bại', description: msg, type: 'error' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px] no-print">
      <div
        className="fixed inset-0"
        onClick={() => void handleCloseOrSwitch(null)}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Top bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-slate-200/80 text-slate-700">
              {task.code}
            </span>
            {project && (
              <span className="text-xs text-slate-500 truncate">{project.name}</span>
            )}
            {task.isMilestone && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                <Flag className="w-3 h-3 fill-amber-500" /> Cột mốc
              </span>
            )}
            {overdue && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700">
                <AlertCircle className="w-3 h-3" /> Quá hạn
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                title="Xóa công việc"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                <span className="text-[11px] text-rose-700 font-medium">Xóa?</span>
                <button
                  disabled={deletingTask}
                  onClick={async () => {
                    setDeletingTask(true);
                    try {
                      await deleteTaskApi(task.id);
                    } catch (err) {
                      const msg =
                        err instanceof Error ? err.message : 'Không thể xóa công việc.';
                      setDraftError(msg);
                      addToast({
                        title: 'Xóa công việc thất bại',
                        description: msg,
                        type: 'error',
                      });
                    } finally {
                      setDeletingTask(false);
                    }
                  }}
                  className="text-[11px] font-bold text-rose-700 hover:underline px-1 disabled:opacity-50"
                >
                  {deletingTask ? 'Đang xóa...' : 'Xác nhận'}
                </button>
                <button
                  disabled={deletingTask}
                  onClick={() => setConfirmDelete(false)}
                  className="text-[11px] text-slate-500 px-1"
                >
                  Hủy
                </button>
              </div>
            )}
            <button
              onClick={() => void handleCloseOrSwitch(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Đóng chi tiết"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {draftError && (
            <div
              role="alert"
              className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{draftError}</span>
            </div>
          )}

          {/* Parent task link if subtask */}
          {parentTask && (
            <div className="flex items-center gap-2 text-xs bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
              <span className="text-slate-500">Thuộc công việc cha:</span>
              <button
                onClick={() => void handleCloseOrSwitch(parentTask.id)}
                className="font-semibold text-indigo-600 hover:underline truncate"
              >
                [{parentTask.code}] {parentTask.title}
              </button>
            </div>
          )}

          {/* Task Title (draft saved on blur / Enter) */}
          <div>
            <input
              type="text"
              aria-label="Tiêu đề công việc"
              value={draftTitle}
              onChange={(e) => {
                setDraftTitle(e.target.value);
                if (draftError) setDraftError('');
              }}
              onBlur={() => void commitDraftsIfChanged()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              className="w-full text-base font-bold text-slate-900 border-0 border-b border-transparent hover:border-slate-200 focus:border-indigo-600 focus:outline-none pb-1 transition-colors"
            />
          </div>

          {/* Primary Quick Controls Grid */}
          <div className="grid grid-cols-2 gap-3.5 bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Trạng thái
              </label>
              <select
                value={task.status}
                onChange={(e) =>
                  void safeUpdateTask(task.id, { status: e.target.value as TaskStatus })
                }
                className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-600"
              >
                {(Object.keys(TASK_STATUS_CONFIG) as TaskStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {TASK_STATUS_CONFIG[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Người phụ trách
              </label>
              <select
                value={task.assigneeId || ''}
                onChange={(e) =>
                  void safeUpdateTask(task.id, {
                    assigneeId: e.target.value ? e.target.value : null,
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-600"
              >
                <option value="">-- Chưa phân công --</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.weeklyCapacityHours}h/tuần)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Ngày bắt đầu
              </label>
              <input
                type="date"
                value={task.startDate}
                onChange={(e) => {
                  const newStart = e.target.value;
                  if (!newStart) return;
                  const newDue = newStart > task.dueDate ? newStart : task.dueDate;
                  void proposeTaskScheduleChangeApi(task.id, newStart, newDue).catch((err) => {
                    const msg = err instanceof Error ? err.message : 'Không thể cập nhật ngày.';
                    setDraftError(msg);
                    addToast({ title: 'Cập nhật lịch thất bại', description: msg, type: 'error' });
                  });
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Hạn hoàn thành
              </label>
              <input
                type="date"
                value={task.dueDate}
                onChange={(e) => {
                  const newDue = e.target.value;
                  if (!newDue) return;
                  const newStart = newDue < task.startDate ? newDue : task.startDate;
                  void proposeTaskScheduleChangeApi(task.id, newStart, newDue).catch((err) => {
                    const msg = err instanceof Error ? err.message : 'Không thể cập nhật ngày.';
                    setDraftError(msg);
                    addToast({ title: 'Cập nhật lịch thất bại', description: msg, type: 'error' });
                  });
                }}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-600"
              />
            </div>

            {fsConstraint.minRequiredStartDate &&
              fsConstraint.controllingPredecessor && (
                <div className="col-span-2 px-2.5 py-1.5 rounded-lg bg-indigo-50/80 border border-indigo-200/80 text-[11px] text-indigo-900 flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>
                    Ràng buộc FS: Bắt đầu từ{' '}
                    <strong className="font-mono">
                      ≥ {formatDateVN(fsConstraint.minRequiredStartDate)}
                    </strong>{' '}
                    (sau [{fsConstraint.controllingPredecessor.code}] hạn{' '}
                    {formatDateVN(fsConstraint.controllingPredecessor.dueDate)})
                  </span>
                </div>
              )}
          </div>

          {/* Advanced Details (Priority, Phase, Effort, Progress, Milestone toggle) */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Thông số Chi tiết & Nỗ lực Ước tính</span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Mức độ ưu tiên</label>
                <select
                  value={task.priority}
                  onChange={(e) =>
                    void safeUpdateTask(task.id, { priority: e.target.value as TaskPriority })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                >
                  {(Object.keys(TASK_PRIORITY_CONFIG) as TaskPriority[]).map((p) => (
                    <option key={p} value={p}>
                      {TASK_PRIORITY_CONFIG[p].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Thời lượng ước tính (giờ)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={500}
                    disabled={task.isMilestone}
                    value={draftHours}
                    onChange={(e) =>
                      setDraftHours(Math.max(0, Number(e.target.value) || 0))
                    }
                    onBlur={() => void commitDraftsIfChanged()}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white disabled:bg-slate-100"
                  />
                  <Clock className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2" />
                </div>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs text-slate-600 mb-1">Giai đoạn</label>
                <select
                  value={task.phaseId}
                  onChange={(e) => void safeUpdateTask(task.id, { phaseId: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                >
                  {project?.phases.map((ph) => (
                    <option key={ph.id} value={ph.id}>
                      {ph.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Progress Slider */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700">Tiến độ hoàn thành</span>
                <span className="font-mono font-bold text-indigo-600">{task.progress}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={task.progress}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  void safeUpdateTask(task.id, {
                    progress: val,
                    status: val === 100 ? 'completed' : task.status === 'completed' ? 'in_progress' : task.status,
                  });
                }}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex items-center justify-between mt-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(task.isMilestone)}
                    onChange={(e) =>
                      void safeUpdateTask(task.id, {
                        isMilestone: e.target.checked,
                        estimatedHours: e.target.checked ? 0 : task.estimatedHours || 8,
                        dueDate: e.target.checked ? task.startDate : task.dueDate,
                      })
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Đánh dấu là Cột mốc quan trọng (Milestone)</span>
                </label>
              </div>
            </div>

            {/* Description (draft saved on blur) */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mô tả chi tiết & Tiêu chí nghiệm thu
              </label>
              <textarea
                rows={3}
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                onBlur={() => void commitDraftsIfChanged()}
                placeholder="Nhập ghi chú, tài liệu đính kèm hoặc yêu cầu đầu ra..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-600 leading-relaxed"
              />
            </div>
          </div>

          {/* DEPENDENCIES SECTION ("Làm sau công việc...") */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-indigo-600" />
                <span>Quan hệ Phụ thuộc (“Làm sau công việc…”)</span>
              </h4>
              <span className="text-[11px] text-slate-400">Finish-to-Start (FS)</span>
            </div>

            {depError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{depError}</span>
              </div>
            )}

            {/* Existing Predecessors */}
            {predecessors.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-slate-500 font-medium">
                  Công việc này bắt đầu sau khi hoàn thành:
                </p>
                {predecessors.map((pred) => {
                  if (!pred) return null;
                  return (
                    <div
                      key={pred.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-200/80 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-indigo-700">
                            {pred.code}
                          </span>
                          <button
                            onClick={() => setSelectedTaskId(pred.id)}
                            className="font-medium text-slate-800 hover:text-indigo-600 truncate"
                          >
                            {pred.title}
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Hạn hoàn thành: {formatDateVN(pred.dueDate)} •{' '}
                          {TASK_STATUS_CONFIG[pred.status].label}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          void removeTaskDependencyApi(task.id, pred.id).catch((err) => {
                            const msg =
                              err instanceof Error ? err.message : 'Không thể gỡ phụ thuộc.';
                            setDepError(msg);
                            addToast({
                              title: 'Gỡ phụ thuộc thất bại',
                              description: msg,
                              type: 'error',
                            });
                          })
                        }
                        className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        title="Gỡ phụ thuộc"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                Chưa có công việc tiền nhiệm nào.
              </p>
            )}

            {/* Searchable selector to add a predecessor */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                + Thêm điều kiện “Làm sau công việc…”
              </label>
              <input
                type="text"
                value={depSearch}
                onChange={(e) => setDepSearch(e.target.value)}
                placeholder="Tìm theo mã hoặc tên công việc trong dự án..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-600 mb-2"
              />
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 bg-white rounded-lg border border-slate-200">
                {candidatePredecessors.slice(0, 8).map((cand) => {
                  const isCycle = wouldCreateDependencyCycle(tasks, task.id, cand.id);
                  return (
                    <button
                      type="button"
                      key={cand.id}
                      disabled={isCycle}
                      onClick={() => handleSelectPredecessor(cand.id)}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${
                        isCycle
                          ? 'opacity-50 cursor-not-allowed bg-slate-50'
                          : 'hover:bg-indigo-50/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-mono text-[11px] text-slate-500 mr-1.5">
                          [{cand.code}]
                        </span>
                        <span className="font-medium text-slate-800 truncate">
                          {cand.title}
                        </span>
                      </div>
                      {isCycle ? (
                        <span className="text-[10px] text-rose-600 font-medium shrink-0">
                          Vòng lặp
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-mono shrink-0">
                          Hạn {formatDateVN(cand.dueDate, 'dd/MM')}
                        </span>
                      )}
                    </button>
                  );
                })}
                {candidatePredecessors.length === 0 && (
                  <p className="p-2.5 text-center text-xs text-slate-400">
                    Không tìm thấy công việc phù hợp.
                  </p>
                )}
              </div>
            </div>

            {/* Downstream dependents info */}
            {dependents.length > 0 && (
              <div className="pt-1">
                <p className="text-[11px] text-slate-500 font-medium mb-1">
                  Các công việc phụ thuộc vào công việc này ({dependents.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {dependents.map((dep) => (
                    <button
                      key={dep.id}
                      onClick={() => setSelectedTaskId(dep.id)}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 font-medium"
                    >
                      → [{dep.code}] {dep.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* SUBTASKS SECTION (supports multi-level subtask hierarchies) */}
          {!task.isMilestone && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Công việc con (Subtasks: {subtasks.length})</span>
                </h4>
              </div>

              {subtasks.length > 0 && (
                <div className="space-y-1.5">
                  {subtasks.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={st.status === 'completed'}
                          onChange={(e) =>
                            void safeUpdateTask(st.id, {
                              status: e.target.checked ? 'completed' : 'in_progress',
                              progress: e.target.checked ? 100 : 50,
                            })
                          }
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <button
                          onClick={() => void handleCloseOrSwitch(st.id)}
                          className={`truncate text-left font-medium hover:text-indigo-600 ${
                            st.status === 'completed'
                              ? 'line-through text-slate-400'
                              : 'text-slate-800'
                          }`}
                        >
                          {st.title}
                        </button>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">
                        {st.estimatedHours}h
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddSubtask} className="flex gap-2">
                <input
                  type="text"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Thêm nhanh công việc con..."
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-600"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm
                </button>
              </form>
            </div>
          )}

          {/* COMMENTS SECTION */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
              <span>Trao đổi & Ghi chú ({task.comments.length})</span>
            </h4>

            <div className="space-y-2.5">
              {task.comments.map((cm) => {
                const author = users.find((u) => u.id === cm.userId);
                return (
                  <div
                    key={cm.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <UserAvatar user={author} size="xs" showName />
                      <span className="text-[10px] text-slate-400">
                        {formatDateVN(cm.createdAt.slice(0, 10))}
                      </span>
                    </div>
                    <p className="text-slate-700 pl-7 leading-relaxed">{cm.text}</p>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Viết bình luận cập nhật tiến độ..."
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-600"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 inline-flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" /> Gửi
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
