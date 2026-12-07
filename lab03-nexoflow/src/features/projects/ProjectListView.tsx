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
      <div className="bg-ledger-surface rounded-[10px] border border-ledger-hairline p-10 text-center">
        <Layers className="w-9 h-9 text-ledger-hairline mx-auto mb-3" aria-hidden="true" />
        <h2 className="text-[15px] font-semibold text-ledger-ink">
          Không tìm thấy công việc phù hợp với bộ lọc hiện tại
        </h2>
        <p className="text-sm text-ledger-muted mt-1">
          Hãy thử xóa bộ lọc hoặc sử dụng thanh Thêm Nhanh (Quick Add) phía trên để tạo công việc mới.
        </p>
      </div>
    );
  }

  const visiblePhases = project.phases
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((phase) => ({
      phase,
      phaseTopTasks: topLevelTasks.filter((t) => t.phaseId === phase.id),
    }))
    .filter((entry) => entry.phaseTopTasks.length > 0);

  const colCount = showExtendedColumns ? 7 : 4;

  return (
    <div className="space-y-2.5">
      {/* Compact Ledger Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[13px]">
        <span className="text-ledger-muted">
          Hiển thị{' '}
          <strong className="font-mono tabular-nums text-ledger-ink">{tasks.length}</strong>{' '}
          hạng mục ·{' '}
          <span className="font-mono tabular-nums">{visiblePhases.length}</span> giai đoạn
        </span>
        <button
          type="button"
          aria-pressed={showExtendedColumns}
          onClick={() => setShowExtendedColumns(!showExtendedColumns)}
          className={`px-2.5 py-1 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
            showExtendedColumns
              ? 'bg-brand-50 border-brand-200 text-brand-800 font-semibold'
              : 'bg-ledger-surface border-ledger-hairline text-ledger-ink hover:bg-ledger-subtle/70'
          }`}
          title="Chuyển đổi giữa chế độ cột cơ bản (tối giản) và chế độ đầy đủ thông số kỹ thuật"
        >
          <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {showExtendedColumns
              ? 'Cột hiển thị: Đầy đủ (7 cột)'
              : 'Cột hiển thị: Cơ bản (+Ưu tiên, Giờ, Tiến độ)'}
          </span>
        </button>
      </div>

      {/* Continuous Hairline-Ruled Operational Ledger Table */}
      <section
        aria-label="Bảng công việc dự án"
        className="bg-ledger-surface rounded-lg border border-ledger-hairline overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-ledger-hairline text-xs font-semibold text-ledger-muted bg-ledger-row">
                <th scope="col" className="py-2.5 pl-4 pr-3 min-w-[290px] lg:min-w-[360px]">
                  Công việc
                </th>
                <th scope="col" className="py-2.5 px-3 w-[156px] whitespace-nowrap">
                  Trạng thái
                </th>
                <th scope="col" className="py-2.5 px-3 w-[168px] whitespace-nowrap">
                  Người phụ trách
                </th>
                <th scope="col" className="py-2.5 pl-3 pr-4 w-[138px] whitespace-nowrap">
                  Hạn hoàn thành
                </th>
                {showExtendedColumns && (
                  <>
                    <th scope="col" className="py-2.5 px-3 w-24 whitespace-nowrap">
                      Ưu tiên
                    </th>
                    <th scope="col" className="py-2.5 px-3 w-20 text-right whitespace-nowrap">
                      Nỗ lực
                    </th>
                    <th scope="col" className="py-2.5 pl-3 pr-4 w-36 whitespace-nowrap">
                      Tiến độ
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECE9E2] text-[13px]">
              {visiblePhases.map(({ phase, phaseTopTasks }) => {
                const isPhaseCollapsed = Boolean(collapsedPhases[phase.id]);

                return (
                  <React.Fragment key={phase.id}>
                    {/* Continuous Inline Phase Divider Row */}
                    <tr className="bg-[#F3F1EB] border-y border-ledger-hairline">
                      <td colSpan={colCount} className="p-0">
                        <button
                          type="button"
                          aria-expanded={!isPhaseCollapsed}
                          onClick={() => togglePhase(phase.id)}
                          className="w-full px-4 py-2 flex items-center justify-between gap-2 text-left hover:bg-ledger-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isPhaseCollapsed ? (
                              <ChevronRight className="w-4 h-4 text-ledger-muted shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-ledger-muted shrink-0" aria-hidden="true" />
                            )}
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: phase.color }}
                            />
                            <h2 className="text-sm font-semibold text-ledger-ink truncate">
                              {phase.name}
                            </h2>
                            <span className="font-mono text-xs tabular-nums text-ledger-muted shrink-0">
                              ({phaseTopTasks.length})
                            </span>
                          </div>
                        </button>
                      </td>
                    </tr>

                    {/* Phase Task Rows */}
                    {!isPhaseCollapsed &&
                      phaseTopTasks.map((task) => {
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
                              className={`group transition-colors hover:bg-brand-50/45 ${
                                isSubtask ? 'bg-ledger-row/80' : 'bg-ledger-surface'
                              }`}
                            >
                              {/* Title & Hierarchy cell */}
                              <td className="py-2 pl-4 pr-3">
                                <div
                                  className={`flex items-center gap-2 min-w-0 ${
                                    isSubtask ? 'pl-5' : ''
                                  }`}
                                >
                                  {!isSubtask && childTasks.length > 0 ? (
                                    <button
                                      type="button"
                                      aria-expanded={!isParentCollapsed}
                                      aria-label={`${isParentCollapsed ? 'Mở' : 'Đóng'} công việc con của ${rowTask.title}`}
                                      onClick={() => toggleParent(rowTask.id)}
                                      className="p-0.5 rounded hover:bg-ledger-subtle text-ledger-muted shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                                      title="Mở/Đóng công việc con"
                                    >
                                      {isParentCollapsed ? (
                                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                      )}
                                    </button>
                                  ) : (
                                    <span
                                      aria-hidden="true"
                                      className="w-4 shrink-0 text-ledger-muted/60 text-center"
                                    >
                                      {isSubtask ? '↳' : ''}
                                    </span>
                                  )}

                                  {rowTask.isMilestone && (
                                    <Flag
                                      className="w-3.5 h-3.5 text-amber-600 fill-amber-500 shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}

                                  <span className="font-mono text-xs tabular-nums text-ledger-muted shrink-0">
                                    {rowTask.code}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => setSelectedTaskId(rowTask.id)}
                                    title={rowTask.title}
                                    className={`text-left font-medium hover:text-brand-700 transition-colors truncate min-w-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded ${
                                      rowTask.status === 'completed' || rowTask.status === 'cancelled'
                                        ? 'line-through text-ledger-muted'
                                        : rowTask.isMilestone
                                        ? 'font-semibold text-amber-900'
                                        : 'text-ledger-ink'
                                    }`}
                                  >
                                    {rowTask.title}
                                  </button>

                                  {!isSubtask && childTasks.length > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-ledger-subtle border border-ledger-hairline/70 text-[11px] font-mono tabular-nums text-ledger-muted shrink-0 whitespace-nowrap">
                                      {rollup.completedChildCount}/{rollup.childCount} con
                                    </span>
                                  )}

                                  {rowTask.predecessorIds.length > 0 && (
                                    <span
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200/80 text-[11px] font-mono tabular-nums shrink-0"
                                      title={`Phụ thuộc vào ${rowTask.predecessorIds.length} công việc trước`}
                                    >
                                      <GitBranch className="w-3 h-3" aria-hidden="true" />
                                      {rowTask.predecessorIds.length}
                                    </span>
                                  )}

                                  {rowTask.comments.length > 0 && (
                                    <span
                                      className="inline-flex items-center gap-0.5 text-xs font-mono tabular-nums text-ledger-muted shrink-0"
                                      aria-label={`${rowTask.comments.length} bình luận`}
                                    >
                                      <MessageSquare className="w-3 h-3" aria-hidden="true" />
                                      {rowTask.comments.length}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Inline Status Editing (Single-line) */}
                              <td className="py-2 px-3 whitespace-nowrap">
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
                                  className={`text-xs font-semibold px-2 py-1 rounded border cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                                    TASK_STATUS_CONFIG[rowTask.status].badgeClass
                                  }`}
                                >
                                  {(Object.keys(TASK_STATUS_CONFIG) as TaskStatus[]).map(
                                    (st) => (
                                      <option
                                        key={st}
                                        value={st}
                                        className="bg-white text-ledger-ink"
                                      >
                                        {TASK_STATUS_CONFIG[st].label}
                                      </option>
                                    )
                                  )}
                                </select>
                              </td>

                              {/* Inline Assignee Editing */}
                              <td className="py-2 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-2 min-w-0">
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
                                    className="text-[13px] font-medium text-ledger-ink bg-transparent hover:bg-ledger-subtle rounded px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer max-w-[136px] truncate transition-colors"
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
                              <td className="py-2 pl-3 pr-4 whitespace-nowrap">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex flex-col">
                                    <span
                                      className={`font-mono text-xs tabular-nums ${
                                        overdue
                                          ? 'text-rose-700 font-semibold'
                                          : 'text-ledger-ink'
                                      }`}
                                    >
                                      {formatDateVN(rowTask.dueDate, 'dd/MM/yyyy')}
                                    </span>
                                    <span className="text-[11px] text-ledger-muted tabular-nums">
                                      Từ {formatDateVN(rowTask.startDate, 'dd/MM')}
                                      {overdue ? ' • Quá hạn' : ''}
                                    </span>
                                  </div>
                                  {!showExtendedColumns && (
                                    <button
                                      type="button"
                                      aria-label={`Mở chi tiết công việc ${rowTask.title}`}
                                      onClick={() => setSelectedTaskId(rowTask.id)}
                                      className="p-1.5 rounded-md text-ledger-muted hover:text-brand-700 hover:bg-brand-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                                      title="Mở chi tiết, giờ ước tính & phụ thuộc"
                                    >
                                      <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              </td>

                              {/* Optional Extended Columns (Priority, Effort, Progress) */}
                              {showExtendedColumns && (
                                <>
                                  <td className="py-2 px-3 whitespace-nowrap">
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded text-xs font-medium border ${
                                        TASK_PRIORITY_CONFIG[rowTask.priority].badgeClass
                                      }`}
                                    >
                                      {TASK_PRIORITY_CONFIG[rowTask.priority].label}
                                    </span>
                                  </td>

                                  <td className="py-2 px-3 text-right font-mono text-[13px] tabular-nums text-ledger-ink whitespace-nowrap">
                                    {rowTask.isMilestone ? (
                                      <span className="text-xs font-sans font-medium text-amber-800">Mốc</span>
                                    ) : (
                                      `${rowRollup.estimatedHours}h`
                                    )}
                                  </td>

                                  <td className="py-2 pl-3 pr-4 whitespace-nowrap">
                                    <div className="flex items-center gap-2">
                                      <div className="flex-1 h-1.5 bg-ledger-subtle rounded-full overflow-hidden">
                                        <div
                                          className="h-full rounded-full transition-[width] duration-200"
                                          style={{
                                            width: `${rowRollup.progress}%`,
                                            backgroundColor:
                                              TASK_STATUS_CONFIG[rowTask.status].barColor,
                                          }}
                                        />
                                      </div>
                                      <span className="font-mono text-xs tabular-nums text-ledger-muted w-9 text-right">
                                        {rowRollup.progress}%
                                      </span>
                                      <button
                                        type="button"
                                        aria-label={`Mở chi tiết công việc ${rowTask.title}`}
                                        onClick={() => setSelectedTaskId(rowTask.id)}
                                        className="p-1 rounded-md text-ledger-muted hover:text-brand-700 hover:bg-brand-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                                        title="Mở chi tiết & phụ thuộc"
                                      >
                                        <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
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
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
