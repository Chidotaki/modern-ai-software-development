import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../useAppStore';
import { createTaskSchema, hasParentCycle } from '../../../server/src/lib/taskValidation';

describe('Task Domain Unit Rules (Lab 04)', () => {
  beforeEach(() => {
    useAppStore.getState().resetDemoData();
    useAppStore.getState().setRolePerspective('manager');
  });

  it('UT-01: enforces status-driven progress transitions (100% on complete, 50% on reopen, preserves explicit progress)', () => {
    const store = useAppStore.getState();
    const task = store.quickAddTask({
      projectId: 'proj-web',
      phaseId: 'ph-web-1',
      title: 'Progress Transition Check',
      assigneeId: 'u-huong',
      dueDate: '2026-11-15',
    });
    expect(task.progress).toBe(0);

    useAppStore.getState().updateTask(task.id, { status: 'completed' });
    expect(useAppStore.getState().tasks.find((t) => t.id === task.id)?.progress).toBe(100);

    useAppStore.getState().updateTask(task.id, { status: 'in_progress' });
    expect(useAppStore.getState().tasks.find((t) => t.id === task.id)?.progress).toBe(50);

    useAppStore.getState().updateTask(task.id, { status: 'todo', progress: 25 });
    expect(useAppStore.getState().tasks.find((t) => t.id === task.id)?.progress).toBe(25);
  });

  it('UT-02: createTaskSchema rejects empty title, invalid calendar date, dueDate < startDate, and negative estimatedHours', () => {
    const base = {
      code: 'WEB-990',
      projectId: 'proj-web',
      phaseId: 'ph-web-1',
      title: 'Valid Task',
      startDate: '2026-11-10',
      dueDate: '2026-11-12',
      estimatedHours: 8,
    };

    expect(createTaskSchema.safeParse({ ...base, title: '   ' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ ...base, startDate: '2026-02-30' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ ...base, startDate: '2026-11-15', dueDate: '2026-11-10' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ ...base, estimatedHours: -1 }).success).toBe(false);
    expect(createTaskSchema.safeParse(base).success).toBe(true);
  });

  it('UT-03: hasParentCycle rejects self-parenting and multi-level ancestor cycles while allowing valid hierarchies', () => {
    const map = new Map([
      ['t-root', { id: 't-root', parentId: null }],
      ['t-child', { id: 't-child', parentId: 't-root' }],
      ['t-grand', { id: 't-grand', parentId: 't-child' }],
    ]);

    expect(hasParentCycle(map, 't-root', 't-root')).toBe(true);
    expect(hasParentCycle(map, 't-root', 't-grand')).toBe(true);
    expect(hasParentCycle(map, 't-child', 't-grand')).toBe(true);
    expect(hasParentCycle(map, 't-grand', 't-child')).toBe(false);
    expect(hasParentCycle(map, 't-grand', null)).toBe(false);
  });
});
