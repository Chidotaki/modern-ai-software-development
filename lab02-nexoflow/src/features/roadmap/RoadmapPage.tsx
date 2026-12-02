import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  parseISO,
} from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Flag,
  FolderKanban,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ProjectStatus, TimelineScale } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  calculateProjectMetrics,
  DEMO_TODAY,
  formatDateVN,
  PROJECT_HEALTH_CONFIG,
  PROJECT_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';

export const RoadmapPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    projects,
    tasks,
    users,
    setSelectedProjectId,
    setActiveProjectView,
    setSelectedTaskId,
  } = useAppStore();

  const [scale, setScale] = useState<TimelineScale>('week');
  const [dayWidth, setDayWidth] = useState<number>(18);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [healthFilter, setHealthFilter] = useState<string>('all');
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({
    'proj-mkt': true,
    'proj-web': true,
  });

  const timelineScrollRef = useRef<HTMLDivElement | null>(null);

  const filteredProjects = projects.filter((p) => {
    const m = calculateProjectMetrics(p, tasks);
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (healthFilter !== 'all' && m.computedHealth !== healthFilter) return false;
    return true;
  });

  const { timelineStart, daysList, monthGroups } = useMemo(() => {
    const allDates: string[] = [DEMO_TODAY];
    projects.forEach((p) => {
      allDates.push(p.startDate, p.endDate);
    });
    allDates.sort();
    const minDate = addDays(parseISO(allDates[0] || DEMO_TODAY), -7);
    const maxDate = addDays(
      parseISO(allDates[allDates.length - 1] || DEMO_TODAY),
      14
    );
    const days = eachDayOfInterval({ start: minDate, end: maxDate });

    const groups: { key: string; label: string; count: number }[] = [];
    days.forEach((d) => {
      const key = format(d, 'yyyy-MM');
      const label = format(d, 'MMMM yyyy', { locale: vi });
      const last = groups[groups.length - 1];
      if (last && last.key === key) {
        last.count += 1;
      } else {
        groups.push({ key, label, count: 1 });
      }
    });

    return {
      timelineStart: minDate,
      daysList: days,
      monthGroups: groups,
    };
  }, [projects]);

  const applyZoom = (nextWidth: number) => {
    const clamped = Math.min(48, Math.max(6, Math.round(nextWidth)));
    setDayWidth(clamped);
    if (clamped >= 26) setScale('day');
    else if (clamped >= 12) setScale('week');
    else setScale('month');
  };

  const scrollToToday = () => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const todayIdx = differenceInCalendarDays(
      parseISO(DEMO_TODAY),
      timelineStart
    );
    el.scrollTo({
      left: Math.max(0, todayIdx * dayWidth - el.clientWidth / 3),
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    const t = setTimeout(scrollToToday, 80);
    return () => clearTimeout(t);
  }, []);

  // Compatible Ctrl+Wheel Zoom & Shift+Wheel Horizontal Scroll
  useEffect(() => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        applyZoom(dayWidth * (e.deltaY < 0 ? 1.15 : 0.87));
      } else if (e.shiftKey) {
        e.preventDefault();
        el.scrollLeft += e.deltaY !== 0 ? e.deltaY : e.deltaX;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [dayWidth]);

  const totalWidth = daysList.length * dayWidth;
  const todayOffsetDays = differenceInCalendarDays(
    parseISO(DEMO_TODAY),
    timelineStart
  );
  const todayLeftPx = todayOffsetDays * dayWidth + dayWidth / 2;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
      {/* Header & Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            Tầm nhìn Danh mục Chiến lược (Portfolio Roadmap)
          </span>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
            Lộ trình Tổng thể Đa Dự án & Cột mốc Quan trọng
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi sự giao thoa thời gian giữa các dự án, tiến độ hoàn thành và các cột mốc chiến lược. Nhấp vào dự án để đi sâu vào Smart Timeline.
          </p>
        </div>

        {/* Filters & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc trạng thái dự án trên lộ trình"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">Mọi trạng thái dự án</option>
            {(Object.keys(PROJECT_STATUS_CONFIG) as ProjectStatus[]).map((st) => (
              <option key={st} value={st}>
                {PROJECT_STATUS_CONFIG[st].label}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc sức khỏe dự án"
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">Mọi tình trạng sức khỏe</option>
            <option value="on_track">Đúng tiến độ</option>
            <option value="at_risk">Có rủi ro</option>
            <option value="off_track">Chậm tiến độ</option>
          </select>

          {/* Scale Switcher */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            {(['day', 'week', 'month'] as TimelineScale[]).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => {
                  setScale(sc);
                  if (sc === 'day') setDayWidth(32);
                  if (sc === 'week') setDayWidth(18);
                  if (sc === 'month') setDayWidth(9);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  scale === sc
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                {sc === 'day' ? 'Ngày' : sc === 'week' ? 'Tuần' : 'Tháng'}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => applyZoom(dayWidth - 4)}
              className="p-1.5 text-slate-600 hover:bg-slate-50"
              title="Thu nhỏ"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyZoom(dayWidth + 4)}
              className="p-1.5 text-slate-600 hover:bg-slate-50 border-l border-slate-200"
              title="Phóng to"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={scrollToToday}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
          >
            <Crosshair className="w-3.5 h-3.5 text-rose-500" />
            <span>Hôm nay</span>
          </button>
        </div>
      </div>

      {/* PORTFOLIO ROADMAP SPLIT VIEW */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex">
        {/* Left Project List Column */}
        <div className="w-72 sm:w-88 shrink-0 border-r border-slate-200 bg-white z-20 flex flex-col">
          <div className="h-[56px] px-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Danh mục Dự án ({filteredProjects.length})</span>
            <span>Tiến độ</span>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredProjects.map((project) => {
              const metrics = calculateProjectMetrics(project, tasks);
              const healthCfg = PROJECT_HEALTH_CONFIG[metrics.computedHealth];
              const isExpanded = Boolean(expandedProjects[project.id]);
              const manager = users.find((u) => u.id === project.managerId);

              return (
                <React.Fragment key={project.id}>
                  {/* Project Master Row */}
                  <div className="h-[68px] px-4 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors">
                    <div className="flex items-start gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProjects((prev) => ({
                            ...prev,
                            [project.id]: !prev[project.id],
                          }))
                        }
                        className="mt-1 p-0.5 rounded hover:bg-slate-200 text-slate-500"
                        title="Mở/Đóng các giai đoạn dự án"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: project.color }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProjectId(project.id);
                              setActiveProjectView('timeline');
                              navigate('/projects');
                            }}
                            className="text-xs font-bold text-slate-900 hover:text-indigo-600 truncate text-left"
                          >
                            [{project.code}] {project.name}
                          </button>
                        </div>

                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${healthCfg.badgeClass}`}
                          >
                            {healthCfg.label}
                          </span>
                          {manager && <UserAvatar user={manager} size="xs" />}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono text-xs font-bold text-slate-900 block">
                        {metrics.completionRatio}%
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(project.id);
                          navigate('/projects');
                        }}
                        className="text-[10px] font-semibold text-indigo-600 hover:underline inline-flex items-center"
                      >
                        Chi tiết <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Phase Rows */}
                  {isExpanded &&
                    project.phases.map((phase) => (
                      <div
                        key={phase.id}
                        className="h-[40px] pl-10 pr-4 bg-slate-50/70 flex items-center justify-between text-xs text-slate-600"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: phase.color }}
                          />
                          <span className="truncate font-medium">
                            {phase.name}
                          </span>
                        </div>
                      </div>
                    ))}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Right Timeline Canvas */}
        <div
          ref={timelineScrollRef}
          className="flex-1 overflow-x-auto relative bg-white select-none"
        >
          <div style={{ width: totalWidth }} className="relative">
            {/* Time Header (56px) */}
            <div className="sticky top-0 z-20 h-[56px] bg-slate-50 border-b border-slate-200 flex flex-col">
              <div className="flex h-[28px] border-b border-slate-200/80">
                {monthGroups.map((m) => (
                  <div
                    key={m.key}
                    style={{ width: m.count * dayWidth }}
                    className="border-r border-slate-200 px-2.5 flex items-center text-[11px] font-bold uppercase tracking-wider text-slate-600 truncate"
                  >
                    {m.label}
                  </div>
                ))}
              </div>
              <div className="flex h-[28px]">
                {daysList.map((d) => {
                  const dateStr = format(d, 'yyyy-MM-dd');
                  const isToday = dateStr === DEMO_TODAY;
                  const showLabel =
                    dayWidth >= 20 || d.getDate() === 1 || d.getDay() === 1;
                  return (
                    <div
                      key={dateStr}
                      style={{ width: dayWidth }}
                      className={`shrink-0 border-r border-slate-200/50 flex items-center justify-center text-[10px] font-mono ${
                        isToday
                          ? 'bg-rose-500 text-white font-bold'
                          : 'text-slate-500'
                      }`}
                    >
                      {showLabel ? format(d, 'dd') : ''}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Today Indicator Line */}
            {todayOffsetDays >= 0 && todayOffsetDays < daysList.length && (
              <div
                style={{ left: todayLeftPx }}
                className="absolute top-[56px] bottom-0 w-0.5 bg-rose-500 z-20 pointer-events-none"
              >
                <div className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-bold whitespace-nowrap -translate-x-1/2">
                  Hôm nay 07/11
                </div>
              </div>
            )}

            {/* Project & Phase Timeline Bars */}
            <div className="divide-y divide-slate-100">
              {filteredProjects.map((project) => {
                const metrics = calculateProjectMetrics(project, tasks);
                const projectTasks = tasks.filter(
                  (t) => t.projectId === project.id
                );
                const projectMilestones = projectTasks.filter(
                  (t) => t.isMilestone && t.status !== 'cancelled'
                );

                const startOffset = differenceInCalendarDays(
                  parseISO(project.startDate),
                  timelineStart
                );
                const endOffset = differenceInCalendarDays(
                  parseISO(project.endDate),
                  timelineStart
                );
                const spanDays = Math.max(1, endOffset - startOffset + 1);
                const leftPx = startOffset * dayWidth;
                const widthPx = spanDays * dayWidth;
                const isExpanded = Boolean(expandedProjects[project.id]);

                return (
                  <React.Fragment key={`rm-row-${project.id}`}>
                    {/* Project Bar Row (68px) */}
                    <div className="h-[68px] relative flex items-center">
                      <div
                        style={{
                          left: leftPx,
                          width: widthPx,
                          backgroundColor: `${project.color}22`,
                          borderColor: project.color,
                        }}
                        onClick={() => {
                          setSelectedProjectId(project.id);
                          setActiveProjectView('timeline');
                          navigate('/projects');
                        }}
                        className="absolute h-9 rounded-xl border-2 cursor-pointer overflow-hidden flex items-center px-3 hover:shadow-md transition-all group"
                        title={`${project.name}\nThời gian: ${formatDateVN(
                          project.startDate
                        )} – ${formatDateVN(project.endDate)}\nHoàn thành: ${
                          metrics.completionRatio
                        }% • Nhấp để mở Smart Timeline của dự án`}
                      >
                        {/* Progress Fill */}
                        <div
                          style={{
                            width: `${metrics.completionRatio}%`,
                            backgroundColor: project.color,
                          }}
                          className="absolute inset-y-0 left-0 opacity-85 transition-all"
                        />

                        <div className="relative z-10 flex items-center justify-between w-full text-xs font-bold">
                          <span className="text-slate-900 bg-white/90 px-2 py-0.5 rounded shadow-2xs truncate">
                            {project.name} ({metrics.completionRatio}%)
                          </span>
                          <span className="font-mono text-[10px] bg-slate-900/80 text-white px-2 py-0.5 rounded hidden sm:inline">
                            {formatDateVN(project.startDate, 'dd/MM')} –{' '}
                            {formatDateVN(project.endDate, 'dd/MM')}
                          </span>
                        </div>
                      </div>

                      {/* Milestones overlaid along the project row */}
                      {projectMilestones.map((ms) => {
                        const msOffset = differenceInCalendarDays(
                          parseISO(ms.dueDate),
                          timelineStart
                        );
                        const msLeft = msOffset * dayWidth + dayWidth / 2 - 10;
                        return (
                          <button
                            key={ms.id}
                            type="button"
                            style={{ left: msLeft }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTaskId(ms.id);
                            }}
                            className="absolute top-1.5 z-20 flex items-center gap-1 group"
                            title={`Cột mốc: ${ms.title} (${formatDateVN(
                              ms.dueDate
                            )})`}
                          >
                            <div
                              className={`w-4 h-4 rotate-45 border-2 border-white shadow-sm ${
                                ms.status === 'completed'
                                  ? 'bg-emerald-500'
                                  : 'bg-amber-500'
                              }`}
                            />
                            <span className="text-[10px] font-bold text-amber-900 bg-amber-50/95 border border-amber-300 px-1.5 py-0.2 rounded shadow-2xs whitespace-nowrap">
                              ★ {ms.title}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Expanded Phase Bars */}
                    {isExpanded &&
                      project.phases.map((phase) => {
                        const phaseTasks = projectTasks.filter(
                          (t) => t.phaseId === phase.id
                        );
                        if (phaseTasks.length === 0) {
                          return (
                            <div
                              key={`rm-ph-${phase.id}`}
                              className="h-[40px] bg-slate-50/40"
                            />
                          );
                        }
                        const pDates = phaseTasks
                          .flatMap((t) => [t.startDate, t.dueDate])
                          .sort();
                        const pStart = pDates[0];
                        const pEnd = pDates[pDates.length - 1];
                        const pStartOffset = differenceInCalendarDays(
                          parseISO(pStart),
                          timelineStart
                        );
                        const pEndOffset = differenceInCalendarDays(
                          parseISO(pEnd),
                          timelineStart
                        );
                        const pSpan = Math.max(1, pEndOffset - pStartOffset + 1);

                        return (
                          <div
                            key={`rm-ph-${phase.id}`}
                            className="h-[40px] bg-slate-50/40 relative flex items-center"
                          >
                            <div
                              style={{
                                left: pStartOffset * dayWidth,
                                width: pSpan * dayWidth,
                                backgroundColor: phase.color,
                              }}
                              className="absolute h-5 rounded-md opacity-85 px-2 flex items-center text-[10px] font-semibold text-white truncate shadow-2xs"
                            >
                              {phase.name} ({formatDateVN(pStart, 'dd/MM')}–
                              {formatDateVN(pEnd, 'dd/MM')})
                            </div>
                          </div>
                        );
                      })}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
