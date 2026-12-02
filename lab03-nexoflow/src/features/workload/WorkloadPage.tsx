import React, { useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import {
  calculateTeamWeeklyWorkload,
  DEMO_TODAY,
  formatDateVN,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';

export const WorkloadPage: React.FC = () => {
  const {
    users,
    projects,
    tasks,
    updateTaskApi,
    setSelectedTaskId,
    addToast,
  } = useAppStore();

  const [weekRefDate, setWeekRefDate] = useState<string>(DEMO_TODAY);
  const [projectFilterId, setProjectFilterId] = useState<string>('all');
  const [selectedUserId, setSelectedUserId] = useState<string>('u-lan');

  const { weekInfo, memberWorkloads, unassignedTasks } =
    calculateTeamWeeklyWorkload(
      users,
      projects,
      tasks,
      weekRefDate,
      projectFilterId
    );

  const selectedMemberWorkload =
    memberWorkloads.find((m) => m.user.id === selectedUserId) ||
    memberWorkloads[0];

  const overloadedCount = memberWorkloads.filter((m) => m.isOverloaded).length;
  const totalCapacity = memberWorkloads.reduce(
    (s, m) => s + m.capacityHours,
    0
  );
  const totalPlanned = memberWorkloads.reduce((s, m) => s + m.plannedHours, 0);

  const handleReassignTask = async (taskId: string, newAssigneeId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    const newUser = users.find((u) => u.id === newAssigneeId);
    if (!task) return;

    try {
      const updated = await updateTaskApi(taskId, {
        assigneeId: newAssigneeId || null,
      });

      if (updated) {
        addToast({
          title: 'Đã điều phối lại nhân sự phụ trách',
          description: `Công việc [${task.code}] "${task.title}" (${task.estimatedHours}h) đã chuyển sang ${
            newUser ? newUser.name : 'Chưa phân công'
          }.`,
          type: 'success',
        });
      }
    } catch (err) {
      addToast({
        title: 'Điều phối nhân sự thất bại',
        description: err instanceof Error ? err.message : 'Không thể cập nhật.',
        type: 'error',
      });
    }
  };

  const chartData = memberWorkloads.map((mw) => ({
    id: mw.user.id,
    name: mw.user.name.split(' ').slice(-2).join(' '),
    fullName: mw.user.name,
    capacity: mw.capacityHours,
    planned: mw.plannedHours,
    isOverloaded: mw.isOverloaded,
  }));

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
      {/* Top Header & Week Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Quản trị Nguồn lực & Cân bằng Tải
            </span>
            {overloadedCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">
                {overloadedCount} nhân sự quá tải tuần này
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
            Phân bổ Công việc & Điều phối Năng lực Đội ngũ (Workload)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi định mức giờ làm việc hàng tuần so với khối lượng công việc ước tính và tái phân bổ trực tiếp để tránh quá tải.
          </p>
        </div>

        {/* Week Navigator & Project Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Lọc tải công việc theo dự án"
            value={projectFilterId}
            onChange={(e) => setProjectFilterId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <option value="all">Tất cả dự án ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.code}] {p.name}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() =>
                setWeekRefDate(
                  format(addDays(parseISO(weekRefDate), -7), 'yyyy-MM-dd')
                )
              }
              className="p-1.5 rounded-lg hover:bg-white text-slate-600"
              title="Tuần trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="px-3 text-xs font-mono font-bold text-slate-800 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              <span>Tuần: {weekInfo.weekLabel}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setWeekRefDate(
                  format(addDays(parseISO(weekRefDate), 7), 'yyyy-MM-dd')
                )
              }
              className="p-1.5 rounded-lg hover:bg-white text-slate-600"
              title="Tuần kế tiếp"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setWeekRefDate(DEMO_TODAY)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-indigo-600"
          >
            Tuần hiện tại
          </button>
        </div>
      </div>

      {/* Documented Effort Rule Banner */}
      <div className="bg-indigo-50/75 border border-indigo-200/80 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-indigo-950">
        <div className="flex items-start sm:items-center gap-2.5">
          <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong>Quy tắc Phân bổ Kế hoạch (Planned Allocation Assumption):</strong> Tải kế hoạch tuần phân bổ đều <em>tổng thời lượng ước tính (Total Estimated Hours)</em> của các công việc đang mở (chưa Hoàn thành / chưa Hủy) qua các ngày làm việc (Thứ 2 – Thứ 6) trong lịch trình công việc (không trừ lùi theo % tiến độ đang làm dở; khi công việc chuyển sang <em>Hoàn thành</em>, tải phân bổ giảm về 0h). Ngày tham chiếu demo: <strong>07/11/2026</strong>.
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] shrink-0">
          <span>
            Tổng công suất tuần: <strong>{totalCapacity}h</strong>
          </span>
          <span>•</span>
          <span>
            Tổng tải kế hoạch: <strong>{Math.round(totalPlanned * 10) / 10}h</strong>
          </span>
        </div>
      </div>

      {/* MAIN GRID: LEFT CAPACITY TABLE & CHART / RIGHT DIRECT REASSIGNMENT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Member Capacity vs Planned Work Table + Daily Breakdown */}
        <div className="lg:col-span-7 space-y-4">
          {/* Member Allocation Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <h2 className="text-sm font-bold text-slate-900">
                Bảng Phân bổ Công suất Nhân sự ({weekInfo.weekLabel})
              </h2>
              <span className="text-xs text-slate-500">
                Nhấp chọn nhân sự để xem & điều phối công việc
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3 pl-5 pr-3">Thành viên</th>
                    <th className="py-3 px-3 text-right">Định mức tuần</th>
                    <th className="py-3 px-3 text-right">Tải kế hoạch</th>
                    <th className="py-3 px-3 w-48">Mức sử dụng công suất</th>
                    <th className="py-3 pl-3 pr-5 text-right">Trạng thái tải</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {memberWorkloads.map((mw) => {
                    const isSelected = mw.user.id === selectedMemberWorkload.user.id;
                    return (
                      <tr
                        key={mw.user.id}
                        onClick={() => setSelectedUserId(mw.user.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-indigo-50/80 font-semibold'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 pl-5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar user={mw.user} size="sm" />
                            <div>
                              <p className="font-bold text-slate-900">
                                {mw.user.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {mw.user.role} • {mw.allocations.length} việc trong tuần
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">
                          {mw.capacityHours}h
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono font-bold ${
                            mw.isOverloaded ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          {mw.plannedHours}h
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  mw.isOverloaded
                                    ? 'bg-rose-500'
                                    : mw.utilizationPercent >= 80
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                                }`}
                                style={{
                                  width: `${Math.min(100, mw.utilizationPercent)}%`,
                                }}
                              />
                            </div>
                            <span
                              className={`font-mono text-[11px] w-10 text-right font-bold ${
                                mw.isOverloaded
                                  ? 'text-rose-600'
                                  : 'text-slate-700'
                              }`}
                            >
                              {mw.utilizationPercent}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right">
                          {mw.isOverloaded ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                              <AlertTriangle className="w-3 h-3" />
                              Quá tải +{mw.overloadHours}h
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" />
                              Trống {mw.availableHours}h
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Visual Capacity vs Planned Chart */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Biểu đồ So sánh Định mức Tuần & Tải Công việc Kế hoạch (Giờ)
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Cột màu đỏ biểu thị nhân sự đang bị phân bổ vượt định mức tuần.
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    unit="h"
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine
                    y={40}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Chuẩn 40h',
                      position: 'insideTopRight',
                      fontSize: 10,
                      fill: '#64748b',
                    }}
                  />
                  <Bar
                    dataKey="capacity"
                    name="Định mức (Capacity)"
                    fill="#cbd5e1"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="planned"
                    name="Tải kế hoạch (Planned Work)"
                    radius={[4, 4, 0, 0]}
                  >
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={`cell-${idx}`}
                        fill={entry.isOverloaded ? '#f43f5e' : '#4f46e5'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Direct Task Reassignment Panel + Unassigned Pool */}
        <div className="lg:col-span-5 space-y-4">
          {/* Selected Member Task Reassignment Panel */}
          <div className="bg-white rounded-2xl border-2 border-indigo-500/80 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar user={selectedMemberWorkload.user} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold truncate">
                      {selectedMemberWorkload.user.name}
                    </h3>
                    {selectedMemberWorkload.isOverloaded && (
                      <span className="px-2 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold">
                        Quá tải +{selectedMemberWorkload.overloadHours}h
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 truncate">
                    Đang phân bổ:{' '}
                    <strong className="font-mono text-white">
                      {selectedMemberWorkload.plannedHours}h /{' '}
                      {selectedMemberWorkload.capacityHours}h
                    </strong>{' '}
                    ({selectedMemberWorkload.utilizationPercent}% công suất)
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                  Công việc trong tuần ({selectedMemberWorkload.allocations.length})
                </span>
                <span className="text-[11px] text-indigo-600 font-medium">
                  Chọn người nhận mới để cân bằng tải ngay lập tức
                </span>
              </div>

              {selectedMemberWorkload.allocations.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  Nhân sự này không có công việc nào đang mở trong tuần đã chọn.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {selectedMemberWorkload.allocations.map((alloc) => (
                    <div
                      key={alloc.task.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-indigo-300 transition-all space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: alloc.projectColor }}
                            />
                            <span className="font-mono text-[11px] font-bold text-slate-500">
                              [{alloc.task.code}]
                            </span>
                            <span className="text-[11px] text-slate-500 truncate">
                              {alloc.projectName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(alloc.task.id)}
                            className="text-left text-xs font-bold text-slate-900 hover:text-indigo-600 mt-0.5"
                          >
                            {alloc.task.title}
                          </button>
                        </div>

                        <span className="px-2 py-1 rounded-lg bg-indigo-100/80 text-indigo-800 font-mono text-xs font-bold shrink-0">
                          {alloc.weeklyHours}h tuần này
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-xs">
                        <span className="text-[11px] text-slate-500 font-mono">
                          Lịch: {formatDateVN(alloc.task.startDate, 'dd/MM')} –{' '}
                          {formatDateVN(alloc.task.dueDate, 'dd/MM')} (Tổng {alloc.totalTaskHours}h)
                        </span>

                        <div className="flex items-center gap-1.5">
                          <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-600" />
                          <select
                            aria-label={`Chuyển giao công việc ${alloc.task.title}`}
                            value={alloc.task.assigneeId || ''}
                            onChange={(e) =>
                              handleReassignTask(alloc.task.id, e.target.value)
                            }
                            className="px-2.5 py-1 rounded-lg border border-indigo-300 bg-white text-xs font-semibold text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                          >
                            {memberWorkloads.map((targetMw) => (
                              <option
                                key={targetMw.user.id}
                                value={targetMw.user.id}
                              >
                                {targetMw.user.id === alloc.task.assigneeId
                                  ? `✓ Đang giao: ${targetMw.user.name} (${targetMw.plannedHours}/${targetMw.capacityHours}h)`
                                  : `→ Chuyển cho: ${targetMw.user.name} (Hiện ${targetMw.plannedHours}/${targetMw.capacityHours}h)`}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Unassigned Tasks Pool */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-amber-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Công việc Chưa Phân công ({unassignedTasks.length})
                </h3>
              </div>
            </div>

            {unassignedTasks.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                Tất cả công việc đã được phân công nhân sự phụ trách.
              </p>
            ) : (
              <div className="space-y-2">
                {unassignedTasks.map((ut) => {
                  const proj = projects.find((p) => p.id === ut.projectId);
                  return (
                    <div
                      key={ut.id}
                      className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          [{ut.code}] {ut.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {proj?.name} • Ước tính: <strong>{ut.estimatedHours}h</strong> • Hạn:{' '}
                          {formatDateVN(ut.dueDate, 'dd/MM')}
                        </p>
                      </div>
                      <select
                        aria-label={`Phân công nhân sự cho ${ut.title}`}
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            handleReassignTask(ut.id, e.target.value);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-slate-800 shrink-0 cursor-pointer"
                      >
                        <option value="">+ Giao cho nhân sự...</option>
                        {memberWorkloads.map((mw) => (
                          <option key={mw.user.id} value={mw.user.id}>
                            {mw.user.name} (Trống {mw.availableHours}h)
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
