import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Columns3,
  Flag,
  GitBranch,
  Layers,
  MessageSquare,
  SlidersHorizontal,
} from 'lucide-react';
import { Project, Task, TaskStatus } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  DEMO_TODAY,
  formatDateVN,
  getParentTaskRollup,
  isTaskOverdue,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';

interface ProjectListViewProps {
  project: Project;
  tasks: Task[];
  allProjectTasks: Task[];
}

export const ProjectListView: React.FC<ProjectListViewProps> = ({
  project,
  tasks,
  allProjectTasks,
}) => {
  const { users, updateTaskApi, setSelectedTaskId, addToast } = useAppStore();
  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});
  const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});
  // Progressive Disclosure (P1-03): Default to clean 4 core columns; user can toggle extended columns
  const [showExtendedColumns, setShowExtendedColumns] = useState<boolean>(false);

  const togglePhase = (phaseId: string) =>
    setCollapsedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));

  const toggleParent = (taskId: string) =>
    setCollapsedParents((prev) => ({ ...prev, [taskId]: !prev[taskId] }));

  const topLevelTasks = tasks.filter((t) => !t.parentId);

  if (tasks.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
        <Layers className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <h3 className="text-sm font-bold text-slate-800">
          Không tìm thấy công việc phù hợp với bộ lọc hiện tại
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Hãy thử xóa bộ lọc hoặc sử dụng thanh Thêm Nhanh (Quick Add) phía trên để tạo công việc mới.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Progressive Disclosure Column Toggle Bar */}
      <div className="flex items-center justify-between px-1 text-xs">
        <span className="text-slate-500">
          Hiển thị <strong>{tasks.length}</strong> hạng mục theo cấu trúc giai đoạn
        </span>
        <button
          type="button"
          onClick={() => setShowExtendedColumns(!showExtendedColumns)}
          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            showExtendedColumns
              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
          title="Chuyển đổi giữa chế độ cột cơ bản (tối giản) và chế độ đầy đủ thông số kỹ thuật"
        >
          <Columns3 className="w-3.5 h-3.5" />
          <span>
            {showExtendedColumns
              ? 'Cột hiển thị: Đầy đủ (7 cột)'
              : 'Cột hiển thị: Cơ bản (+Hiện Ưu tiên, Giờ, Tiến độ)'}
          </span>
        </button>
      </div>

      {project.phases
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((phase) => {
          const phaseTopTasks = topLevelTasks.filter((t) => t.phaseId === phase.id);
          if (phaseTopTasks.length === 0) return null;

          const isPhaseCollapsed = Boolean(collapsedPhases[phase.id]);

          return (
            <div
              key={phase.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden"
            >
              {/* Phase Header */}
              <div
                onClick={() => togglePhase(phase.id)}
                className="px-4 py-3 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between cursor-pointer hover:bg-slate-100/70 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  {isPhaseCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: phase.color }}
                  />
                  <h3 className="text-xs font-bold text-slate-900">{phase.name}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-slate-200/80 text-slate-700">
                    {phaseTopTasks.length} hạng mục
                  </span>
                </div>
              </div>

              {/* Tasks Table */}
              {!isPhaseCollapsed && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-white">
                        <th className="py-2.5 pl-4 pr-3 min-w-[260px]">Công việc</th>
                        <th className="py-2.5 px-3 w-40">Trạng thái</th>
                        <th className="py-2.5 px-3 w-44">Người phụ trách</th>
                        <th className="py-2.5 px-3 w-40">Hạn hoàn thành</th>
                        {showExtendedColumns && (
                          <>
                            <th className="py-2.5 px-3 w-24">Ưu tiên</th>
                            <th className="py-2.5 px-3 w-24 text-right">Nỗ lực</th>
                            <th className="py-2.5 pl-3 pr-4 w-32">Tiến độ</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {phaseTopTasks.map((task) => {
                        const childTasks = tasks.filter((st) => st.parentId === task.id);
                        const rollup = getParentTaskRollup(task, allProjectTasks);
                        const isParentCollapsed = Boolean(collapsedParents[task.id]);

                        const renderRow = (rowTask: Task, isSubtask = false) => {
                          const overdue = isTaskOverdue(rowTask, DEMO_TODAY);
                          const assignee = users.find((u) => u.id === rowTask.assigneeId);
                          const rowRollup = getParentTaskRollup(rowTask, allProjectTasks);

                          return (
                            <tr
                              key={rowTask.id}
                              className={`group transition-colors hover:bg-indigo-50/35 ${
                                isSubtask ? 'bg-slate-50/45' : ''
                              }`}
                            >
                              {/* Title & Hierarchy cell */}
                              <td className="py-2.5 pl-4 pr-3">
                                <div
                                  className={`flex items-center gap-2 ${
                                    isSubtask ? 'pl-6' : ''
                                  }`}
                                >
                                  {!isSubtask && childTasks.length > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => toggleParent(rowTask.id)}
                                      className="p-0.5 rounded hover:bg-slate-200 text-slate-500 shrink-0"
                                      title="Mở/Đóng công việc con"
                                    >
                                      {isParentCollapsed ? (
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  ) : (
                                    <span className="w-4 shrink-0 text-slate-300 text-center">
                                      {isSubtask ? '↳' : ''}
                                    </span>
                                  )}

                                  {rowTask.isMilestone && (
                                    <Flag className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                                  )}

                                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                    {rowTask.code}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => setSelectedTaskId(rowTask.id)}
                                    className={`text-left font-medium hover:text-indigo-600 transition-colors line-clamp-1 ${
                                      rowTask.status === 'completed'
                                        ? 'line-through text-slate-400'
                                        : rowTask.isMilestone
                                        ? 'font-bold text-amber-900'
                                        : 'text-slate-900'
                                    }`}
                                  >
                                    {rowTask.title}
                                  </button>

                                  {!isSubtask && childTasks.length > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-600 shrink-0">
                                      {rollup.completedChildCount}/{rollup.childCount} con
                                    </span>
                                  )}

                                  {rowTask.predecessorIds.length > 0 && (
                                    <span
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 text-[10px] font-mono shrink-0"
                                      title={`Phụ thuộc vào ${rowTask.predecessorIds.length} công việc trước`}
                                    >
                                      <GitBranch className="w-3 h-3" />
                                      {rowTask.predecessorIds.length}
                                    </span>
                                  )}

                                  {rowTask.comments.length > 0 && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 shrink-0">
                                      <MessageSquare className="w-3 h-3" />
                                      {rowTask.comments.length}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Inline Status Editing */}
                              <td className="py-2.5 px-3">
                                <select
                                  aria-label={`Trạng thái của ${rowTask.title}`}
                                  value={rowTask.status}
                                  onChange={(e) =>
                                    void updateTaskApi(rowTask.id, {
                                      status: e.target.value as TaskStatus,
                                    }).catch((err) =>
                                      addToast({
                                        title: 'Cập nhật trạng thái thất bại',
                                        description:
                                          err instanceof Error
                                            ? err.message
                                            : 'Không thể cập nhật.',
                                        type: 'error',
                                      })
                                    )
                                  }
                                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none ${
                                    TASK_STATUS_CONFIG[rowTask.status].badgeClass
                                  }`}
                                >
                                  {(Object.keys(TASK_STATUS_CONFIG) as TaskStatus[]).map(
                                    (st) => (
                                      <option
                                        key={st}
                                        value={st}
                                        className="bg-white text-slate-800"
                                      >
                                        {TASK_STATUS_CONFIG[st].label}
                                      </option>
                                    )
                                  )}
                                </select>
                              </td>

                              {/* Inline Assignee Editing */}
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2">
                                  <UserAvatar user={assignee} size="xs" />
                                  <select
                                    aria-label={`Người phụ trách ${rowTask.title}`}
                                    value={rowTask.assigneeId || ''}
                                    onChange={(e) =>
                                      void updateTaskApi(rowTask.id, {
                                        assigneeId: e.target.value ? e.target.value : null,
                                      }).catch((err) =>
                                        addToast({
                                          title: 'Cập nhật người phụ trách thất bại',
                                          description:
                                            err instanceof Error
                                              ? err.message
                                              : 'Không thể cập nhật.',
                                          type: 'error',
                                        })
                                      )
                                    }
                                    className="text-xs font-medium text-slate-700 bg-transparent hover:bg-slate-100 rounded px-1.5 py-1 focus:outline-none cursor-pointer max-w-[130px] truncate"
                                  >
                                    <option value="">Chưa gán</option>
                                    {users.map((u) => (
                                      <option key={u.id} value={u.id}>
                                        {u.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </td>

                              {/* Dates, Overdue & Quick Detail Action */}
                              <td className="py-2.5 px-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex flex-col">
                                    <span
                                      className={`font-mono text-[11px] ${
                                        overdue
                                          ? 'text-rose-600 font-bold'
                                          : 'text-slate-700'
                                      }`}
                                    >
                                      {formatDateVN(rowTask.dueDate, 'dd/MM/yyyy')}
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      Từ {formatDateVN(rowTask.startDate, 'dd/MM')}
                                      {overdue ? ' • Quá hạn' : ''}
                                    </span>
                                  </div>
                                  {!showExtendedColumns && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedTaskId(rowTask.id)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                                      title="Mở chi tiết, giờ ước tính & phụ thuộc"
                                    >
                                      <SlidersHorizontal className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>

                              {/* Optional Extended Columns (Priority, Effort, Progress) */}
                              {showExtendedColumns && (
                                <>
                                  <td className="py-2.5 px-3">
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                                        TASK_PRIORITY_CONFIG[rowTask.priority].badgeClass
                                      }`}
                                    >
                                      {TASK_PRIORITY_CONFIG[rowTask.priority].label}
                                    </span>
                                  </td>

                                  <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600">
                                    {rowTask.isMilestone ? (
                                      <span className="text-[10px] text-amber-600">Mốc</span>
                                    ) : (
                                      `${rowRollup.estimatedHours}h`
                                    )}
                                  </td>

                                  <td className="py-2.5 pl-3 pr-4">
                                    <div className="flex items-center gap-2">
                                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                          className="h-full rounded-full transition-all"
                                          style={{
                                            width: `${rowRollup.progress}%`,
                                            backgroundColor:
                                              TASK_STATUS_CONFIG[rowTask.status].barColor,
                                          }}
                                        />
                                      </div>
                                      <span className="font-mono text-[11px] text-slate-500 w-8 text-right">
                                        {rowRollup.progress}%
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setSelectedTaskId(rowTask.id)}
                                        className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                                        title="Mở chi tiết & phụ thuộc"
                                      >
                                        <SlidersHorizontal className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </>
                              )}
                            </tr>
                          );
                        };

                        return (
                          <React.Fragment key={task.id}>
                            {renderRow(task, false)}
                            {!isParentCollapsed &&
                              childTasks.map((sub) => renderRow(sub, true))}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
};
