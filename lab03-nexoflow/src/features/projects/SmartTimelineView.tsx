import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  isWeekend,
  parseISO,
} from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Flag,
  GitBranch,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Redo2,
  SlidersHorizontal,
  Smartphone,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Project, Task, TimelineScale } from '../../models/types';
import { useAppStore } from '../../store/useAppStore';
import {
  DEMO_TODAY,
  evaluatePredecessorConstraints,
  formatDateVN,
  getParentTaskRollup,
  TASK_STATUS_CONFIG,
} from '../../utils/calculations';
import { UserAvatar } from '../../components/common/UserAvatar';

interface SmartTimelineViewProps {
  project: Project;
  tasks: Task[];
  allProjectTasks: Task[];
}

type TimelineRow =
  | { type: 'phase'; id: string; name: string; color: string; taskCount: number }
  | { type: 'task'; task: Task; isSubtask: boolean; hasChildren: boolean };

interface DragInteractionState {
  taskId: string;
  mode: 'move' | 'resize-left' | 'resize-right';
  startClientX: number;
  originalStart: string;
  originalDue: string;
  previewStart: string;
  previewDue: string;
  hasMoved: boolean;
}

const ROW_HEIGHT = 42;

export const SmartTimelineView: React.FC<SmartTimelineViewProps> = ({
  project,
  tasks,
  allProjectTasks,
}) => {
  const {
    users,
    setSelectedTaskId,
    proposeTaskScheduleChangeApi,
    addTaskDependencyApi,
    undoStack,
    redoStack,
    undoScheduleChangeApi,
    redoScheduleChangeApi,
    addToast,
  } = useAppStore();

  const [scale, setScale] = useState<TimelineScale>('day');
  const [dayWidth, setDayWidth] = useState<number>(36); // px per calendar day
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(true);
  const [leftPanelWidth, setLeftPanelWidth] = useState<number>(320);
  const [showAllDependencies, setShowAllDependencies] = useState<boolean>(true);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});
  const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});
  const [dragState, setDragState] = useState<DragInteractionState | null>(null);
  const [mobileSafeMode, setMobileSafeMode] = useState<boolean>(false);
  const [quickDepPredecessorId, setQuickDepPredecessorId] = useState<string>('');

  const rightScrollRef = useRef<HTMLDivElement | null>(null);
  const leftBodyRef = useRef<HTMLDivElement | null>(null);
  const pinchStateRef = useRef<{
    initialDistance: number;
    initialDayWidth: number;
    midpointClientX: number;
  } | null>(null);

  // Auto-detect mobile screen size on mount and resize
  useEffect(() => {
    const checkViewport = () => {
      if (window.innerWidth < 768) {
        setLeftPanelOpen(false);
        setMobileSafeMode(true);
      }
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Compute timeline date bounds with comfortable padding
  const { timelineStart, timelineEnd, daysList } = useMemo(() => {
    const allDates: string[] = [project.startDate, project.endDate, DEMO_TODAY];
    tasks.forEach((t) => {
      allDates.push(t.startDate, t.dueDate);
    });
    allDates.sort();
    const minDate = parseISO(allDates[0] || DEMO_TODAY);
    const maxDate = parseISO(allDates[allDates.length - 1] || DEMO_TODAY);

    const start = addDays(minDate, -7);
    const end = addDays(maxDate, 14);
    const interval = eachDayOfInterval({ start, end });
    return {
      timelineStart: start,
      timelineEnd: end,
      daysList: interval,
    };
  }, [project.startDate, project.endDate, tasks]);

  // Build visible hierarchical rows
  const rows: TimelineRow[] = useMemo(() => {
    const result: TimelineRow[] = [];
    const topTasks = tasks.filter((t) => !t.parentId);

    const sortedPhases = project.phases.slice().sort((a, b) => a.order - b.order);
    for (const phase of sortedPhases) {
      const phaseTasks = topTasks.filter((t) => t.phaseId === phase.id);
      if (phaseTasks.length === 0) continue;

      result.push({
        type: 'phase',
        id: phase.id,
        name: phase.name,
        color: phase.color,
        taskCount: phaseTasks.length,
      });

      if (collapsedPhases[phase.id]) continue;

      for (const task of phaseTasks) {
        const children = tasks.filter((st) => st.parentId === task.id);
        result.push({
          type: 'task',
          task,
          isSubtask: false,
          hasChildren: children.length > 0,
        });

        if (!collapsedParents[task.id]) {
          for (const sub of children) {
            result.push({
              type: 'task',
              task: sub,
              isSubtask: true,
              hasChildren: false,
            });
          }
        }
      }
    }
    return result;
  }, [project.phases, tasks, collapsedPhases, collapsedParents]);

  // Map taskId to row index for SVG dependency arrows
  const taskRowIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((r, idx) => {
      if (r.type === 'task') {
        map.set(r.task.id, idx);
      }
    });
    return map;
  }, [rows]);

  // Scale change handler
  const handleScaleChange = (newScale: TimelineScale) => {
    setScale(newScale);
    if (newScale === 'day') setDayWidth(36);
    if (newScale === 'week') setDayWidth(18);
    if (newScale === 'month') setDayWidth(8);
  };

  // Zoom with cursor preservation
  const applyZoom = (nextDayWidth: number, clientX?: number) => {
    const clamped = Math.min(72, Math.max(6, Math.round(nextDayWidth)));
    if (clamped === dayWidth) return;

    const container = rightScrollRef.current;
    if (container && clientX !== undefined) {
      const rect = container.getBoundingClientRect();
      const offsetXInViewport = clientX - rect.left;
      const dateOffsetDays = (container.scrollLeft + offsetXInViewport) / dayWidth;

      setDayWidth(clamped);
      if (clamped >= 28) setScale('day');
      else if (clamped >= 13) setScale('week');
      else setScale('month');

      requestAnimationFrame(() => {
        if (rightScrollRef.current) {
          rightScrollRef.current.scrollLeft = Math.max(
            0,
            dateOffsetDays * clamped - offsetXInViewport
          );
        }
      });
    } else {
      setDayWidth(clamped);
      if (clamped >= 28) setScale('day');
      else if (clamped >= 13) setScale('week');
      else setScale('month');
    }
  };

  // Scroll to Today
  const scrollToToday = () => {
    const container = rightScrollRef.current;
    if (!container) return;
    const todayIndex = differenceInCalendarDays(parseISO(DEMO_TODAY), timelineStart);
    const targetX = todayIndex * dayWidth - container.clientWidth / 3;
    container.scrollTo({ left: Math.max(0, targetX), behavior: 'smooth' });
  };

  // Scroll directly to a specific task bar (horizontal + vertical) and focus it
  const scrollToTask = (targetTask: Task) => {
    setFocusedTaskId(targetTask.id);
    const container = rightScrollRef.current;
    if (!container) return;
    const startOffset = differenceInCalendarDays(
      parseISO(targetTask.startDate),
      timelineStart
    );
    const targetX = Math.max(0, startOffset * dayWidth - 48);
    const rowIdx = taskRowIndexMap.get(targetTask.id);
    const targetY =
      rowIdx !== undefined ? Math.max(0, rowIdx * ROW_HEIGHT - 84) : container.scrollTop;
    container.scrollTo({
      left: targetX,
      top: targetY,
      behavior: 'smooth',
    });
  };

  // Horizontal Pan helper for mobile & accessible navigation
  const panHorizontal = (deltaPx: number) => {
    const container = rightScrollRef.current;
    if (!container) return;
    container.scrollBy({ left: deltaPx, behavior: 'smooth' });
  };

  // Touch Pinch-to-Zoom handlers (2-finger pinch zoom; 1-finger native swipe)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      pinchStateRef.current = {
        initialDistance: Math.max(10, dist),
        initialDayWidth: dayWidth,
        midpointClientX: midX,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStateRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchStateRef.current.initialDistance;
      applyZoom(
        pinchStateRef.current.initialDayWidth * ratio,
        pinchStateRef.current.midpointClientX
      );
    }
  };

  const handleTouchEnd = () => {
    pinchStateRef.current = null;
  };

  // Fit to Project
  const fitToProject = () => {
    const container = rightScrollRef.current;
    if (!container) return;
    const totalDays = Math.max(14, daysList.length - 10);
    const idealDayWidth = Math.max(
      8,
      Math.min(48, Math.floor(container.clientWidth / totalDays))
    );
    applyZoom(idealDayWidth);
    requestAnimationFrame(() => {
      if (rightScrollRef.current) {
        rightScrollRef.current.scrollTo({ left: 0, behavior: 'smooth' });
      }
    });
  };

  // Scroll to Today on initial mount
  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToToday();
    }, 80);
    return () => clearTimeout(timer);
  }, [project.id]);

  // Native Mouse Wheel & Non-Passive Multi-Touch Pinch Handler inside Gantt region:
  // - Normal wheel: vertical scroll
  // - Shift + wheel: horizontal scroll
  // - Ctrl + wheel: timeline zoom preserving date under pointer
  // - 2-finger TouchMove: prevent native page zoom and smoothly scale Gantt timeline
  useEffect(() => {
    const el = rightScrollRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
        applyZoom(dayWidth * zoomFactor, e.clientX);
      } else if (e.shiftKey) {
        e.preventDefault();
        el.scrollLeft += e.deltaY !== 0 ? e.deltaY : e.deltaX;
      }
    };

    const onNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStateRef.current) {
        e.preventDefault();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', onNativeTouchMove);
    };
  }, [dayWidth]);

  // Global MouseMove / MouseUp for Drag & Resize direct manipulation
  useEffect(() => {
    if (!dragState) return;

    const handleMouseMove = (e: MouseEvent) => {
      const deltaPx = e.clientX - dragState.startClientX;
      const movedEnough = Math.abs(deltaPx) >= 4;
      const deltaDays = Math.round(deltaPx / dayWidth);

      const origStart = parseISO(dragState.originalStart);
      const origDue = parseISO(dragState.originalDue);

      let nextStart = dragState.originalStart;
      let nextDue = dragState.originalDue;

      if (dragState.mode === 'move') {
        nextStart = format(addDays(origStart, deltaDays), 'yyyy-MM-dd');
        nextDue = format(addDays(origDue, deltaDays), 'yyyy-MM-dd');
      } else if (dragState.mode === 'resize-left') {
        const candidate = addDays(origStart, deltaDays);
        nextStart = format(
          candidate <= origDue ? candidate : origDue,
          'yyyy-MM-dd'
        );
      } else if (dragState.mode === 'resize-right') {
        const candidate = addDays(origDue, deltaDays);
        nextDue = format(
          candidate >= origStart ? candidate : origStart,
          'yyyy-MM-dd'
        );
      }

      setDragState((prev) =>
        prev
          ? {
              ...prev,
              previewStart: nextStart,
              previewDue: nextDue,
              hasMoved: prev.hasMoved || movedEnough,
            }
          : null
      );
    };

    const handleMouseUp = () => {
      if (dragState.hasMoved) {
        if (
          dragState.previewStart !== dragState.originalStart ||
          dragState.previewDue !== dragState.originalDue
        ) {
          void proposeTaskScheduleChangeApi(
            dragState.taskId,
            dragState.previewStart,
            dragState.previewDue
          ).catch((err) =>
            addToast({
              title: 'Cập nhật lịch trình thất bại',
              description: err instanceof Error ? err.message : 'Không thể lưu lịch.',
              type: 'error',
            })
          );
        }
      } else {
        setFocusedTaskId(dragState.taskId);
      }
      setDragState(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragState, dayWidth, proposeTaskScheduleChangeApi, addToast]);

  const startBarInteraction = (
    e: React.MouseEvent,
    task: Task,
    mode: 'move' | 'resize-left' | 'resize-right'
  ) => {
    e.stopPropagation();
    setFocusedTaskId(task.id);
    if (mobileSafeMode) {
      return;
    }
    setDragState({
      taskId: task.id,
      mode,
      startClientX: e.clientX,
      originalStart: task.startDate,
      originalDue: task.dueDate,
      previewStart: task.startDate,
      previewDue: task.dueDate,
      hasMoved: false,
    });
  };

  // Group months for top header
  const monthGroups = useMemo(() => {
    const groups: { key: string; label: string; count: number }[] = [];
    daysList.forEach((d) => {
      const key = format(d, 'yyyy-MM');
      const label = format(d, 'MMMM yyyy', { locale: vi });
      const last = groups[groups.length - 1];
      if (last && last.key === key) {
        last.count += 1;
      } else {
        groups.push({ key, label, count: 1 });
      }
    });
    return groups;
  }, [daysList]);

  const totalTimelineWidth = daysList.length * dayWidth;
  const todayOffsetDays = differenceInCalendarDays(
    parseISO(DEMO_TODAY),
    timelineStart
  );
  const todayLeftPx = todayOffsetDays * dayWidth + dayWidth / 2;

  const getTaskEffectiveDates = (task: Task) => {
    if (dragState && dragState.taskId === task.id) {
      return {
        startDate: dragState.previewStart,
        dueDate: dragState.previewDue,
        isDragging: dragState.hasMoved,
      };
    }
    return {
      startDate: task.startDate,
      dueDate: task.dueDate,
      isDragging: false,
    };
  };

  const getTaskBarGeometry = (task: Task) => {
    const { startDate, dueDate, isDragging } = getTaskEffectiveDates(task);
    const startOffset = differenceInCalendarDays(
      parseISO(startDate),
      timelineStart
    );
    const endOffset = differenceInCalendarDays(parseISO(dueDate), timelineStart);
    const spanDays = Math.max(1, endOffset - startOffset + 1);
    const left = startOffset * dayWidth;
    const width = task.isMilestone ? dayWidth : Math.max(dayWidth, spanDays * dayWidth);
    return { left, width, startDate, dueDate, spanDays, isDragging };
  };

  const focusedTask = focusedTaskId
    ? tasks.find((t) => t.id === focusedTaskId) || null
    : null;

  // Helper to shift focused task via toolbar buttons (accessible non-drag control)
  const shiftFocusedTaskDays = (deltaStart: number, deltaDue: number) => {
    if (!focusedTask) return;
    const newStart = format(
      addDays(parseISO(focusedTask.startDate), deltaStart),
      'yyyy-MM-dd'
    );
    const rawDue = format(
      addDays(parseISO(focusedTask.dueDate), deltaDue),
      'yyyy-MM-dd'
    );
    const newDue = rawDue >= newStart ? rawDue : newStart;
    void proposeTaskScheduleChangeApi(focusedTask.id, newStart, newDue).catch((err) =>
      addToast({
        title: 'Cập nhật lịch trình thất bại',
        description: err instanceof Error ? err.message : 'Không thể lưu lịch.',
        type: 'error',
      })
    );
  };

  return (
    <div
      id="smart-timeline-container"
      data-day-width={dayWidth}
      data-timeline-scale={scale}
      className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col"
    >
      {/* SMART TIMELINE CONTROL TOOLBAR */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-slate-200 bg-slate-50/90 flex flex-wrap items-center justify-between gap-2">
        {/* Left Controls: Toggle Split Panel + Scale Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setLeftPanelOpen(!leftPanelOpen)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            title={leftPanelOpen ? 'Thu gọn bảng danh sách bên trái' : 'Mở bảng danh sách bên trái'}
          >
            {leftPanelOpen ? (
              <PanelLeftClose className="w-4 h-4 text-indigo-600" />
            ) : (
              <PanelLeftOpen className="w-4 h-4 text-indigo-600" />
            )}
            <span className="hidden sm:inline">
              {leftPanelOpen ? 'Thu gọn danh sách' : 'Hiện danh sách'}
            </span>
          </button>

          {/* Scale Switcher: Day / Week / Month */}
          <div className="inline-flex items-center bg-slate-200/75 p-0.5 rounded-lg border border-slate-200">
            {(['day', 'week', 'month'] as TimelineScale[]).map((sc) => {
              const labels: Record<TimelineScale, string> = {
                day: 'Ngày',
                week: 'Tuần',
                month: 'Tháng',
              };
              return (
                <button
                  key={sc}
                  type="button"
                  onClick={() => handleScaleChange(sc)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                    scale === sc
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {labels[sc]}
                </button>
              );
            })}
          </div>

          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => applyZoom(dayWidth - 6)}
              className="p-1.5 text-slate-600 hover:bg-slate-100"
              title="Thu nhỏ Timeline (Ctrl + Lăn chuột xuống)"
              aria-label="Thu nhỏ"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span
              data-testid="timeline-zoom-percent"
              className="px-2 text-[11px] font-mono text-slate-500 border-x border-slate-100"
            >
              {Math.round((dayWidth / 36) * 100)}%
            </span>
            <button
              type="button"
              onClick={() => applyZoom(dayWidth + 6)}
              className="p-1.5 text-slate-600 hover:bg-slate-100"
              title="Phóng to Timeline (Ctrl + Lăn chuột lên)"
              aria-label="Phóng to"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {/* Horizontal Pan + Today Navigation */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => panHorizontal(-220)}
              className="p-1.5 text-slate-600 hover:bg-slate-100 border-r border-slate-100"
              title="Cuộn ngang sang trái"
              aria-label="Cuộn trái"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={scrollToToday}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
              title="Di chuyển tới ngày hôm nay (07/11/2026)"
            >
              <Crosshair className="w-3.5 h-3.5 text-rose-500" />
              <span>Hôm nay</span>
            </button>
            <button
              type="button"
              onClick={() => panHorizontal(220)}
              className="p-1.5 text-slate-600 hover:bg-slate-100 border-l border-slate-100"
              title="Cuộn ngang sang phải"
              aria-label="Cuộn phải"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={fitToProject}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
            title="Thu phóng vừa toàn bộ khung thời gian dự án"
          >
            <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden md:inline">Vừa khung dự án</span>
          </button>

          {/* Quick Task Jumper: Fast task navigation especially when left panel is collapsed on mobile */}
          <select
            aria-label="Đi tới công việc trên Timeline"
            value={focusedTaskId || ''}
            onChange={(e) => {
              const targetId = e.target.value;
              if (!targetId) return;
              const found = tasks.find((t) => t.id === targetId);
              if (found) scrollToTask(found);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 max-w-[175px] sm:max-w-[210px] truncate cursor-pointer focus:outline-none focus:border-indigo-600"
            title="Chọn công việc để cuộn nhanh tới vị trí thanh Gantt"
          >
            <option value="">🎯 Đi tới công việc...</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.code}] {t.title} ({formatDateVN(t.startDate, 'dd/MM')})
              </option>
            ))}
          </select>
        </div>

        {/* Right Controls: Dependency Toggle + Mobile Mode + Undo / Redo */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllDependencies(!showAllDependencies)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              showAllDependencies
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
            title="Bật/Tắt hiển thị toàn bộ đường nối phụ thuộc (Khi tắt chỉ hiện khi chọn công việc)"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Đường phụ thuộc</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileSafeMode(!mobileSafeMode)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 transition-colors md:hidden ${
              mobileSafeMode
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
            title="Khóa kéo thả trực tiếp trên màn hình cảm ứng để tránh sửa nhầm lịch"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{mobileSafeMode ? 'Chạm an toàn' : 'Cho phép kéo'}</span>
          </button>

          {/* Undo / Redo */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={() =>
                void undoScheduleChangeApi().catch((err) =>
                  addToast({
                    title: 'Hoàn tác thất bại',
                    description: err instanceof Error ? err.message : 'Không thể hoàn tác.',
                    type: 'error',
                  })
                )
              }
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 border-r border-slate-200"
              title={
                undoStack.length > 0
                  ? `Hoàn tác: ${undoStack[undoStack.length - 1].description}`
                  : 'Chưa có thay đổi lịch trình để hoàn tác'
              }
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Hoàn tác</span>
              {undoStack.length > 0 && (
                <span className="px-1 rounded bg-indigo-100 text-indigo-700 text-[10px] font-mono">
                  {undoStack.length}
                </span>
              )}
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={() =>
                void redoScheduleChangeApi().catch((err) =>
                  addToast({
                    title: 'Làm lại thất bại',
                    description: err instanceof Error ? err.message : 'Không thể làm lại.',
                    type: 'error',
                  })
                )
              }
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1"
              title="Làm lại thao tác lịch trình"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Làm lại</span>
            </button>
          </div>
        </div>
      </div>

      {/* SPLIT VIEW BODY */}
      <div className="flex flex-1 min-h-[480px] max-h-[620px] overflow-hidden relative select-none">
        {/* LEFT PANEL: Structured Task Hierarchy */}
        {leftPanelOpen && (
          <div
            style={{ width: leftPanelWidth }}
            className="shrink-0 border-r border-slate-200 bg-white flex flex-col z-20"
          >
            {/* Left Header (matches height of 2-row timeline header = 60px) */}
            <div className="h-[60px] px-3.5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
              <span>Cấu trúc Công việc ({tasks.length})</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setLeftPanelWidth((w) => (w <= 280 ? 360 : 260))
                  }
                  className="text-[10px] font-normal text-indigo-600 hover:underline"
                >
                  {leftPanelWidth <= 280 ? 'Rộng hơn' : 'Thu hẹp'}
                </button>
              </div>
            </div>

            {/* Left Rows (synchronized scroll with Right Panel) */}
            <div
              ref={leftBodyRef}
              onScroll={(e) => {
                if (rightScrollRef.current) {
                  rightScrollRef.current.scrollTop = e.currentTarget.scrollTop;
                }
              }}
              className="flex-1 overflow-y-auto overflow-x-hidden divide-y divide-slate-100"
            >
              {rows.map((row) => {
                if (row.type === 'phase') {
                  const isCollapsed = Boolean(collapsedPhases[row.id]);
                  return (
                    <div
                      key={`left-phase-${row.id}`}
                      style={{ height: ROW_HEIGHT }}
                      onClick={() =>
                        setCollapsedPhases((p) => ({ ...p, [row.id]: !p[row.id] }))
                      }
                      className="px-3 bg-slate-100/80 flex items-center justify-between cursor-pointer hover:bg-slate-200/60"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <span className="text-xs font-bold text-slate-800 truncate">
                          {row.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">
                        {row.taskCount}
                      </span>
                    </div>
                  );
                }

                const { task, isSubtask, hasChildren } = row;
                const assignee = users.find((u) => u.id === task.assigneeId);
                const isSelected = focusedTaskId === task.id;
                const isParentCollapsed = Boolean(collapsedParents[task.id]);

                return (
                  <div
                    key={`left-task-${task.id}`}
                    style={{ height: ROW_HEIGHT }}
                    onClick={() => setFocusedTaskId(task.id)}
                    className={`px-3 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/90 text-indigo-950 font-semibold'
                        : isSubtask
                        ? 'bg-slate-50/40 hover:bg-slate-50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 min-w-0 flex-1 ${
                        isSubtask ? 'pl-5' : ''
                      }`}
                    >
                      {hasChildren ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCollapsedParents((p) => ({
                              ...p,
                              [task.id]: !p[task.id],
                            }));
                          }}
                          className="p-0.5 rounded hover:bg-slate-200 text-slate-500 shrink-0"
                        >
                          {isParentCollapsed ? (
                            <ChevronRight className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      ) : (
                        <span className="w-3.5 text-center text-slate-300 text-xs shrink-0">
                          {isSubtask ? '↳' : ''}
                        </span>
                      )}

                      {task.isMilestone && (
                        <Flag className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                      )}

                      <span className="font-mono text-[10px] text-slate-400 shrink-0">
                        {task.code}
                      </span>

                      <span
                        className={`text-xs truncate ${
                          task.status === 'completed'
                            ? 'line-through text-slate-400'
                            : 'text-slate-800'
                        }`}
                        title={task.title}
                      >
                        {task.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <UserAvatar user={assignee} size="xs" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTaskId(task.id);
                        }}
                        className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-100/60"
                        title="Mở chi tiết & thiết lập phụ thuộc"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* RIGHT PANEL: Interactive Gantt Timeline Canvas */}
        <div
          ref={rightScrollRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onScroll={(e) => {
            if (leftBodyRef.current) {
              leftBodyRef.current.scrollTop = e.currentTarget.scrollTop;
            }
          }}
          className="flex-1 overflow-auto relative bg-white touch-pan-x touch-pan-y"
        >
          <div
            style={{
              width: totalTimelineWidth,
              minHeight: rows.length * ROW_HEIGHT + 60,
            }}
            className="relative"
          >
            {/* STICKY 2-ROW TIME AXIS HEADER */}
            <div className="sticky top-0 z-30 h-[60px] bg-slate-50 border-b border-slate-200 flex flex-col">
              {/* Top Row: Months */}
              <div className="flex h-[28px] border-b border-slate-200/80">
                {monthGroups.map((m) => (
                  <div
                    key={m.key}
                    style={{ width: m.count * dayWidth }}
                    className="border-r border-slate-200 px-2 flex items-center text-[11px] font-bold uppercase tracking-wider text-slate-600 truncate"
                  >
                    {m.label}
                  </div>
                ))}
              </div>

              {/* Bottom Row: Days */}
              <div className="flex h-[32px]">
                {daysList.map((day) => {
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const isToday = dateStr === DEMO_TODAY;
                  const weekend = isWeekend(day);
                  const showDayText =
                    dayWidth >= 22 ||
                    day.getDate() === 1 ||
                    day.getDay() === 1;

                  return (
                    <div
                      key={dateStr}
                      style={{ width: dayWidth }}
                      className={`shrink-0 border-r border-slate-200/60 flex flex-col items-center justify-center text-[10px] font-mono ${
                        isToday
                          ? 'bg-rose-500 text-white font-bold'
                          : weekend
                          ? 'bg-slate-100/80 text-slate-400'
                          : 'text-slate-600'
                      }`}
                    >
                      {showDayText && (
                        <>
                          <span>{format(day, 'dd')}</span>
                          {dayWidth >= 32 && (
                            <span className="text-[9px] opacity-75">
                              {format(day, 'EEEEEE', { locale: vi })}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* VERTICAL GRID COLUMNS & TODAY LINE */}
            <div
              className="absolute inset-x-0 top-[60px] bottom-0 pointer-events-none flex"
              style={{ height: rows.length * ROW_HEIGHT }}
            >
              {daysList.map((day) => {
                const dateStr = format(day, 'yyyy-MM-dd');
                const weekend = isWeekend(day);
                return (
                  <div
                    key={`col-${dateStr}`}
                    style={{ width: dayWidth }}
                    className={`shrink-0 border-r border-slate-100 h-full ${
                      weekend ? 'bg-slate-50/55' : ''
                    }`}
                  />
                );
              })}
            </div>

            {/* TODAY VERTICAL INDICATOR */}
            {todayOffsetDays >= 0 && todayOffsetDays < daysList.length && (
              <div
                style={{
                  left: todayLeftPx,
                  height: rows.length * ROW_HEIGHT,
                }}
                className="absolute top-[60px] w-0.5 bg-rose-500 z-20 pointer-events-none"
              >
                <div className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-bold whitespace-nowrap -translate-x-1/2 -translate-y-1 shadow-xs">
                  Hôm nay 07/11
                </div>
              </div>
            )}

            {/* SVG DEPENDENCY ARROWS LAYER */}
            <svg
              width={totalTimelineWidth}
              height={rows.length * ROW_HEIGHT}
              className="absolute left-0 top-[60px] pointer-events-none z-10"
            >
              <defs>
                <marker
                  id="arrow-normal"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0,0 L6,3 L0,6 Z" fill="#94a3b8" />
                </marker>
                <marker
                  id="arrow-active"
                  markerWidth="7"
                  markerHeight="7"
                  refX="6"
                  refY="3.5"
                  orient="auto"
                >
                  <path d="M0,0 L7,3.5 L0,7 Z" fill="#4f46e5" />
                </marker>
              </defs>

              {rows.map((row, targetRowIdx) => {
                if (row.type !== 'task') return null;
                const targetTask = row.task;
                if (targetTask.predecessorIds.length === 0) return null;

                return targetTask.predecessorIds.map((predId) => {
                  const predRowIdx = taskRowIndexMap.get(predId);
                  if (predRowIdx === undefined) return null;
                  const predRow = rows[predRowIdx];
                  if (!predRow || predRow.type !== 'task') return null;

                  const isHighlighted =
                    focusedTaskId === targetTask.id || focusedTaskId === predId;
                  if (!showAllDependencies && !isHighlighted) return null;

                  const predGeom = getTaskBarGeometry(predRow.task);
                  const targetGeom = getTaskBarGeometry(targetTask);

                  const startX = predGeom.left + predGeom.width;
                  const startY = predRowIdx * ROW_HEIGHT + ROW_HEIGHT / 2;
                  const endX = targetGeom.left;
                  const endY = targetRowIdx * ROW_HEIGHT + ROW_HEIGHT / 2;

                  const midX = startX + Math.max(12, (endX - startX) / 2);
                  const pathD =
                    endX >= startX + 8
                      ? `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${endY} L ${endX} ${endY}`
                      : `M ${startX} ${startY} L ${startX + 12} ${startY} L ${
                          startX + 12
                        } ${(startY + endY) / 2} L ${endX - 12} ${
                          (startY + endY) / 2
                        } L ${endX - 12} ${endY} L ${endX} ${endY}`;

                  return (
                    <path
                      key={`dep-${predId}-${targetTask.id}`}
                      d={pathD}
                      fill="none"
                      stroke={isHighlighted ? '#4f46e5' : '#94a3b8'}
                      strokeWidth={isHighlighted ? 2 : 1.3}
                      strokeDasharray={isHighlighted ? undefined : '3 2'}
                      markerEnd={
                        isHighlighted ? 'url(#arrow-active)' : 'url(#arrow-normal)'
                      }
                    />
                  );
                });
              })}
            </svg>

            {/* GANTT ROWS & TASK BARS */}
            <div className="relative z-10">
              {rows.map((row) => {
                if (row.type === 'phase') {
                  return (
                    <div
                      key={`gantt-phase-${row.id}`}
                      style={{ height: ROW_HEIGHT }}
                      className="border-b border-slate-200/70 bg-slate-100/40 flex items-center px-3"
                    >
                      <span className="text-[11px] font-bold text-slate-500">
                        {row.name}
                      </span>
                    </div>
                  );
                }

                const { task } = row;
                const geom = getTaskBarGeometry(task);
                const statusCfg = TASK_STATUS_CONFIG[task.status];
                const assignee = users.find((u) => u.id === task.assigneeId);
                const isSelected = focusedTaskId === task.id;
                const rollup = getParentTaskRollup(task, allProjectTasks);
                const dragFsCheck = geom.isDragging
                  ? evaluatePredecessorConstraints(
                      allProjectTasks,
                      task.predecessorIds,
                      geom.startDate,
                      geom.dueDate,
                      task.isMilestone
                    )
                  : null;

                return (
                  <div
                    key={`gantt-task-${task.id}`}
                    style={{ height: ROW_HEIGHT }}
                    onClick={() => setFocusedTaskId(task.id)}
                    className={`relative border-b border-slate-100/90 transition-colors flex items-center ${
                      isSelected ? 'bg-indigo-50/40' : 'hover:bg-slate-50/50'
                    }`}
                  >
                    {/* Sticky-left compact task identifier when Left Panel is collapsed (Mobile / Full-width canvas) */}
                    {!leftPanelOpen && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          scrollToTask(task);
                        }}
                        className="sticky left-1.5 z-25 px-1.5 py-0.5 rounded bg-white/90 backdrop-blur-xs border border-slate-200/90 shadow-2xs text-[10px] font-semibold text-slate-700 hover:text-indigo-700 hover:border-indigo-300 max-w-[140px] truncate inline-flex items-center gap-1"
                        title={`Nhấn để cuộn tới thanh công việc [${task.code}] ${task.title}`}
                      >
                        <span className="font-mono text-indigo-600">{task.code}</span>
                        <span className="truncate">{task.title}</span>
                      </button>
                    )}

                    {/* Live Floating Schedule Preview Tooltip during Drag/Resize */}
                    {geom.isDragging && (
                      <div
                        style={{ left: geom.left }}
                        className={`absolute -top-7 z-40 px-2.5 py-1 rounded-md text-white text-[11px] font-mono shadow-lg whitespace-nowrap pointer-events-none ${
                          dragFsCheck?.hasPredecessorViolation
                            ? 'bg-amber-600'
                            : 'bg-slate-900'
                        }`}
                      >
                        {dragFsCheck?.hasPredecessorViolation ? (
                          <>
                            ⚠️ Ràng buộc FS (≥{' '}
                            {formatDateVN(dragFsCheck.validStartDate, 'dd/MM')}) → Đề xuất:{' '}
                            {formatDateVN(dragFsCheck.validStartDate, 'dd/MM')}–
                            {formatDateVN(dragFsCheck.validDueDate, 'dd/MM/yyyy')}
                          </>
                        ) : (
                          <>
                            Đề xuất: {formatDateVN(geom.startDate, 'dd/MM')} →{' '}
                            {formatDateVN(geom.dueDate, 'dd/MM/yyyy')} ({geom.spanDays} ngày)
                          </>
                        )}
                      </div>
                    )}

                    {/* MILESTONE DIAMOND OR STANDARD GANTT BAR */}
                    {task.isMilestone ? (
                      <div
                        style={{
                          left: geom.left + dayWidth / 2 - 11,
                          top: (ROW_HEIGHT - 22) / 2,
                        }}
                        onMouseDown={(e) => startBarInteraction(e, task, 'move')}
                        onDoubleClick={() => setSelectedTaskId(task.id)}
                        className="absolute flex items-center gap-2 cursor-grab active:cursor-grabbing group"
                        title={`Cột mốc: ${task.title} (${formatDateVN(
                          geom.startDate
                        )})`}
                      >
                        <div
                          className={`w-5 h-5 rotate-45 rounded-xs border-2 border-white shadow-md flex items-center justify-center transition-transform group-hover:scale-110 ${
                            task.status === 'completed'
                              ? 'bg-emerald-500'
                              : 'bg-amber-500'
                          } ${isSelected ? 'ring-2 ring-indigo-600' : ''}`}
                        />
                        <span className="text-[11px] font-bold text-amber-900 bg-amber-50/90 px-2 py-0.5 rounded border border-amber-200 whitespace-nowrap shadow-2xs">
                          ★ {task.title} ({formatDateVN(geom.startDate, 'dd/MM')})
                        </span>
                      </div>
                    ) : (
                      <div
                        style={{
                          left: geom.left,
                          width: geom.width,
                          top: 7,
                          height: ROW_HEIGHT - 14,
                          backgroundColor: statusCfg.barColor,
                        }}
                        onMouseDown={(e) => startBarInteraction(e, task, 'move')}
                        onDoubleClick={() => setSelectedTaskId(task.id)}
                        className={`absolute rounded-lg shadow-xs flex items-center justify-between px-2 text-white cursor-grab active:cursor-grabbing group overflow-visible transition-shadow ${
                          isSelected
                            ? 'ring-2 ring-offset-1 ring-indigo-600 shadow-md'
                            : 'hover:brightness-105'
                        }`}
                        title={`[${task.code}] ${task.title}\nLịch: ${formatDateVN(
                          geom.startDate
                        )} – ${formatDateVN(geom.dueDate)} (${
                          geom.spanDays
                        } ngày)\nKéo thanh để dời lịch • Kéo mép trái/phải để đổi thời lượng • Nhấp đúp mở chi tiết`}
                      >
                        {/* Progress Fill Overlay */}
                        <div
                          style={{ width: `${rollup.progress}%` }}
                          className="absolute inset-y-0 left-0 bg-black/15 rounded-l-lg pointer-events-none"
                        />

                        {/* Left Resize Handle */}
                        {!mobileSafeMode && (
                          <div
                            onMouseDown={(e) =>
                              startBarInteraction(e, task, 'resize-left')
                            }
                            className="absolute left-0 inset-y-0 w-2.5 cursor-ew-resize hover:bg-white/40 rounded-l-lg z-20"
                            title="Kéo mép trái để thay đổi ngày bắt đầu"
                          />
                        )}

                        {/* Bar Label */}
                        <div className="relative z-10 flex items-center gap-1.5 min-w-0 overflow-hidden">
                          <span className="text-[11px] font-semibold truncate drop-shadow-2xs">
                            {task.code}: {task.title}
                          </span>
                        </div>

                        <span className="relative z-10 text-[10px] font-mono opacity-90 shrink-0 ml-1 hidden sm:inline">
                          {rollup.progress}%
                        </span>

                        {/* Right Resize Handle */}
                        {!mobileSafeMode && (
                          <div
                            onMouseDown={(e) =>
                              startBarInteraction(e, task, 'resize-right')
                            }
                            className="absolute right-0 inset-y-0 w-2.5 cursor-ew-resize hover:bg-white/40 rounded-r-lg z-20"
                            title="Kéo mép phải để thay đổi thời lượng (hạn hoàn thành)"
                          />
                        )}

                        {/* Outside right label when bar is narrow or left panel collapsed */}
                        {(geom.width < 120 || !leftPanelOpen) && (
                          <div className="absolute left-full ml-2 flex items-center gap-1.5 whitespace-nowrap pointer-events-none">
                            <UserAvatar user={assignee} size="xs" />
                            <span className="text-[11px] font-medium text-slate-700 bg-white/90 px-1.5 py-0.5 rounded border border-slate-200">
                              {task.title} ({formatDateVN(geom.startDate, 'dd/MM')}–
                              {formatDateVN(geom.dueDate, 'dd/MM')})
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* CONTEXTUAL DIRECT MANIPULATION & DEPENDENCY BAR FOR SELECTED TASK */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        {focusedTask ? (
          <>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-mono text-[11px] font-bold">
                {focusedTask.code}
              </span>
              <span className="font-bold text-slate-900 truncate max-w-xs">
                {focusedTask.title}
              </span>
              <span className="text-slate-500 font-mono text-[11px] inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                {formatDateVN(focusedTask.startDate)} →{' '}
                {formatDateVN(focusedTask.dueDate)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Quick Schedule Shift & Resize Controls */}
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => shiftFocusedTaskDays(-2, -2)}
                  className="px-2 py-1 hover:bg-slate-100 text-slate-700 font-medium inline-flex items-center gap-1 border-r border-slate-200"
                  title="Lùi lịch 2 ngày"
                >
                  <ArrowLeft className="w-3 h-3" /> Lùi 2 ngày
                </button>
                <button
                  type="button"
                  onClick={() => shiftFocusedTaskDays(3, 3)}
                  className="px-2 py-1 hover:bg-slate-100 text-slate-700 font-medium inline-flex items-center gap-1 border-r border-slate-200"
                  title="Dời lịch sang sau 3 ngày"
                >
                  Dời +3 ngày <ArrowRight className="w-3 h-3" />
                </button>
                {!focusedTask.isMilestone && (
                  <button
                    type="button"
                    onClick={() => shiftFocusedTaskDays(0, 2)}
                    className="px-2 py-1 hover:bg-slate-100 text-indigo-700 font-semibold"
                    title="Tăng thời lượng thêm 2 ngày (Resize)"
                  >
                    +2 ngày thời lượng
                  </button>
                )}
              </div>

              {/* Quick Dependency Control: "Làm sau công việc..." */}
              <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1">
                <GitBranch className="w-3.5 h-3.5 text-indigo-600" />
                <select
                  aria-label="Làm sau công việc"
                  value={quickDepPredecessorId}
                  onChange={(e) => {
                    const predId = e.target.value;
                    if (!predId) return;
                    void addTaskDependencyApi(focusedTask.id, predId).catch((err) =>
                      addToast({
                        title: 'Thêm phụ thuộc thất bại',
                        description: err instanceof Error ? err.message : 'Không thể lưu phụ thuộc.',
                        type: 'error',
                      })
                    );
                    setQuickDepPredecessorId('');
                  }}
                  className="text-xs text-slate-700 bg-transparent focus:outline-none max-w-[180px]"
                >
                  <option value="">+ Làm sau công việc...</option>
                  {allProjectTasks
                    .filter(
                      (pt) =>
                        pt.id !== focusedTask.id &&
                        !focusedTask.predecessorIds.includes(pt.id)
                    )
                    .map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        [{pt.code}] {pt.title}
                      </option>
                    ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTaskId(focusedTask.id)}
                className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
              >
                Mở chi tiết
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between w-full gap-2 text-slate-500">
            <span>
              💡 <strong>Mẹo thao tác Smart Timeline:</strong> Kéo thanh ngang để dời lịch • Kéo 2 đầu thanh để tăng/giảm thời lượng • Nhấp chọn công việc để điều chỉnh nhanh hoặc tạo phụ thuộc <em>“Làm sau công việc…”</em>
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              Ctrl + Lăn chuột: Thu phóng • Shift + Lăn chuột: Cuộn ngang
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
