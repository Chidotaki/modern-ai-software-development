import React, { useState } from 'react';
import { AlertTriangle, Calendar, ChevronDown, ChevronUp, Plus, UserCheck } from 'lucide-react';
import { TaskPriority } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  DEMO_TODAY,
  evaluatePredecessorConstraints,
  formatDateVN,
  TASK_PRIORITY_CONFIG,
} from '../../utils/calculations';
import { addDays, format, parseISO } from 'date-fns';

interface QuickAddTaskBarProps {
  projectId: string;
}

export const QuickAddTaskBar: React.FC<QuickAddTaskBarProps> = ({ projectId }) => {
  const { projects, tasks, users, quickAddTaskApi, addToast } = useAppStore();
  const project = projects.find((p) => p.id === projectId);
  const projectTasks = tasks.filter((t) => t.projectId === projectId);

  const defaultDue = format(addDays(parseISO(DEMO_TODAY), 5), 'yyyy-MM-dd');

  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState<string>('u-lan');
  const [dueDate, setDueDate] = useState<string>(defaultDue);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Advanced fields (Progressive Disclosure)
  const [startDate, setStartDate] = useState<string>(DEMO_TODAY);
  const [phaseId, setPhaseId] = useState<string>(project?.phases[0]?.id || '');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [estimatedHours, setEstimatedHours] = useState<number>(12);
  const [isMilestone, setIsMilestone] = useState<boolean>(false);
  const [predecessorId, setPredecessorId] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const effectiveStart = showAdvanced ? startDate : DEMO_TODAY;
  const effectiveDue = isMilestone
    ? effectiveStart
    : dueDate >= effectiveStart
    ? dueDate
    : effectiveStart;

  const fsEvaluation = evaluatePredecessorConstraints(
    projectTasks,
    showAdvanced && predecessorId ? [predecessorId] : [],
    effectiveStart,
    effectiveDue,
    showAdvanced && isMilestone
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!title.trim()) {
      setError('Vui lòng nhập tên công việc cần thêm.');
      return;
    }
    setError('');
    setSubmitting(true);

    try {
      await quickAddTaskApi({
        projectId,
        phaseId: phaseId || project?.phases[0]?.id,
        title: title.trim(),
        assigneeId: assigneeId || null,
        startDate: fsEvaluation.validStartDate,
        dueDate: fsEvaluation.validDueDate,
        priority: showAdvanced ? priority : 'medium',
        estimatedHours: isMilestone ? 0 : showAdvanced ? estimatedHours : 12,
        isMilestone: showAdvanced ? isMilestone : false,
        predecessorIds: showAdvanced && predecessorId ? [predecessorId] : [],
        description: showAdvanced ? description : '',
      });

      setTitle('');
      setDescription('');
      setPredecessorId('');
      setIsMilestone(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể tạo công việc trên máy chủ.';
      setError(msg);
      addToast({
        title: 'Thêm công việc thất bại',
        description: msg,
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-ledger-surface rounded-lg border border-ledger-hairline px-3 py-2.5 sm:px-3.5">
      <form onSubmit={handleSubmit} className="space-y-2.5">
        {/* Default Quick Add Row: Full-width input on mobile/tablet, single row on desktop */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex-1 relative min-w-0">
              <Plus
                className="w-4 h-4 text-brand-600 absolute left-2.5 top-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Tên công việc mới"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Thêm nhanh công việc mới…"
                className="w-full pl-8 pr-3 py-1.5 text-[13px] font-medium rounded-md border border-ledger-hairline bg-ledger-canvas text-ledger-ink placeholder:text-ledger-muted focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:border-brand-600 transition-colors"
              />
            </div>

            {/* Compact mobile controls: Chi tiết + Submit inline on Row 1 */}
            <div className="flex sm:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-expanded={showAdvanced}
                onClick={() => setShowAdvanced(!showAdvanced)}
                className={`px-2 py-1.5 rounded-md text-xs font-medium border transition-colors inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                  showAdvanced
                    ? 'bg-brand-50 border-brand-200 text-brand-800'
                    : 'bg-ledger-surface border-ledger-hairline text-ledger-muted hover:text-ledger-ink'
                }`}
              >
                <span>Chi tiết</span>
                {showAdvanced ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3 py-1.5 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thêm</span>
              </button>
            </div>
          </div>

          {/* Tablet/Desktop inline metadata & submit controls */}
          <div className="hidden sm:flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
            {/* Assignee Quick Select */}
            <div className="flex items-center gap-1.5 bg-ledger-canvas border border-ledger-hairline rounded-md px-2 py-1.5">
              <UserCheck className="w-3.5 h-3.5 text-ledger-muted shrink-0" aria-hidden="true" />
              <select
                aria-label="Người phụ trách công việc mới"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="text-[13px] font-medium text-ledger-ink bg-transparent focus-visible:outline-none cursor-pointer"
              >
                <option value="">Chưa phân công</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Due Date Quick Select */}
            <div className="flex items-center gap-1.5 bg-ledger-canvas border border-ledger-hairline rounded-md px-2 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-ledger-muted shrink-0" aria-hidden="true" />
              <input
                aria-label="Hạn hoàn thành công việc mới"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="text-xs font-mono tabular-nums font-medium text-ledger-ink bg-transparent focus-visible:outline-none cursor-pointer"
              />
            </div>

            {/* Progressive Disclosure Toggle */}
            <button
              type="button"
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced(!showAdvanced)}
              className={`px-2.5 py-1.5 rounded-md text-[13px] font-medium border transition-colors inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                showAdvanced
                  ? 'bg-brand-50 border-brand-200 text-brand-800 font-semibold'
                  : 'bg-ledger-surface border-ledger-hairline text-ledger-ink hover:bg-ledger-canvas'
              }`}
              title="Mở rộng tùy chọn nâng cao (Ngày bắt đầu, Giờ ước tính, Độ ưu tiên, Phụ thuộc…)"
            >
              <span>Chi tiết</span>
              {showAdvanced ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="px-3.5 py-1.5 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thêm công việc</span>
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-rose-700 font-medium pl-0.5">
            {error}
          </p>
        )}

        {/* Progressive Disclosure: Advanced Fields Drawer */}
        {showAdvanced && (
          <div className="pt-2.5 border-t border-ledger-hairline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-ledger-row p-3 rounded-md">
            {/* Mobile-only Assignee & Due Date inside expandable details */}
            <div className="sm:hidden">
              <label className="block text-xs font-medium text-ledger-muted mb-1">
                Người phụ trách
              </label>
              <select
                aria-label="Người phụ trách công việc mới (di động)"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-white text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <option value="">Chưa phân công</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:hidden">
              <label className="block text-xs font-medium text-ledger-muted mb-1">
                Hạn hoàn thành
              </label>
              <input
                aria-label="Hạn hoàn thành công việc mới (di động)"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md border border-ledger-hairline bg-white text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ledger-muted mb-1">
                Ngày bắt đầu
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md border border-ledger-hairline bg-white text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ledger-muted mb-1">
                Giai đoạn dự án
              </label>
              <select
                value={phaseId || project?.phases[0]?.id || ''}
                onChange={(e) => setPhaseId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-white text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                {project?.phases.map((ph) => (
                  <option key={ph.id} value={ph.id}>
                    {ph.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-ledger-muted mb-1">
                Mức độ ưu tiên
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-2.5 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-white text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                {(Object.keys(TASK_PRIORITY_CONFIG) as TaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_CONFIG[p].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-ledger-muted mb-1">
                Nỗ lực ước tính (Giờ)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={300}
                  disabled={isMilestone}
                  value={isMilestone ? 0 : estimatedHours}
                  onChange={(e) => setEstimatedHours(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md border border-ledger-hairline bg-white text-ledger-ink disabled:bg-ledger-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                />
                <label className="inline-flex items-center gap-1.5 text-xs text-ledger-ink shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isMilestone}
                    onChange={(e) => setIsMilestone(e.target.checked)}
                    className="rounded border-ledger-hairline text-brand-600 focus:ring-brand-600"
                  />
                  <span>Cột mốc</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-ledger-muted mb-1">
                Làm sau công việc (Phụ thuộc)
              </label>
              <select
                value={predecessorId}
                onChange={(e) => {
                  const nextPredId = e.target.value;
                  setPredecessorId(nextPredId);
                  if (nextPredId) {
                    const check = evaluatePredecessorConstraints(
                      projectTasks,
                      [nextPredId],
                      startDate,
                      dueDate,
                      isMilestone
                    );
                    if (check.hasPredecessorViolation) {
                      setStartDate(check.validStartDate);
                      setDueDate(check.validDueDate);
                    }
                  }
                }}
                className="w-full px-2.5 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-white text-ledger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <option value="">— Không phụ thuộc —</option>
                {projectTasks.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    [{pt.code}] {pt.title} (Hạn {formatDateVN(pt.dueDate, 'dd/MM')})
                  </option>
                ))}
              </select>
            </div>

            {fsEvaluation.hasPredecessorViolation && (
              <div className="sm:col-span-2 lg:col-span-5 p-2.5 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                  <span>
                    <strong>Xem trước lịch phụ thuộc (FS):</strong> Ngày bắt đầu đã chọn sớm hơn công việc tiền nhiệm{' '}
                    {fsEvaluation.controllingPredecessor && (
                      <strong className="font-mono">[{fsEvaluation.controllingPredecessor.code}]</strong>
                    )}
                    . Hệ thống sẽ xếp lịch hợp lệ:{' '}
                    <strong className="font-mono tabular-nums">
                      {formatDateVN(fsEvaluation.validStartDate)} →{' '}
                      {formatDateVN(fsEvaluation.validDueDate)}
                    </strong>
                    .
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStartDate(fsEvaluation.validStartDate);
                    setDueDate(fsEvaluation.validDueDate);
                  }}
                  className="px-2.5 py-1 rounded-md bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
                >
                  Cập nhật ô ngày
                </button>
              </div>
            )}

            <div className="sm:col-span-2 lg:col-span-5">
              <input
                type="text"
                aria-label="Mô tả chi tiết công việc mới"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả chi tiết hoặc ghi chú bàn giao (tùy chọn)…"
                className="w-full px-3 py-1.5 text-[13px] rounded-md border border-ledger-hairline bg-white text-ledger-ink placeholder:text-ledger-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              />
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
