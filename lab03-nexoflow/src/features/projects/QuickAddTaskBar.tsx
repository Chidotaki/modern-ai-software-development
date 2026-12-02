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
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-3.5 transition-all">
      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Default Quick Add Row (Minimal Interaction Cost: Name + Assignee + Due Date) */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="flex-1 relative">
            <Plus className="w-4 h-4 text-indigo-600 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="Thêm nhanh công việc mới (Nhập tên công việc, chọn người phụ trách & hạn hoàn thành)..."
              className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            {/* Assignee Quick Select */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                aria-label="Người phụ trách công việc mới"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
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
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                aria-label="Hạn hoàn thành công việc mới"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              />
            </div>

            {/* Progressive Disclosure Toggle */}
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className={`px-2.5 py-2 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1 ${
                showAdvanced
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
              title="Mở rộng tùy chọn nâng cao (Ngày bắt đầu, Giờ ước tính, Độ ưu tiên, Phụ thuộc...)"
            >
              <span>Chi tiết</span>
              {showAdvanced ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Submit Button */}
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-2xs inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm công việc</span>
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs text-rose-600 font-medium pl-1">{error}</p>
        )}

        {/* Progressive Disclosure: Advanced Fields Drawer */}
        {showAdvanced && (
          <div className="pt-3 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50/50 p-3 rounded-xl">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Ngày bắt đầu
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Giai đoạn dự án
              </label>
              <select
                value={phaseId || project?.phases[0]?.id || ''}
                onChange={(e) => setPhaseId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                {project?.phases.map((ph) => (
                  <option key={ph.id} value={ph.id}>
                    {ph.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Mức độ ưu tiên
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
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
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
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
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white disabled:bg-slate-100"
                />
                <label className="inline-flex items-center gap-1 text-xs text-slate-600 shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isMilestone}
                    onChange={(e) => setIsMilestone(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>Cột mốc</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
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
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="">-- Không phụ thuộc --</option>
                {projectTasks.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    [{pt.code}] {pt.title} (Hạn {formatDateVN(pt.dueDate, 'dd/MM')})
                  </option>
                ))}
              </select>
            </div>

            {fsEvaluation.hasPredecessorViolation && (
              <div className="sm:col-span-2 lg:col-span-5 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>Xem trước lịch phụ thuộc (FS):</strong> Ngày bắt đầu đã chọn sớm hơn công việc tiền nhiệm{' '}
                    {fsEvaluation.controllingPredecessor && (
                      <strong>[{fsEvaluation.controllingPredecessor.code}]</strong>
                    )}
                    . Hệ thống sẽ xếp lịch hợp lệ:{' '}
                    <strong className="font-mono">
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
                  className="px-2.5 py-1 rounded-md bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 shrink-0"
                >
                  Cập nhật ô ngày
                </button>
              </div>
            )}

            <div className="sm:col-span-2 lg:col-span-5">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả chi tiết hoặc ghi chú bàn giao (tùy chọn)..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
