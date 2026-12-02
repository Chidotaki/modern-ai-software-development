import { beforeEach, describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { useAppStore } from '../useAppStore';
import { buildXlsxWorkbookBuffer } from '../../utils/excelExport';
import {
  calculateProjectMetrics,
  calculateTeamWeeklyWorkload,
  computeActionReassignPreview,
  computeActionReschedulePreview,
  DEMO_TODAY,
  detectActionCenterIssues,
  detectMemberPersonalIssues,
  getConciseIssueImpact,
  isTaskDueSoon,
  isTaskOverdue,
} from '../../utils/calculations';

describe('NexoFlow P0 & P1 Regression Suite', () => {
  beforeEach(() => {
    useAppStore.getState().resetDemoData();
    useAppStore.getState().setRolePerspective('manager');
  });

  it('P0-01: Cancelling dependency/schedule preview does NOT leave the new dependency behind', () => {
    const store = useAppStore.getState();

    // MKT-211 (t-mkt-11: 2026-11-23 -> 2026-11-27) as predecessor of MKT-205 (t-mkt-5: 2026-11-02 -> 2026-11-08)
    const beforeMkt205 = store.tasks.find((t) => t.id === 't-mkt-5')!;
    const beforeMkt210 = store.tasks.find((t) => t.id === 't-mkt-10')!;
    expect(beforeMkt205.predecessorIds).toEqual(['t-mkt-ms1']);

    const res = store.addTaskDependency('t-mkt-5', 't-mkt-11');
    expect(res.ok).toBe(true);

    const afterAddState = useAppStore.getState();
    // Preview modal must be active with 3 changes (trigger t-mkt-11, dependent t-mkt-5, downstream t-mkt-10)
    expect(afterAddState.scheduleConflictPreview).not.toBeNull();
    expect(afterAddState.scheduleConflictPreview?.changes.length).toBe(3);
    expect(afterAddState.scheduleConflictPreview?.pendingDependency).toEqual({
      taskId: 't-mkt-5',
      predecessorId: 't-mkt-11',
    });

    // Crucial check: Before confirmation, t-mkt-5 must NOT have t-mkt-11 persisted in store
    const midMkt205 = afterAddState.tasks.find((t) => t.id === 't-mkt-5')!;
    expect(midMkt205.predecessorIds).not.toContain('t-mkt-11');
    expect(afterAddState.undoStack.length).toBe(0);

    // User clicks Cancel on the schedule conflict preview
    afterAddState.cancelScheduleConflictPreview();

    const afterCancelState = useAppStore.getState();
    expect(afterCancelState.scheduleConflictPreview).toBeNull();
    const cancelledMkt205 = afterCancelState.tasks.find((t) => t.id === 't-mkt-5')!;
    const cancelledMkt210 = afterCancelState.tasks.find((t) => t.id === 't-mkt-10')!;

    // Dependency must NOT be left behind, and dates must remain untouched
    expect(cancelledMkt205.predecessorIds).toEqual(['t-mkt-ms1']);
    expect(cancelledMkt205.predecessorIds).not.toContain('t-mkt-11');
    expect(cancelledMkt205.startDate).toBe(beforeMkt205.startDate);
    expect(cancelledMkt205.dueDate).toBe(beforeMkt205.dueDate);
    expect(cancelledMkt210.startDate).toBe(beforeMkt210.startDate);
    expect(afterCancelState.undoStack.length).toBe(0);
  });

  it('P0-01b: Confirming dependency/schedule preview atomically commits both dependency and dates, and Undo reverts both', () => {
    const store = useAppStore.getState();
    const origMkt205 = store.tasks.find((t) => t.id === 't-mkt-5')!;

    store.addTaskDependency('t-mkt-5', 't-mkt-11');
    useAppStore.getState().commitScheduleConflictPreview();

    const committedState = useAppStore.getState();
    const updatedMkt205 = committedState.tasks.find((t) => t.id === 't-mkt-5')!;
    expect(updatedMkt205.predecessorIds).toContain('t-mkt-11');
    expect(updatedMkt205.startDate).toBe('2026-11-28');
    expect(committedState.undoStack.length).toBe(1);

    // Undo should revert both the schedule change and the dependency addition
    committedState.undoScheduleChange();
    const undoneState = useAppStore.getState();
    const revertedMkt205 = undoneState.tasks.find((t) => t.id === 't-mkt-5')!;
    expect(revertedMkt205.predecessorIds).not.toContain('t-mkt-11');
    expect(revertedMkt205.startDate).toBe(origMkt205.startDate);
    expect(revertedMkt205.dueDate).toBe(origMkt205.dueDate);
  });

  it('P0-02: Cross-project Finish-to-Start dependencies are strictly rejected', () => {
    const store = useAppStore.getState();

    // Attempt to link a task in proj-web (t-web-5) to a predecessor in proj-mkt (t-mkt-1)
    const res = store.addTaskDependency('t-web-5', 't-mkt-1');
    expect(res.ok).toBe(false);

    const webTask = useAppStore.getState().tasks.find((t) => t.id === 't-web-5')!;
    expect(webTask.predecessorIds).not.toContain('t-mkt-1');

    // Also verify quickAddTask strips any cross-project predecessorIds
    const created = useAppStore.getState().quickAddTask({
      projectId: 'proj-web',
      title: 'Kiểm tra bảo mật liên dự án',
      assigneeId: 'u-minh',
      dueDate: '2026-11-15',
      predecessorIds: ['t-mkt-1', 't-web-1'],
    });
    expect(created.predecessorIds).toEqual(['t-web-1']);
  });

  it('P0-03: Deleting a parent task recursively deletes all multi-level descendants and cleans dependency references', () => {
    const store = useAppStore.getState();

    // t-web-2 is a parent task with existing subtask t-web-2a
    // Create a grandchild beneath t-web-2a and a great-grandchild beneath the grandchild
    const grandchild = store.quickAddTask({
      projectId: 'proj-web',
      parentId: 't-web-2a',
      title: 'Cháu nội công việc (Grandchild)',
      assigneeId: 'u-vy',
      dueDate: '2026-10-25',
    });

    const greatGrandchild = useAppStore.getState().quickAddTask({
      projectId: 'proj-web',
      parentId: grandchild.id,
      title: 'Chắt nội công việc (Great-Grandchild)',
      assigneeId: 'u-vy',
      dueDate: '2026-10-25',
    });

    // Make t-web-8 depend on the grandchild
    useAppStore.getState().addTaskDependency('t-web-8', grandchild.id);
    expect(
      useAppStore
        .getState()
        .tasks.find((t) => t.id === 't-web-8')!
        .predecessorIds
    ).toContain(grandchild.id);

    // Now delete grandparent t-web-2
    useAppStore.getState().deleteTask('t-web-2');

    const remainingTasks = useAppStore.getState().tasks;
    const remainingIds = new Set(remainingTasks.map((t) => t.id));

    expect(remainingIds.has('t-web-2')).toBe(false);
    expect(remainingIds.has('t-web-2a')).toBe(false);
    expect(remainingIds.has('t-web-2b')).toBe(false);
    expect(remainingIds.has(grandchild.id)).toBe(false);
    expect(remainingIds.has(greatGrandchild.id)).toBe(false);

    // Verify zero orphaned tasks exist anywhere in store
    const orphans = remainingTasks.filter(
      (t) => t.parentId && !remainingIds.has(t.parentId)
    );
    expect(orphans).toEqual([]);

    // Verify dependency reference to deleted grandchild was cleaned
    const web8After = remainingTasks.find((t) => t.id === 't-web-8')!;
    expect(web8After.predecessorIds).not.toContain(grandchild.id);
  });

  it('P1-02: Excel export builds a genuine OpenXML .xlsx binary workbook', () => {
    const buffer = buildXlsxWorkbookBuffer({
      sheetName: 'BaoCaoDuAn',
      reportTitle: 'Báo cáo Trạng thái Dự án NexoFlow',
      generatedAt: '07/11/2026 16:45:00',
      referenceDate: '07/11/2026',
      headers: ['Mã việc', 'Tên công việc', 'Giờ ước tính'],
      rows: [
        ['MKT-204', 'Sản xuất bộ nội dung quảng cáo đa kênh & kịch bản KOL', 16],
        ['MKT-205', 'Tối ưu hóa nội dung Landing Page & Chuỗi Email Automation', 18],
      ],
    });

    // Genuine .xlsx files are ZIP archives starting with PK\x03\x04 (0x50, 0x4b, 0x03, 0x04)
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);
    expect(buffer[2]).toBe(0x03);
    expect(buffer[3]).toBe(0x04);

    // Round-trip parse with SheetJS to verify workbook structure & data
    const wb = XLSX.read(buffer, { type: 'array' });
    expect(wb.SheetNames).toContain('BaoCaoDuAn');
    const sheet = wb.Sheets['BaoCaoDuAn'];
    const jsonRows = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
      header: 1,
    });
    expect(jsonRows[0][0]).toBe('Báo cáo Trạng thái Dự án NexoFlow');
    expect(jsonRows[3]).toEqual(['Mã việc', 'Tên công việc', 'Giờ ước tính']);
    expect(jsonRows[4]).toEqual([
      'MKT-204',
      'Sản xuất bộ nội dung quảng cáo đa kênh & kịch bản KOL',
      16,
    ]);
  });

  it('V2-HIGH-A: Quick Add with predecessor enforces Finish-to-Start (startDate > max predecessor dueDate)', () => {
    const store = useAppStore.getState();
    const predMs2 = store.tasks.find((t) => t.id === 't-web-ms2')!;
    expect(predMs2.dueDate).toBe('2026-12-04');

    // Attempt to Quick Add a task in proj-web with dates (2026-10-01..2026-10-03) before predecessor t-web-ms2 (2026-12-04)
    const created = store.quickAddTask({
      projectId: 'proj-web',
      title: 'Kiểm thử nghiệm thu sau Go-Live',
      assigneeId: 'u-minh',
      startDate: '2026-10-01',
      dueDate: '2026-10-03',
      predecessorIds: ['t-web-ms2'],
    });

    // Must NOT save invalid 2026-10-01; must start on 2026-12-05 (1 day after 2026-12-04) and preserve 2-day span -> 2026-12-07
    expect(created.predecessorIds).toEqual(['t-web-ms2']);
    expect(created.startDate).toBe('2026-12-05');
    expect(created.dueDate).toBe('2026-12-07');
    expect(created.startDate > predMs2.dueDate).toBe(true);

    // Warning toast must be emitted informing the user of the FS schedule adjustment
    const latestToast = useAppStore.getState().toasts.slice(-1)[0];
    expect(latestToast?.type).toBe('warning');
  });

  it('V2-HIGH-B: Moving a task with a predecessor earlier than predecessor dueDate triggers FS conflict preview instead of saving invalid dates', () => {
    const store = useAppStore.getState();
    const origMkt5 = store.tasks.find((t) => t.id === 't-mkt-5')!;
    const predMs1 = store.tasks.find((t) => t.id === 't-mkt-ms1')!;
    expect(origMkt5.predecessorIds).toContain('t-mkt-ms1');
    expect(predMs1.dueDate).toBe('2026-10-30');

    // Attempt to move t-mkt-5 to 2026-10-01..2026-10-05 (violates FS with t-mkt-ms1 due 2026-10-30)
    const result = store.proposeTaskScheduleChange(
      't-mkt-5',
      '2026-10-01',
      '2026-10-05'
    );

    expect(result.hasPredecessorViolation).toBe(true);
    expect(result.preview.hasPredecessorViolation).toBe(true);
    expect(result.preview.minRequiredStartDate).toBe('2026-10-31');

    const afterPropose = useAppStore.getState();
    // 1. State tasks must NOT have the invalid 2026-10-01 date committed
    const midMkt5 = afterPropose.tasks.find((t) => t.id === 't-mkt-5')!;
    expect(midMkt5.startDate).toBe(origMkt5.startDate);
    expect(midMkt5.dueDate).toBe(origMkt5.dueDate);
    // 2. Predecessor t-mkt-ms1 must NOT be silently shifted backward
    const midMs1 = afterPropose.tasks.find((t) => t.id === 't-mkt-ms1')!;
    expect(midMs1.dueDate).toBe('2026-10-30');
    // 3. Preview modal must be active with clamped valid proposal (2026-10-31..2026-11-04)
    expect(afterPropose.scheduleConflictPreview).not.toBeNull();
    expect(afterPropose.scheduleConflictPreview?.changes[0].newStartDate).toBe(
      '2026-10-31'
    );
    expect(afterPropose.scheduleConflictPreview?.changes[0].newDueDate).toBe(
      '2026-11-04'
    );

    // 4. Cancelling preview leaves t-mkt-5 at its original dates
    afterPropose.cancelScheduleConflictPreview();
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-mkt-5')!.startDate
    ).toBe('2026-11-02');

    // 5. Proposing again and Confirming commits the valid FS-clamped schedule (2026-10-31..2026-11-04)
    useAppStore
      .getState()
      .proposeTaskScheduleChange('t-mkt-5', '2026-10-01', '2026-10-05');
    useAppStore.getState().commitScheduleConflictPreview();
    const committedMkt5 = useAppStore
      .getState()
      .tasks.find((t) => t.id === 't-mkt-5')!;
    expect(committedMkt5.startDate).toBe('2026-10-31');
    expect(committedMkt5.dueDate).toBe('2026-11-04');
    expect(committedMkt5.startDate > predMs1.dueDate).toBe(true);

    // 6. Undo restores original schedule
    useAppStore.getState().undoScheduleChange();
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-mkt-5')!.startDate
    ).toBe('2026-11-02');
  });

  it('V2-HIGH-C: Multi-predecessor constraints and direct updateTask/commitDirectScheduleChange paths all enforce FS rules', () => {
    const store = useAppStore.getState();

    // t-mkt-7 depends on ['t-mkt-3', 't-mkt-4', 't-mkt-6'].
    // Move t-mkt-4 to finish on 2026-11-12 and commit downstream shift
    store.proposeTaskScheduleChange('t-mkt-4', '2026-11-02', '2026-11-12');
    useAppStore.getState().commitScheduleConflictPreview();

    const mkt7AfterShift = useAppStore
      .getState()
      .tasks.find((t) => t.id === 't-mkt-7')!;
    expect(mkt7AfterShift.startDate).toBe('2026-11-13');

    // Now try to move t-mkt-7 to 2026-11-10 (which is after t-mkt-3 and t-mkt-6 due 2026-11-08, but before t-mkt-4 due 2026-11-12)
    const multiPredCheck = useAppStore
      .getState()
      .proposeTaskScheduleChange('t-mkt-7', '2026-11-10', '2026-11-18');
    expect(multiPredCheck.hasPredecessorViolation).toBe(true);
    expect(multiPredCheck.preview.controllingPredecessorCode).toBe('MKT-204');
    expect(multiPredCheck.preview.minRequiredStartDate).toBe('2026-11-13');
    useAppStore.getState().cancelScheduleConflictPreview();

    // Also verify updateTask cannot bypass FS validation
    useAppStore
      .getState()
      .updateTask('t-mkt-5', { startDate: '2026-10-05', dueDate: '2026-10-09' });
    const mkt5AfterUpdate = useAppStore
      .getState()
      .tasks.find((t) => t.id === 't-mkt-5')!;
    expect(mkt5AfterUpdate.startDate).not.toBe('2026-10-05');
    expect(mkt5AfterUpdate.startDate > '2026-10-30').toBe(true);
    expect(useAppStore.getState().scheduleConflictPreview?.hasPredecessorViolation).toBe(
      true
    );
  });

  it('V2-MEDIUM-CODE: Task code generation is strictly monotonic and never duplicates codes after deleting tasks', () => {
    const store = useAppStore.getState();

    // Create 1st task in proj-web -> WEB-219
    const t1 = store.quickAddTask({
      projectId: 'proj-web',
      title: 'Task thử mã 1',
      assigneeId: 'u-minh',
      dueDate: '2026-11-15',
    });
    expect(t1.code).toBe('WEB-219');

    // Create 2nd task in proj-web -> WEB-220
    const t2 = useAppStore.getState().quickAddTask({
      projectId: 'proj-web',
      title: 'Task thử mã 2',
      assigneeId: 'u-minh',
      dueDate: '2026-11-16',
    });
    expect(t2.code).toBe('WEB-220');

    // Delete 1st task (WEB-219)
    useAppStore.getState().deleteTask(t1.id);

    // Create 3rd task -> must be WEB-221 (must NOT duplicate WEB-220!)
    const t3 = useAppStore.getState().quickAddTask({
      projectId: 'proj-web',
      title: 'Task thử mã 3 sau khi xóa t1',
      assigneeId: 'u-minh',
      dueDate: '2026-11-17',
    });
    expect(t3.code).toBe('WEB-221');
    expect(t3.code).not.toBe(t2.code);

    // Delete the newest task (WEB-221) and create 4th task -> must be WEB-222 (never reuses deleted WEB-221)
    useAppStore.getState().deleteTask(t3.id);
    const t4 = useAppStore.getState().quickAddTask({
      projectId: 'proj-web',
      title: 'Task thử mã 4 sau khi xóa t3',
      assigneeId: 'u-minh',
      dueDate: '2026-11-18',
    });
    expect(t4.code).toBe('WEB-222');

    // Verify all task codes in proj-web are 100% unique
    const webCodes = useAppStore
      .getState()
      .tasks.filter((t) => t.projectId === 'proj-web')
      .map((t) => t.code);
    expect(new Set(webCodes).size).toBe(webCodes.length);
  });

  it('AC-01: Action Center deterministically detects all 5 issue categories without duplicating tasks between overdue and blocked', () => {
    const { projects, tasks, users } = useAppStore.getState();
    const issues = detectActionCenterIssues(projects, tasks, users, DEMO_TODAY, 'all');

    const categories = new Set(issues.map((i) => i.category));
    expect(categories.has('overdue')).toBe(true);
    expect(categories.has('blocked')).toBe(true);
    expect(categories.has('dependency_conflict')).toBe(true);
    expect(categories.has('workload_overload')).toBe(true);
    expect(categories.has('milestone_at_risk')).toBe(true);

    // Ensure no task appears in both 'overdue' and 'blocked'
    const overdueTaskIds = new Set(
      issues.filter((i) => i.category === 'overdue').map((i) => i.taskId)
    );
    const blockedTaskIds = new Set(
      issues.filter((i) => i.category === 'blocked').map((i) => i.taskId)
    );
    for (const id of overdueTaskIds) {
      expect(blockedTaskIds.has(id)).toBe(false);
    }

    // Primary Demo Scenario task WEB-103 (t-web-3) is detected as critical overdue with 4 dependents and milestone WEB-M2
    const web103Issue = issues.find((i) => i.id === 'issue-overdue-t-web-3');
    expect(web103Issue).toBeDefined();
    expect(web103Issue?.severity).toBe('critical');
    expect(web103Issue?.AffectedDependentsCount).toBe(4);
    expect(web103Issue?.milestoneCode).toBe('WEB-M2');
  });

  it('AC-02: Smart Impact Preview Option A (Reschedule) previews without mutation, commits atomically across modules, and Undoes cleanly', () => {
    const stateBefore = useAppStore.getState();
    const web103Before = stateBefore.tasks.find((t) => t.id === 't-web-3')!;
    const webMs2Before = stateBefore.tasks.find((t) => t.id === 't-web-ms2')!;
    const webProjBefore = stateBefore.projects.find((p) => p.id === 'proj-web')!;
    expect(web103Before.dueDate).toBe('2026-11-05');
    expect(webMs2Before.dueDate).toBe('2026-12-04');
    expect(webProjBefore.endDate).toBe('2026-12-04');

    // 1. Preview rescheduling WEB-103 from DEMO_TODAY (2026-11-07 .. 2026-11-15)
    const preview = computeActionReschedulePreview(
      stateBefore.projects,
      stateBefore.tasks,
      't-web-3',
      '2026-11-07',
      '2026-11-15'
    );
    expect(preview).not.toBeNull();
    expect(preview?.dependentChanges.length).toBe(4); // WEB-106, WEB-107, WEB-108, WEB-M2
    expect(preview?.milestoneImpacts[0].milestoneCode).toBe('WEB-M2');
    expect(preview?.milestoneImpacts[0].oldDueDate).toBe('2026-12-04');
    expect(preview?.milestoneImpacts[0].newDueDate).toBe('2026-12-06');
    expect(preview?.milestoneImpacts[0].deltaDays).toBe(2);

    // 2. Verify preview did NOT mutate store state
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-web-3')!.dueDate
    ).toBe('2026-11-05');
    expect(useAppStore.getState().undoStack.length).toBe(0);

    // 3. Apply resolution via store action
    useAppStore
      .getState()
      .applyActionRescheduleResolution('t-web-3', '2026-11-07', '2026-11-15');

    const stateAfterApply = useAppStore.getState();
    const web103After = stateAfterApply.tasks.find((t) => t.id === 't-web-3')!;
    const web106After = stateAfterApply.tasks.find((t) => t.id === 't-web-6')!;
    const webMs2After = stateAfterApply.tasks.find((t) => t.id === 't-web-ms2')!;
    const webProjAfter = stateAfterApply.projects.find((p) => p.id === 'proj-web')!;

    expect(web103After.startDate).toBe('2026-11-07');
    expect(web103After.dueDate).toBe('2026-11-15');
    expect(web106After.startDate).toBe('2026-11-16');
    expect(webMs2After.dueDate).toBe('2026-12-06');
    expect(webProjAfter.endDate).toBe('2026-12-06');

    // Cross-module check: proj-web overdue tasks drops from 1 to 0, and issue-overdue-t-web-3 disappears
    const metricsAfter = calculateProjectMetrics(webProjAfter, stateAfterApply.tasks);
    expect(metricsAfter.overdueTasks).toBe(0);
    const issuesAfter = detectActionCenterIssues(
      stateAfterApply.projects,
      stateAfterApply.tasks,
      stateAfterApply.users,
      DEMO_TODAY,
      'proj-web'
    );
    expect(issuesAfter.find((i) => i.id === 'issue-overdue-t-web-3')).toBeUndefined();

    // 4. Undo restores all tasks, milestone date, project endDate, and Action Center issue
    stateAfterApply.undoScheduleChange();
    const stateAfterUndo = useAppStore.getState();
    expect(
      stateAfterUndo.tasks.find((t) => t.id === 't-web-3')!.dueDate
    ).toBe('2026-11-05');
    expect(
      stateAfterUndo.tasks.find((t) => t.id === 't-web-ms2')!.dueDate
    ).toBe('2026-12-04');
    expect(
      stateAfterUndo.projects.find((p) => p.id === 'proj-web')!.endDate
    ).toBe('2026-12-04');

    const issuesRestored = detectActionCenterIssues(
      stateAfterUndo.projects,
      stateAfterUndo.tasks,
      stateAfterUndo.users,
      DEMO_TODAY,
      'proj-web'
    );
    expect(issuesRestored.find((i) => i.id === 'issue-overdue-t-web-3')).toBeDefined();
  });

  it('AC-03: Smart Impact Preview Option B (Reassign) previews weekly capacity without mutation, detects capacity warnings, commits atomically, and Undoes cleanly', () => {
    const stateBefore = useAppStore.getState();

    // 1a. Preview reassigning MKT-204 (t-mkt-4, 16h) from overloaded Nguyễn Phương Lan (u-lan, 46h/40h) to Lê Thanh Bình (u-binh, 20h/32h) -> detects capacity warning (36h/32h)!
    const previewBinh = computeActionReassignPreview(
      stateBefore.users,
      stateBefore.projects,
      stateBefore.tasks,
      't-mkt-4',
      'u-binh',
      DEMO_TODAY
    );
    expect(previewBinh).not.toBeNull();
    expect(previewBinh?.currentAssignee?.currentPlannedHours).toBe(46);
    expect(previewBinh?.currentAssignee?.projectedPlannedHours).toBe(30);
    expect(previewBinh?.proposedAssignee.currentPlannedHours).toBe(20);
    expect(previewBinh?.proposedAssignee.projectedPlannedHours).toBe(36);
    expect(previewBinh?.proposedAssignee.capacityHours).toBe(32);
    expect(previewBinh?.proposedAssignee.willBeOverloaded).toBe(true);
    expect(previewBinh?.capacityWarning).toContain('36h/32h');

    // 1b. Preview reassigning MKT-204 (16h) to Đặng Khánh Vy (u-vy, 20h/40h) -> within capacity (36h/40h, 90%)!
    const previewVy = computeActionReassignPreview(
      stateBefore.users,
      stateBefore.projects,
      stateBefore.tasks,
      't-mkt-4',
      'u-vy',
      DEMO_TODAY
    );
    expect(previewVy?.proposedAssignee.currentPlannedHours).toBe(20);
    expect(previewVy?.proposedAssignee.projectedPlannedHours).toBe(36);
    expect(previewVy?.proposedAssignee.capacityHours).toBe(40);
    expect(previewVy?.proposedAssignee.willBeOverloaded).toBe(false);
    expect(previewVy?.capacityWarning).toBeNull();

    // Preview must NOT mutate store
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-mkt-4')!.assigneeId
    ).toBe('u-lan');

    // Commit reassignment to u-vy via store action
    useAppStore.getState().applyActionReassignResolution('t-mkt-4', 'u-vy');

    const stateAfter = useAppStore.getState();
    expect(
      stateAfter.tasks.find((t) => t.id === 't-mkt-4')!.assigneeId
    ).toBe('u-vy');

    const wlAfter = calculateTeamWeeklyWorkload(
      stateAfter.users,
      stateAfter.projects,
      stateAfter.tasks,
      DEMO_TODAY
    );
    const lanAfter = wlAfter.memberWorkloads.find((m) => m.user.id === 'u-lan')!;
    const vyAfter = wlAfter.memberWorkloads.find((m) => m.user.id === 'u-vy')!;
    expect(lanAfter.plannedHours).toBe(30);
    expect(lanAfter.isOverloaded).toBe(false);
    expect(vyAfter.plannedHours).toBe(36);
    expect(vyAfter.isOverloaded).toBe(false);

    // Action Center workload issue for u-lan is now resolved
    const issuesAfter = detectActionCenterIssues(
      stateAfter.projects,
      stateAfter.tasks,
      stateAfter.users,
      DEMO_TODAY,
      'all'
    );
    expect(issuesAfter.find((i) => i.id === 'issue-workload-u-lan')).toBeUndefined();

    // Undo restores u-lan as assignee and brings Lan back to 46h
    stateAfter.undoScheduleChange();
    const stateUndone = useAppStore.getState();
    expect(
      stateUndone.tasks.find((t) => t.id === 't-mkt-4')!.assigneeId
    ).toBe('u-lan');
    const wlUndone = calculateTeamWeeklyWorkload(
      stateUndone.users,
      stateUndone.projects,
      stateUndone.tasks,
      DEMO_TODAY
    );
    expect(
      wlUndone.memberWorkloads.find((m) => m.user.id === 'u-lan')!.plannedHours
    ).toBe(46);
  });

  it('V3-P1-MEM: Reassigning a task to a non-project member adds them to project.memberIds on Apply, restores exact project.memberIds on Undo, and re-adds on Redo', () => {
    const stateBefore = useAppStore.getState();
    const projMktBefore = stateBefore.projects.find(
      (p) => p.id === 'proj-mkt'
    )!;
    // u-minh (Trần Nhật Minh) is NOT a member of proj-mkt initially
    expect(projMktBefore.memberIds).toEqual([
      'u-lan',
      'u-binh',
      'u-vy',
      'u-huong',
    ]);
    expect(projMktBefore.memberIds).not.toContain('u-minh');

    // 1. Preview reassigning t-mkt-4 to u-minh must flag isEligibleProjectMember = false and NOT mutate project.memberIds
    const previewMinh = computeActionReassignPreview(
      stateBefore.users,
      stateBefore.projects,
      stateBefore.tasks,
      't-mkt-4',
      'u-minh',
      DEMO_TODAY
    );
    expect(previewMinh).not.toBeNull();
    expect(previewMinh?.isEligibleProjectMember).toBe(false);
    expect(
      useAppStore
        .getState()
        .projects.find((p) => p.id === 'proj-mkt')!.memberIds
    ).not.toContain('u-minh');

    // 2. Apply reassignment to u-minh -> adds u-minh to proj-mkt.memberIds and updates assigneeId
    useAppStore.getState().applyActionReassignResolution('t-mkt-4', 'u-minh');
    const stateAfterApply = useAppStore.getState();
    const projMktAfterApply = stateAfterApply.projects.find(
      (p) => p.id === 'proj-mkt'
    )!;
    expect(
      stateAfterApply.tasks.find((t) => t.id === 't-mkt-4')!.assigneeId
    ).toBe('u-minh');
    expect(projMktAfterApply.memberIds).toContain('u-minh');
    expect(projMktAfterApply.memberIds).toEqual([
      'u-lan',
      'u-binh',
      'u-vy',
      'u-huong',
      'u-minh',
    ]);

    // 3. Undo -> restores assigneeId to u-lan AND removes u-minh from proj-mkt.memberIds
    stateAfterApply.undoScheduleChange();
    const stateAfterUndo = useAppStore.getState();
    const projMktAfterUndo = stateAfterUndo.projects.find(
      (p) => p.id === 'proj-mkt'
    )!;
    expect(
      stateAfterUndo.tasks.find((t) => t.id === 't-mkt-4')!.assigneeId
    ).toBe('u-lan');
    expect(projMktAfterUndo.memberIds).not.toContain('u-minh');
    expect(projMktAfterUndo.memberIds).toEqual([
      'u-lan',
      'u-binh',
      'u-vy',
      'u-huong',
    ]);

    // 4. Redo -> re-applies u-minh as assigneeId AND re-adds u-minh to proj-mkt.memberIds
    stateAfterUndo.redoScheduleChange();
    const stateAfterRedo = useAppStore.getState();
    const projMktAfterRedo = stateAfterRedo.projects.find(
      (p) => p.id === 'proj-mkt'
    )!;
    expect(
      stateAfterRedo.tasks.find((t) => t.id === 't-mkt-4')!.assigneeId
    ).toBe('u-minh');
    expect(projMktAfterRedo.memberIds).toContain('u-minh');
    expect(projMktAfterRedo.memberIds).toEqual([
      'u-lan',
      'u-binh',
      'u-vy',
      'u-huong',
      'u-minh',
    ]);
  });

  it('V3-P2-UPDATED-AT: Undo restores exact pre-operation updatedAt timestamps across affected tasks and Redo sets updatedAt back to DEMO_TODAY', () => {
    const stateBefore = useAppStore.getState();
    const taskWeb3Before = stateBefore.tasks.find((t) => t.id === 't-web-3')!;
    const taskWeb6Before = stateBefore.tasks.find((t) => t.id === 't-web-6')!;
    const taskMkt4Before = stateBefore.tasks.find((t) => t.id === 't-mkt-4')!;

    const origWeb3UpdatedAt = taskWeb3Before.updatedAt;
    const origWeb6UpdatedAt = taskWeb6Before.updatedAt;
    const origMkt4UpdatedAt = taskMkt4Before.updatedAt;

    expect(origWeb3UpdatedAt).not.toBe('2026-11-07');
    expect(origWeb6UpdatedAt).not.toBe('2026-11-07');
    expect(origMkt4UpdatedAt).not.toBe('2026-11-07');

    // 1. Apply Reschedule on t-web-3 -> updates updatedAt to 2026-11-07 for t-web-3 and dependent t-web-6
    useAppStore
      .getState()
      .applyActionRescheduleResolution('t-web-3', '2026-11-07', '2026-11-15', {
        unblockTargetTask: true,
        updateProjectEndDate: true,
      });
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-web-3')!.updatedAt
    ).toBe('2026-11-07');
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-web-6')!.updatedAt
    ).toBe('2026-11-07');

    // Undo Reschedule -> restores original updatedAt
    useAppStore.getState().undoScheduleChange();
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-web-3')!.updatedAt
    ).toBe(origWeb3UpdatedAt);
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-web-6')!.updatedAt
    ).toBe(origWeb6UpdatedAt);

    // Redo Reschedule -> sets updatedAt back to '2026-11-07'
    useAppStore.getState().redoScheduleChange();
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-web-3')!.updatedAt
    ).toBe('2026-11-07');
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-web-6')!.updatedAt
    ).toBe('2026-11-07');
    useAppStore.getState().undoScheduleChange();

    // 2. Apply Reassign on t-mkt-4 -> updates updatedAt to 2026-11-07
    useAppStore.getState().applyActionReassignResolution('t-mkt-4', 'u-vy');
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-mkt-4')!.updatedAt
    ).toBe('2026-11-07');

    // Undo Reassign -> restores original updatedAt
    useAppStore.getState().undoScheduleChange();
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-mkt-4')!.updatedAt
    ).toBe(origMkt4UpdatedAt);
  });

  it('V3-P3-ACTION-HINT: Every detected Action Center issue provides approachable Vietnamese title, impactSummary, and actionHint', () => {
    const state = useAppStore.getState();
    const issues = detectActionCenterIssues(
      state.projects,
      state.tasks,
      state.users,
      DEMO_TODAY,
      'all'
    );
    expect(issues.length).toBeGreaterThanOrEqual(5);
    for (const iss of issues) {
      expect(iss.title.length).toBeGreaterThan(5);
      expect(iss.impactSummary.length).toBeGreaterThan(10);
      expect(iss.actionHint.length).toBeGreaterThan(10);
      expect(getConciseIssueImpact(iss).length).toBeGreaterThan(10);
    }
  });

  it('V4-ROLE-AC: Team Member perspective only receives personal task alerts and supports reporting blocked/updating status without exposing other members tasks', () => {
    const state = useAppStore.getState();

    // Switch role perspective to member -> sets currentUserId to u-lan
    state.setRolePerspective('member');
    const memberState = useAppStore.getState();
    expect(memberState.rolePerspective).toBe('member');
    expect(memberState.currentUserId).toBe('u-lan');

    const lanIssues = detectMemberPersonalIssues(
      memberState.projects,
      memberState.tasks,
      memberState.users,
      'u-lan',
      DEMO_TODAY,
      'all'
    );
    expect(lanIssues.length).toBeGreaterThanOrEqual(2);
    // Every single issue in Lan's personal view MUST belong to u-lan
    for (const iss of lanIssues) {
      expect(iss.assigneeId).toBe('u-lan');
    }

    // Member reports task MKT-204 (t-mkt-4) as blocked
    useAppStore.getState().updateTask('t-mkt-4', { status: 'blocked' });
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-mkt-4')!.status
    ).toBe('blocked');

    const lanIssuesAfterBlock = detectMemberPersonalIssues(
      useAppStore.getState().projects,
      useAppStore.getState().tasks,
      useAppStore.getState().users,
      'u-lan',
      DEMO_TODAY,
      'all'
    );
    expect(
      lanIssuesAfterBlock.some(
        (i) => i.taskId === 't-mkt-4' && i.category === 'blocked'
      )
    ).toBe(true);

    // Member unblocks task MKT-204 -> status returns to in_progress
    useAppStore.getState().updateTask('t-mkt-4', { status: 'in_progress' });
    expect(
      useAppStore.getState().tasks.find((t) => t.id === 't-mkt-4')!.status
    ).toBe('in_progress');
  });

  it.each([
    ['2026-11-07', 'due_soon', false, true],
    ['2026-11-08', 'due_soon', false, true],
    ['2026-11-09', 'overdue', true, false],
    ['2026-11-01', 'due_soon', false, true],
    ['2026-10-31', undefined, false, false],
  ] as const)('V5-DEADLINE: deadline 08/11 at reference %s has category %s', (today, category, overdue, dueSoon) => {
    const { tasks, projects, users } = useAppStore.getState();
    const task = { ...tasks.find((t) => t.id === 't-mkt-5')!,
      dueDate: '2026-11-08', status: 'in_progress' as const,
      assigneeId: 'u-lan', predecessorIds: [], estimatedHours: 0 };
    const issues = detectMemberPersonalIssues(projects, [task], users, 'u-lan', today);
    expect(issues.map((i) => i.category)).toEqual(category ? [category] : []);
    expect(isTaskOverdue(task, today)).toBe(overdue);
    expect(isTaskDueSoon(task, today)).toBe(dueSoon);
    if (category === 'due_soon') {
      expect(issues[0].title).toContain('Sắp đến hạn');
      expect(issues.filter((i) => i.category === 'overdue')).toHaveLength(0);
    }
  });

  it.each(['completed', 'cancelled'] as const)('V5-DEADLINE-CLOSED: %s tasks never enter deadline alerts or KPIs', (status) => {
    const { tasks, projects, users } = useAppStore.getState();
    const task = { ...tasks.find((t) => t.id === 't-mkt-5')!, status, assigneeId: 'u-lan', predecessorIds: [] };
    for (const today of ['2026-11-07', '2026-11-08', '2026-11-09']) {
      expect(detectMemberPersonalIssues(projects, [task], users, 'u-lan', today)).toEqual([]);
      expect(isTaskOverdue(task, today)).toBe(false);
      expect(isTaskDueSoon(task, today)).toBe(false);
    }
  });

  it('V5-MEMBER-STATUS: member can update own tasks; foreign, unassigned and stale-user writes are rejected; manager retains portfolio updates', () => {
    const state = useAppStore.getState();
    state.setRolePerspective('member');
    const foreign = state.tasks.find((t) => t.assigneeId === 'u-binh')!;
    const before = useAppStore.getState();
    before.updateTask(foreign.id, { status: 'completed' });
    expect(useAppStore.getState()).toBe(before);
    before.updateTask('t-mkt-4', { status: 'review' });
    expect(useAppStore.getState().tasks.find((t) => t.id === 't-mkt-4')!.status).toBe('review');
    const staleUpdate = useAppStore.getState().updateTask;
    before.setCurrentUserId('u-binh');
    const switched = useAppStore.getState();
    staleUpdate('t-mkt-4', { status: 'completed' });
    expect(useAppStore.getState()).toBe(switched);
    useAppStore.setState({ tasks: switched.tasks.map((t) => t.id === foreign.id ? { ...t, assigneeId: null } : t) });
    const unassigned = useAppStore.getState();
    staleUpdate(foreign.id, { status: 'completed' });
    expect(useAppStore.getState()).toBe(unassigned);
    before.setRolePerspective('manager');
    staleUpdate('t-mkt-4', { status: 'completed' });
    expect(useAppStore.getState().tasks.find((t) => t.id === 't-mkt-4')!.status).toBe('completed');
  });
});
