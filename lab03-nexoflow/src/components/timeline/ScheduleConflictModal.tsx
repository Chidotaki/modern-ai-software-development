import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Calendar, Check, GitBranch, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatDateVN } from '../../utils/calculations';

export const ScheduleConflictModal: React.FC = () => {
  const {
    scheduleConflictPreview,
    commitScheduleConflictPreviewApi,
    cancelScheduleConflictPreview,
    addToast,
  } = useAppStore();
  const [committing, setCommitting] = useState(false);

  if (!scheduleConflictPreview) return null;

  const directChange = scheduleConflictPreview.changes.find((c) => c.isDirectTarget);
  const dependentChanges = scheduleConflictPreview.changes.filter(
    (c) => !c.isDirectTarget
  );
  const hasPendingDependency = Boolean(scheduleConflictPreview.pendingDependency);
  const hasPredecessorViolation = Boolean(
    scheduleConflictPreview.hasPredecessorViolation
  );

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 no-print">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-amber-50/90 border-b border-amber-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {hasPendingDependency
                  ? 'Xác nhận Phụ thuộc Mới & Điều chỉnh Lịch trình (Smart Scheduling Preview)'
                  : hasPredecessorViolation
                  ? 'Ràng buộc Phụ thuộc Hoàn thành - Bắt đầu (FS Constraint Preview)'
                  : 'Xem trước Tác động Lịch trình Phụ thuộc (Smart Scheduling Preview)'}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {hasPendingDependency ? (
                  <>
                    Thiết lập phụ thuộc làm sau{' '}
                    <strong>“{scheduleConflictPreview.triggerTaskTitle}”</strong> yêu cầu
                    dời lịch của <strong>{dependentChanges.length} công việc</strong> theo
                    quy tắc Hoàn thành - Bắt đầu (Finish-to-Start). Nếu hủy, phụ thuộc mới
                    sẽ không được tạo.
                  </>
                ) : hasPredecessorViolation ? (
                  <>
                    Lịch yêu cầu cho{' '}
                    <strong>“{scheduleConflictPreview.triggerTaskTitle}”</strong> (
                    {scheduleConflictPreview.requestedStartDate
                      ? formatDateVN(scheduleConflictPreview.requestedStartDate)
                      : ''}
                    ) sớm hơn ngày hoàn thành của công việc tiền nhiệm{' '}
                    {scheduleConflictPreview.controllingPredecessorCode && (
                      <strong>
                        [{scheduleConflictPreview.controllingPredecessorCode}]{' '}
                        {scheduleConflictPreview.controllingPredecessorTitle}
                      </strong>
                    )}{' '}
                    {scheduleConflictPreview.controllingPredecessorDueDate && (
                      <>
                        (hạn{' '}
                        {formatDateVN(
                          scheduleConflictPreview.controllingPredecessorDueDate
                        )}
                        )
                      </>
                    )}
                    . Hệ thống đề xuất lịch sớm nhất hợp lệ theo quy tắc FS.
                  </>
                ) : (
                  <>
                    Thay đổi lịch của{' '}
                    <strong>“{scheduleConflictPreview.triggerTaskTitle}”</strong> ảnh
                    hưởng đến{' '}
                    <strong>{dependentChanges.length} công việc phụ thuộc</strong> theo
                    quy tắc Hoàn thành - Bắt đầu (Finish-to-Start).
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={cancelScheduleConflictPreview}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
          {directChange && (
            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-950">
                  Công việc thay đổi trực tiếp: [{directChange.taskCode}]{' '}
                  {directChange.taskTitle}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-700">
                  {hasPredecessorViolation ? 'Đã chuẩn hóa FS' : 'Thao tác gốc'}
                </span>
              </div>
              {hasPredecessorViolation &&
                directChange.requestedStartDate &&
                directChange.requestedDueDate && (
                  <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1">
                    Lịch yêu cầu bị chặn:{' '}
                    <span className="font-mono line-through">
                      {formatDateVN(directChange.requestedStartDate)} –{' '}
                      {formatDateVN(directChange.requestedDueDate)}
                    </span>{' '}
                    • {directChange.reason}
                  </p>
                )}
              <div className="flex items-center gap-2 text-xs text-slate-700 font-mono">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                <span className="line-through text-slate-400">
                  {formatDateVN(directChange.oldStartDate)} –{' '}
                  {formatDateVN(directChange.oldDueDate)}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                <span className="font-bold text-indigo-700">
                  {formatDateVN(directChange.newStartDate)} –{' '}
                  {formatDateVN(directChange.newDueDate)}
                </span>
              </div>
            </div>
          )}

          {dependentChanges.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  Đề xuất tự động dời lịch các công việc phụ thuộc (
                  {dependentChanges.length})
                </span>
              </h4>
              <div className="space-y-2.5">
                {dependentChanges.map((item) => (
                  <div
                    key={item.taskId}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        <span className="font-mono text-slate-500 mr-1">
                          [{item.taskCode}]
                        </span>
                        {item.taskTitle}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.reason}</p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-mono shrink-0 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                      <span className="text-slate-400 line-through">
                        {formatDateVN(item.oldStartDate, 'dd/MM')}–
                        {formatDateVN(item.oldDueDate, 'dd/MM')}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
                      <span className="font-bold text-amber-700">
                        {formatDateVN(item.newStartDate, 'dd/MM')}–
                        {formatDateVN(item.newDueDate, 'dd/MM/yyyy')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            Bạn có thể Hoàn tác (Undo) bất kỳ lúc nào sau khi xác nhận.
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={committing}
              onClick={cancelScheduleConflictPreview}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors disabled:opacity-50"
            >
              Hủy thay đổi
            </button>
            <button
              type="button"
              disabled={committing}
              onClick={async () => {
                setCommitting(true);
                try {
                  await commitScheduleConflictPreviewApi();
                } catch (err) {
                  addToast({
                    title: 'Lưu thay đổi lịch trình thất bại',
                    description:
                      err instanceof Error ? err.message : 'Không thể đồng bộ lịch trình.',
                    type: 'error',
                  });
                } finally {
                  setCommitting(false);
                }
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>
                {committing
                  ? 'Đang lưu...'
                  : `Xác nhận & Cập nhật ${scheduleConflictPreview.changes.length} công việc`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
