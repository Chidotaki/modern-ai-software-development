import React, { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';
import { TaskStatus } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  DEMO_TODAY,
  formatDateVN,
  getCalculableWorkTasks,
  isTaskOverdue,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';

export const MyTasksPage: React.FC = () => {
  const {
    users,
    projects,
    tasks,
    currentUserId,
    setCurrentUserId,
    updateTaskApi,
    addToast,
    setSelectedTaskId,
  } = useAppStore();

  const [tab, setTab] = useState<'active' | 'overdue' | 'completed'>('active');

  const currentUser = users.find((u) => u.id === currentUserId) || users[0];
  const userTasks = getCalculableWorkTasks(tasks).filter(
    (t) => t.assigneeId === currentUser.id && t.status !== 'cancelled'
  );

  const activeTasks = userTasks.filter((t) => t.status !== 'completed');
  const overdueTasks = activeTasks.filter((t) => isTaskOverdue(t, DEMO_TODAY));
  const completedTasks = userTasks.filter((t) => t.status === 'completed');

  const displayedTasks =
    tab === 'active'
      ? activeTasks
      : tab === 'overdue'
      ? overdueTasks
      : completedTasks;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px] w-full mx-auto">
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <UserAvatar user={currentUser} size="lg" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Việc của tôi — {currentUser.name}
            </h1>
            <p className="text-xs text-slate-500">
              {currentUser.role} ({currentUser.department}) • Định mức:{' '}
              <strong>{currentUser.weeklyCapacityHours}h/tuần</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Xem theo nhân sự:</span>
          <select
            value={currentUser.id}
            onChange={(e) => setCurrentUserId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
            tab === 'active'
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          Đang thực hiện & Cần làm ({activeTasks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('overdue')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
            tab === 'overdue'
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-white text-rose-700 border-rose-200'
          }`}
        >
          Quá hạn ({overdueTasks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('completed')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
            tab === 'completed'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white text-emerald-700 border-emerald-200'
          }`}
        >
          Đã hoàn thành ({completedTasks.length})
        </button>
      </div>

      {/* Tasks List */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs divide-y divide-slate-100">
        {displayedTasks.map((task) => {
          const proj = projects.find((p) => p.id === task.projectId);
          const overdue = isTaskOverdue(task, DEMO_TODAY);
          return (
            <div
              key={task.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-indigo-600">
                    [{task.code}]
                  </span>
                  {proj && (
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium">
                      {proj.name}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                      TASK_PRIORITY_CONFIG[task.priority].badgeClass
                    }`}
                  >
                    {TASK_PRIORITY_CONFIG[task.priority].label}
                  </span>
                  {overdue && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                      <AlertCircle className="w-3 h-3" /> Quá hạn
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTaskId(task.id)}
                  className="text-left text-sm font-bold text-slate-900 hover:text-indigo-600"
                >
                  {task.title}
                </button>
                <p className="text-xs text-slate-500 line-clamp-1">
                  {task.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs">
                <span className="font-mono text-slate-600 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {task.estimatedHours}h
                </span>
                <span className="font-mono text-slate-600 inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Hạn: {formatDateVN(task.dueDate)}
                </span>

                <select
                  aria-label={`Trạng thái ${task.title}`}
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
                  className={`text-xs font-semibold px-3 py-1.5 rounded-full border cursor-pointer ${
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

                <button
                  type="button"
                  onClick={() => setSelectedTaskId(task.id)}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                  title="Mở chi tiết"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}

        {displayedTasks.length === 0 && (
          <div className="p-10 text-center text-xs text-slate-400">
            Không có công việc nào trong mục này.
          </div>
        )}
      </div>
    </div>
  );
};
