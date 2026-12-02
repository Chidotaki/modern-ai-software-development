import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  Calendar,
  Clock,
  Flag,
  GitBranch,
  GripVertical,
} from 'lucide-react';
import { Task, TaskStatus } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  DEMO_TODAY,
  formatDateVN,
  isTaskOverdue,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';

interface ProjectBoardViewProps {
  tasks: Task[];
}

const BOARD_COLUMNS: TaskStatus[] = [
  'todo',
  'in_progress',
  'review',
  'blocked',
  'completed',
];

export const ProjectBoardView: React.FC<ProjectBoardViewProps> = ({ tasks }) => {
  const { users, updateTaskApi, setSelectedTaskId, addToast } = useAppStore();
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnColumn = async (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);
    setDragOverColumn(null);

    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === targetStatus) return;

    try {
      await updateTaskApi(taskId, {
        status: targetStatus,
        progress: targetStatus === 'completed' ? 100 : task.progress,
      });

      addToast({
        title: `Đã chuyển sang "${TASK_STATUS_CONFIG[targetStatus].label}"`,
        description: `[${task.code}] ${task.title}`,
        type: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Cập nhật trạng thái thất bại',
        description: err instanceof Error ? err.message : 'Không thể chuyển trạng thái.',
        type: 'error',
      });
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5 items-start">
      {BOARD_COLUMNS.map((status) => {
        const colConfig = TASK_STATUS_CONFIG[status];
        const colTasks = tasks.filter((t) => t.status === status);
        const totalHours = colTasks.reduce((s, t) => s + (t.estimatedHours || 0), 0);
        const isOver = dragOverColumn === status;

        return (
          <div
            key={status}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverColumn !== status) setDragOverColumn(status);
            }}
            onDragLeave={() => setDragOverColumn(null)}
            onDrop={(e) => handleDropOnColumn(e, status)}
            className={`rounded-2xl border p-3 transition-all min-h-[420px] flex flex-col ${
              isOver
                ? 'bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/20'
                : 'bg-slate-100/75 border-slate-200/90'
            }`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between px-1 pb-3 mb-2 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${colConfig.dotClass}`} />
                <h3 className="text-xs font-bold text-slate-800">{colConfig.label}</h3>
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-white border border-slate-200 text-slate-700">
                  {colTasks.length}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">{totalHours}h</span>
            </div>

            {/* Cards */}
            <div className="space-y-2.5 flex-1">
              {colTasks.map((task) => {
                const assignee = users.find((u) => u.id === task.assigneeId);
                const overdue = isTaskOverdue(task, DEMO_TODAY);

                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, task.id)}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverColumn(null);
                    }}
                    className={`bg-white rounded-xl border p-3 shadow-2xs hover:shadow-md transition-all cursor-grab active:cursor-grabbing ${
                      draggedTaskId === task.id
                        ? 'opacity-40 border-indigo-400'
                        : 'border-slate-200/90 hover:border-indigo-300'
                    }`}
                  >
                    {/* Card Top: Code, Priority & Accessible Status Dropdown */}
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <div className="flex items-center gap-1.5">
                        <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        <span className="font-mono text-[10px] font-semibold text-slate-400">
                          {task.code}
                        </span>
                        {task.isMilestone && (
                          <Flag className="w-3 h-3 text-amber-500 fill-amber-500" />
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${
                            TASK_PRIORITY_CONFIG[task.priority].badgeClass
                          }`}
                        >
                          {TASK_PRIORITY_CONFIG[task.priority].label}
                        </span>

                        {/* Non-drag accessible status switcher */}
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
                          className="text-[10px] bg-slate-50 border border-slate-200 rounded px-1 py-0.5 text-slate-600 hover:border-indigo-400 focus:outline-none cursor-pointer"
                          title="Chuyển cột trạng thái (Thao tác nhanh không cần kéo thả)"
                        >
                          {BOARD_COLUMNS.map((st) => (
                            <option key={st} value={st}>
                              → {TASK_STATUS_CONFIG[st].label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Title */}
                    <button
                      type="button"
                      onClick={() => setSelectedTaskId(task.id)}
                      className="text-left text-xs font-semibold text-slate-900 hover:text-indigo-600 line-clamp-2 leading-snug mb-2.5"
                    >
                      {task.title}
                    </button>

                    {/* Progress bar */}
                    <div className="flex items-center gap-2 mb-2.5">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${task.progress}%`,
                            backgroundColor: colConfig.barColor,
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        {task.progress}%
                      </span>
                    </div>

                    {/* Card Footer: Due Date, Hours, Assignee */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 font-mono ${
                            overdue
                              ? 'text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded'
                              : 'text-slate-500'
                          }`}
                        >
                          {overdue ? (
                            <AlertCircle className="w-3 h-3" />
                          ) : (
                            <Calendar className="w-3 h-3" />
                          )}
                          {formatDateVN(task.dueDate, 'dd/MM')}
                        </span>
                        {!task.isMilestone && (
                          <span className="inline-flex items-center gap-0.5 text-slate-400 font-mono">
                            <Clock className="w-3 h-3" />
                            {task.estimatedHours}h
                          </span>
                        )}
                        {task.predecessorIds.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-indigo-600 font-mono">
                            <GitBranch className="w-3 h-3" />
                            {task.predecessorIds.length}
                          </span>
                        )}
                      </div>

                      <UserAvatar user={assignee} size="xs" />
                    </div>
                  </div>
                );
              })}

              {colTasks.length === 0 && (
                <div className="h-36 rounded-xl border border-dashed border-slate-300 flex items-center justify-center p-4 text-center">
                  <p className="text-xs text-slate-400">
                    Kéo thả thẻ công việc vào cột <strong>{colConfig.label}</strong>
                  </p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
