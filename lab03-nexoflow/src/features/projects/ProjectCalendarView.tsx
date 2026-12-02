import React, { useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { vi } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Flag, Plus } from 'lucide-react';
import { Task } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import { DEMO_TODAY, TASK_STATUS_CONFIG } from '../../utils/calculations';

interface ProjectCalendarViewProps {
  projectId: string;
  tasks: Task[];
}

export const ProjectCalendarView: React.FC<ProjectCalendarViewProps> = ({
  projectId,
  tasks,
}) => {
  const { setSelectedTaskId, quickAddTaskApi, addToast } = useAppStore();
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(
    parseISO(DEMO_TODAY)
  );
  const [quickAddDate, setQuickAddDate] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [submittingQuick, setSubmittingQuick] = useState(false);

  const monthStart = startOfMonth(currentMonthDate);
  const monthEnd = endOfMonth(monthStart);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const calendarDays = eachDayOfInterval({
    start: calendarStart,
    end: calendarEnd,
  });

  const weekDayHeaders = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];

  const handleQuickCreateOnDate = async (e: React.FormEvent, dateStr: string) => {
    e.preventDefault();
    if (submittingQuick || !quickTitle.trim()) return;
    setSubmittingQuick(true);
    try {
      await quickAddTaskApi({
        projectId,
        title: quickTitle.trim(),
        assigneeId: 'u-lan',
        startDate: dateStr,
        dueDate: dateStr,
        estimatedHours: 8,
      });
      setQuickTitle('');
      setQuickAddDate(null);
    } catch (err) {
      addToast({
        title: 'Thêm công việc thất bại',
        description: err instanceof Error ? err.message : 'Không thể tạo công việc.',
        type: 'error',
      });
    } finally {
      setSubmittingQuick(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      {/* Calendar Toolbar */}
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-bold text-slate-900 capitalize">
            {format(currentMonthDate, 'MMMM yyyy', { locale: vi })}
          </h3>
          <span className="text-xs text-slate-500">
            Hiển thị các công việc theo hạn hoàn thành & ngày diễn ra cột mốc
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCurrentMonthDate(subMonths(currentMonthDate, 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            title="Tháng trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCurrentMonthDate(parseISO(DEMO_TODAY))}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            Tháng hiện tại (11/2026)
          </button>
          <button
            type="button"
            onClick={() => setCurrentMonthDate(addMonths(currentMonthDate, 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            title="Tháng sau"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Days Header */}
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center">
        {weekDayHeaders.map((day) => (
          <div
            key={day}
            className="py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
        {calendarDays.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const inCurrentMonth = isSameMonth(day, monthStart);
          const isToday = dateStr === DEMO_TODAY;

          // Tasks due on this date or starting on this date
          const dayTasks = tasks.filter(
            (t) => t.dueDate === dateStr || (t.isMilestone && t.startDate === dateStr)
          );

          return (
            <div
              key={dateStr}
              className={`min-h-[120px] p-2 flex flex-col justify-between transition-colors ${
                inCurrentMonth ? 'bg-white' : 'bg-slate-50/60 text-slate-400'
              } ${isToday ? 'ring-2 ring-inset ring-indigo-600 bg-indigo-50/20' : ''}`}
            >
              <div>
                {/* Day Number + Add Button */}
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`text-xs font-mono font-semibold px-1.5 py-0.5 rounded-md ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : inCurrentMonth
                        ? 'text-slate-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {format(day, 'dd')}
                    {isToday && <span className="ml-1 text-[10px] font-sans">Hôm nay</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickAddDate(dateStr)}
                    className="opacity-0 hover:opacity-100 focus:opacity-100 p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-indigo-600 transition-opacity"
                    title={`Thêm công việc ngày ${format(day, 'dd/MM')}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Tasks on this day */}
                <div className="space-y-1">
                  {dayTasks.map((t) => {
                    const stCfg = TASK_STATUS_CONFIG[t.status];
                    return (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setSelectedTaskId(t.id)}
                        className={`w-full text-left px-2 py-1 rounded-md text-[11px] font-medium border truncate flex items-center gap-1 transition-transform hover:scale-[1.01] ${
                          t.isMilestone
                            ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold'
                            : stCfg.badgeClass
                        }`}
                        title={`[${t.code}] ${t.title} (${stCfg.label})`}
                      >
                        {t.isMilestone ? (
                          <Flag className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                        ) : (
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${stCfg.dotClass}`}
                          />
                        )}
                        <span className="truncate">{t.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inline Quick Add Form on Calendar Cell */}
              {quickAddDate === dateStr && (
                <form
                  onSubmit={(e) => handleQuickCreateOnDate(e, dateStr)}
                  className="mt-2 pt-1.5 border-t border-slate-200"
                >
                  <input
                    type="text"
                    autoFocus
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    onBlur={() => {
                      if (!quickTitle.trim()) setQuickAddDate(null);
                    }}
                    placeholder="Tên việc mới..."
                    className="w-full px-2 py-1 text-[11px] rounded border border-indigo-400 focus:outline-none"
                  />
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
