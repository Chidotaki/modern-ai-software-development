import React, { useState } from 'react';
import {
  BarChart3,
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { TaskStatus } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  calculateProjectMetrics,
  calculateTeamWeeklyWorkload,
  DEMO_TODAY,
  formatDateVN,
  getCalculableWorkTasks,
  isTaskOverdue,
  PROJECT_HEALTH_CONFIG,
  PROJECT_STATUS_CONFIG,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { downloadGenuineXlsx } from '../../utils/excelExport';

type ReportType =
  | 'project_status'
  | 'portfolio_status'
  | 'task_report'
  | 'workload_report';

export const ReportsPage: React.FC = () => {
  const { projects, tasks, users, selectedProjectId, addToast } = useAppStore();

  const [reportType, setReportType] = useState<ReportType>('project_status');
  const [projectScopeId, setProjectScopeId] = useState<string>(
    selectedProjectId || 'proj-mkt'
  );
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('2026-10-01');
  const [dateTo, setDateTo] = useState<string>('2026-12-31');
  const [generatedAt, setGeneratedAt] = useState<string>(() =>
    new Date().toLocaleString('vi-VN')
  );

  const targetProject =
    projects.find((p) => p.id === projectScopeId) || projects[0];

  const refreshTimestamp = () => {
    setGeneratedAt(new Date().toLocaleString('vi-VN'));
    addToast({
      title: 'Đã làm mới dữ liệu báo cáo',
      description: 'Báo cáo đã đồng bộ với trạng thái mới nhất từ tất cả phân hệ.',
      type: 'info',
    });
  };

  // Filtered tasks for Task Report & Project Status Report
  const baseTasks = getCalculableWorkTasks(tasks).filter((t) => {
    if (
      (reportType === 'project_status' ||
        (reportType === 'task_report' && projectScopeId !== 'all')) &&
      t.projectId !== targetProject.id
    ) {
      return false;
    }
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (assigneeFilter !== 'all') {
      if (assigneeFilter === 'unassigned' && t.assigneeId !== null) return false;
      if (assigneeFilter !== 'unassigned' && t.assigneeId !== assigneeFilter)
        return false;
    }
    if (dateFrom && t.dueDate < dateFrom) return false;
    if (dateTo && t.startDate > dateTo) return false;
    return true;
  });

  const { weekInfo, memberWorkloads } = calculateTeamWeeklyWorkload(
    users,
    projects,
    tasks,
    DEMO_TODAY,
    projectScopeId === 'all' ? 'all' : reportType === 'workload_report' ? 'all' : projectScopeId
  );

  // Build tabular export rows based on active reportType
  const getExportTable = (): { headers: string[]; rows: (string | number)[][] } => {
    if (reportType === 'portfolio_status') {
      return {
        headers: [
          'Mã Dự án',
          'Tên Dự án',
          'Ngành / Lĩnh vực',
          'Trạng thái',
          'Sức khỏe',
          'Tổng công việc',
          'Đã hoàn thành',
          'Tỷ lệ hoàn thành (%)',
          'Tiến độ trọng số giờ (%)',
          'Quá hạn',
          'Bị chặn',
          'Ngày bắt đầu',
          'Ngày kết thúc',
        ],
        rows: projects.map((p) => {
          const m = calculateProjectMetrics(p, tasks);
          return [
            p.code,
            p.name,
            p.industry,
            PROJECT_STATUS_CONFIG[p.status].label,
            PROJECT_HEALTH_CONFIG[m.computedHealth].label,
            m.totalTasks,
            m.completedTasks,
            `${m.completionRatio}%`,
            `${m.weightedProgress}%`,
            m.overdueTasks,
            m.blockedTasks,
            p.startDate,
            p.endDate,
          ];
        }),
      };
    }

    if (reportType === 'workload_report') {
      return {
        headers: [
          'Nhân sự',
          'Vai trò',
          'Phòng ban',
          'Định mức tuần (Giờ)',
          'Tải kế hoạch tuần (Giờ)',
          'Tỷ lệ sử dụng (%)',
          'Trạng thái tải',
          'Số việc trong tuần',
        ],
        rows: memberWorkloads.map((mw) => [
          mw.user.name,
          mw.user.role,
          mw.user.department,
          mw.capacityHours,
          mw.plannedHours,
          `${mw.utilizationPercent}%`,
          mw.isOverloaded
            ? `Quá tải (+${mw.overloadHours}h)`
            : `Còn trống (${mw.availableHours}h)`,
          mw.allocations.length,
        ]),
      };
    }

    // project_status or task_report
    return {
      headers: [
        'Mã việc',
        'Tên công việc',
        'Dự án',
        'Người phụ trách',
        'Trạng thái',
        'Mức ưu tiên',
        'Ngày bắt đầu',
        'Hạn hoàn thành',
        'Giờ ước tính',
        'Tiến độ (%)',
        'Quá hạn',
      ],
      rows: baseTasks.map((t) => {
        const proj = projects.find((p) => p.id === t.projectId);
        const assignee = users.find((u) => u.id === t.assigneeId);
        return [
          t.code,
          t.title,
          proj?.name || '',
          assignee?.name || 'Chưa phân công',
          TASK_STATUS_CONFIG[t.status].label,
          TASK_PRIORITY_CONFIG[t.priority].label,
          t.startDate,
          t.dueDate,
          t.estimatedHours,
          `${t.progress}%`,
          isTaskOverdue(t, DEMO_TODAY) ? 'Quá hạn' : 'Đúng hạn',
        ];
      }),
    };
  };

  const handleExportCSV = () => {
    const { headers, rows } = getExportTable();
    const escapeCell = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;
    const csvContent =
      '\uFEFF' +
      [
        headers.map(escapeCell).join(','),
        ...rows.map((r) => r.map(escapeCell).join(',')),
      ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NexoFlow-${reportType}-${DEMO_TODAY}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addToast({
      title: 'Đã xuất file CSV thành công',
      description: `Tệp NexoFlow-${reportType}-${DEMO_TODAY}.csv đã được tải xuống.`,
      type: 'success',
    });
  };

  const handleExportExcel = () => {
    const { headers, rows } = getExportTable();
    const activeTab = reportTabs.find((t) => t.id === reportType);
    const filename = `NexoFlow-${reportType}-${DEMO_TODAY}.xlsx`;

    downloadGenuineXlsx(filename, {
      sheetName: reportType,
      reportTitle: activeTab?.label || 'Báo cáo NexoFlow',
      generatedAt,
      referenceDate: formatDateVN(DEMO_TODAY),
      headers,
      rows,
    });

    addToast({
      title: 'Đã xuất sổ tính Excel (.xlsx) chuẩn OpenXML',
      description: `Tệp ${filename} đã được tải xuống thành công.`,
      type: 'success',
    });
  };

  const handlePrintPDF = () => {
    window.print();
  };

  const reportTabs: { id: ReportType; label: string; desc: string }[] = [
    {
      id: 'project_status',
      label: '1. Báo cáo Trạng thái Dự án',
      desc: 'Tổng hợp KPI tiến độ, sức khỏe và danh sách công việc theo dự án',
    },
    {
      id: 'portfolio_status',
      label: '2. Báo cáo Danh mục Dự án',
      desc: 'So sánh toàn bộ các dự án trong doanh nghiệp',
    },
    {
      id: 'task_report',
      label: '3. Báo cáo Chi tiết Công việc',
      desc: 'Bảng kê chi tiết trạng thái, hạn hoàn thành và giờ ước tính',
    },
    {
      id: 'workload_report',
      label: '4. Báo cáo Phân bổ Nguồn lực',
      desc: 'Phân tích công suất định mức và tải kế hoạch của từng thành viên',
    },
  ];

  const targetProjectMetrics = calculateProjectMetrics(targetProject, tasks);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
      {/* Report Type Selector & Export Toolbar (Hidden when printing) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Báo cáo Trạng thái Hiện tại (Current-State Live Reports)
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
              Trung tâm Báo cáo & Xuất Dữ liệu Quản trị
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Dữ liệu báo cáo được tính toán thời gian thực từ trạng thái dự án, công việc và phân bổ nguồn lực hiện hành (không phải bản chụp lịch sử tĩnh).
            </p>
          </div>

          {/* Export Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshTimestamp}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600" />
              <span>Xuất CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
              title="Xuất sổ tính Microsoft Excel định dạng .xlsx chuẩn OpenXML"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Xuất Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPDF}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
              title="Mở hộp thoại In trình duyệt để in hoặc Lưu thành PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In / Lưu PDF (Hộp thoại In)</span>
            </button>
          </div>
        </div>

        {/* 4 Ready-Made Report Templates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {reportTabs.map((tab) => {
            const active = reportType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReportType(tab.id)}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/15'
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50/40'
                }`}
              >
                <p className="text-xs font-bold text-slate-900">{tab.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                  {tab.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Report Filters */}
        <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Filter className="w-3.5 h-3.5 text-indigo-600" />
            <span>Bộ lọc báo cáo:</span>
          </div>

          {(reportType === 'project_status' || reportType === 'task_report') && (
            <select
              aria-label="Chọn dự án báo cáo"
              value={projectScopeId}
              onChange={(e) => setProjectScopeId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
            >
              {reportType === 'task_report' && (
                <option value="all">Tất cả dự án ({projects.length})</option>
              )}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.code}] {p.name}
                </option>
              ))}
            </select>
          )}

          {(reportType === 'project_status' || reportType === 'task_report') && (
            <>
              <select
                aria-label="Lọc trạng thái báo cáo"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-700"
              >
                <option value="all">Tất cả trạng thái</option>
                {(Object.keys(TASK_STATUS_CONFIG) as TaskStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {TASK_STATUS_CONFIG[st].label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Lọc nhân sự báo cáo"
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-700"
              >
                <option value="all">Tất cả nhân sự</option>
                <option value="unassigned">Chưa phân công</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span>Từ:</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-200 text-xs"
                />
                <span>Đến:</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-200 text-xs"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* PRINTABLE REPORT PREVIEW CONTAINER */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6 print-container">
        {/* Official Report Banner Header */}
        <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-600">
              <FileText className="w-4 h-4" />
              <span>NEXOFLOW ENTERPRISE • BÁO CÁO TRẠNG THÁI HIỆN TẠI</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              {reportTabs.find((t) => t.id === reportType)?.label}
            </h2>
            {reportType === 'project_status' && (
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                Dự án: [{targetProject.code}] {targetProject.name} ({targetProject.industry})
              </p>
            )}
          </div>

          <div className="text-xs text-slate-500 sm:text-right font-mono space-y-0.5">
            <p>
              Thời điểm kết xuất: <strong className="text-slate-800">{generatedAt}</strong>
            </p>
            <p>Ngày tham chiếu hệ thống: {formatDateVN(DEMO_TODAY)}</p>
            <p className="text-[11px] text-indigo-600">
              Loại dữ liệu: Trạng thái thực tế hiện hành (Current-State)
            </p>
          </div>
        </div>

        {/* REPORT 1: PROJECT STATUS REPORT */}
        {reportType === 'project_status' && (
          <div className="space-y-6">
            {/* Summary Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-semibold uppercase text-slate-400">
                  Tỷ lệ hoàn thành
                </span>
                <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                  {targetProjectMetrics.completionRatio}%
                </p>
                <span className="text-xs text-slate-500">
                  {targetProjectMetrics.completedTasks}/{targetProjectMetrics.totalTasks} công việc
                </span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-semibold uppercase text-slate-400">
                  Tiến độ trọng số giờ
                </span>
                <p className="text-2xl font-bold font-mono text-indigo-600 mt-1">
                  {targetProjectMetrics.weightedProgress}%
                </p>
                <span className="text-xs text-slate-500">
                  {targetProjectMetrics.completedHours}/{targetProjectMetrics.totalEstimatedHours} giờ
                </span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-semibold uppercase text-slate-400">
                  Quá hạn / Bị chặn
                </span>
                <p className="text-2xl font-bold font-mono text-rose-600 mt-1">
                  {targetProjectMetrics.overdueTasks} / {targetProjectMetrics.blockedTasks}
                </p>
                <span className="text-xs text-slate-500">
                  Sức khỏe: {PROJECT_HEALTH_CONFIG[targetProjectMetrics.computedHealth].label}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-semibold uppercase text-slate-400">
                  Cột mốc đạt được
                </span>
                <p className="text-2xl font-bold font-mono text-amber-600 mt-1">
                  {targetProjectMetrics.milestonesCompleted}/{targetProjectMetrics.milestonesTotal}
                </p>
                <span className="text-xs text-slate-500">
                  Khung: {formatDateVN(targetProject.startDate, 'dd/MM')} –{' '}
                  {formatDateVN(targetProject.endDate, 'dd/MM/yyyy')}
                </span>
              </div>
            </div>

            {/* Filtered Tasks Table inside Project Status Report */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 px-3">Mã</th>
                    <th className="py-2.5 px-3">Tên công việc</th>
                    <th className="py-2.5 px-3">Người phụ trách</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    <th className="py-2.5 px-3">Hạn hoàn thành</th>
                    <th className="py-2.5 px-3 text-right">Nỗ lực</th>
                    <th className="py-2.5 px-3 text-right">Tiến độ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {baseTasks.map((t) => {
                    const assignee = users.find((u) => u.id === t.assigneeId);
                    return (
                      <tr key={t.id}>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-600">
                          {t.code}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {t.title}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {assignee?.name || 'Chưa phân công'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              TASK_STATUS_CONFIG[t.status].badgeClass
                            }`}
                          >
                            {TASK_STATUS_CONFIG[t.status].label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          {formatDateVN(t.dueDate)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {t.estimatedHours}h
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {t.progress}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REPORT 2: PORTFOLIO STATUS REPORT */}
        {reportType === 'portfolio_status' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-3">Mã</th>
                  <th className="py-3 px-3">Dự án</th>
                  <th className="py-3 px-3">Lĩnh vực</th>
                  <th className="py-3 px-3">Sức khỏe</th>
                  <th className="py-3 px-3 text-right">Hoàn thành</th>
                  <th className="py-3 px-3 text-right">Trọng số giờ</th>
                  <th className="py-3 px-3 text-right">Tổng giờ dự kiến</th>
                  <th className="py-3 px-3 text-right">Quá hạn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((p) => {
                  const m = calculateProjectMetrics(p, tasks);
                  return (
                    <tr key={p.id}>
                      <td className="py-3 px-3 font-mono font-bold text-slate-700">
                        {p.code}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900">{p.name}</td>
                      <td className="py-3 px-3 text-slate-600">{p.industry}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            PROJECT_HEALTH_CONFIG[m.computedHealth].badgeClass
                          }`}
                        >
                          {PROJECT_HEALTH_CONFIG[m.computedHealth].label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold">
                        {m.completedTasks}/{m.totalTasks} ({m.completionRatio}%)
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-indigo-700 font-bold">
                        {m.weightedProgress}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        {m.totalEstimatedHours}h
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-rose-600 font-bold">
                        {m.overdueTasks}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* REPORT 3: DETAILED TASK REPORT */}
        {reportType === 'task_report' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2.5 px-3">Mã</th>
                  <th className="py-2.5 px-3">Công việc</th>
                  <th className="py-2.5 px-3">Dự án</th>
                  <th className="py-2.5 px-3">Người phụ trách</th>
                  <th className="py-2.5 px-3">Ưu tiên</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  <th className="py-2.5 px-3">Lịch trình</th>
                  <th className="py-2.5 px-3 text-right">Giờ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {baseTasks.map((t) => {
                  const proj = projects.find((p) => p.id === t.projectId);
                  const assignee = users.find((u) => u.id === t.assigneeId);
                  return (
                    <tr key={t.id}>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-600">
                        {t.code}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {t.title}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{proj?.code}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">
                        {assignee?.name || 'Chưa phân công'}
                      </td>
                      <td className="py-2.5 px-3">
                        {TASK_PRIORITY_CONFIG[t.priority].label}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            TASK_STATUS_CONFIG[t.status].badgeClass
                          }`}
                        >
                          {TASK_STATUS_CONFIG[t.status].label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        {formatDateVN(t.startDate, 'dd/MM')} –{' '}
                        {formatDateVN(t.dueDate, 'dd/MM/yyyy')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {t.estimatedHours}h
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* REPORT 4: WORKLOAD REPORT */}
        {reportType === 'workload_report' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Tuần tham chiếu: <strong>{weekInfo.weekLabel}</strong> (Tính theo quy tắc phân bổ giờ ước tính của các công việc chưa hoàn thành qua các ngày làm việc Thứ 2 – Thứ 6).
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-3">Nhân sự</th>
                    <th className="py-3 px-3">Vai trò / Phòng ban</th>
                    <th className="py-3 px-3 text-right">Định mức tuần</th>
                    <th className="py-3 px-3 text-right">Tải kế hoạch</th>
                    <th className="py-3 px-3 text-right">Hiệu suất sử dụng</th>
                    <th className="py-3 px-3">Chi tiết công việc phân bổ trong tuần</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {memberWorkloads.map((mw) => (
                    <tr key={mw.user.id}>
                      <td className="py-3 px-3 font-bold text-slate-900">
                        {mw.user.name}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {mw.user.role} ({mw.user.department})
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        {mw.capacityHours}h
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-bold ${
                          mw.isOverloaded ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {mw.plannedHours}h
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold">
                        {mw.utilizationPercent}%{' '}
                        {mw.isOverloaded ? `(Quá tải +${mw.overloadHours}h)` : ''}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-slate-700">
                        {mw.allocations.map((a) => (
                          <span
                            key={a.task.id}
                            className="inline-block mr-2 mb-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200"
                          >
                            [{a.task.code}] {a.task.title} ({a.weeklyHours}h)
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
