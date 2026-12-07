import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/auth.js';
import { DEMO_PROJECTS } from '../src/data/demoProjects.js';
import { DEMO_TASKS, type TaskDto } from '../src/data/demoTasks.js';

const prisma = new PrismaClient();
const SEED_META_KEY = 'demo_seed_v1';

function sortTasksParentsFirst(tasks: TaskDto[]): TaskDto[] {
  const ordered: TaskDto[] = [];
  const insertedIds = new Set<string>();
  let remaining = [...tasks];

  while (remaining.length > 0) {
    const nextBatch = remaining.filter(
      (t) => t.parentId === null || insertedIds.has(t.parentId)
    );
    if (nextBatch.length === 0) {
      throw new Error(
        `Cannot topologically sort demo tasks; unresolved parentId in: ${remaining
          .map((t) => `${t.id}->${t.parentId}`)
          .join(', ')}`
      );
    }
    for (const task of nextBatch) {
      ordered.push(task);
      insertedIds.add(task.id);
    }
    remaining = remaining.filter((t) => !insertedIds.has(t.id));
  }

  return ordered;
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development demo seed cannot run in production.');
  }

  const demoEmail = (process.env.DEMO_SEED_EMAIL || 'demo@nexoflow.local').trim().toLowerCase();
  const demoPassword = process.env.DEMO_SEED_PASSWORD || 'NexoFlowDev123!';
  const passwordHash = await hashPassword(demoPassword);

  const demoUser = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      email: demoEmail,
      name: 'Demo Manager',
      passwordHash,
    },
  });

  // Assign any legacy unowned projects to the dev demo user
  await prisma.project.updateMany({
    where: { ownerId: null },
    data: { ownerId: demoUser.id },
  });

  const existingMeta = await prisma.appMeta.findUnique({
    where: { key: SEED_META_KEY },
  });

  if (existingMeta) {
    console.log(
      `Demo seed "${SEED_META_KEY}" already applied at ${existingMeta.value}. Ensured dev demo account (${demoEmail}) owns unowned demo projects.`
    );
    return;
  }

  const orderedTasks = sortTasksParentsFirst(DEMO_TASKS);
  const taskById = new Map(orderedTasks.map((t) => [t.id, t]));

  await prisma.$transaction(async (tx) => {
    // 1. Seed projects (idempotent upsert without overwriting existing records)
    for (const project of DEMO_PROJECTS) {
      await tx.project.upsert({
        where: { id: project.id },
        update: { ownerId: demoUser.id },
        create: {
          id: project.id,
          code: project.code,
          name: project.name,
          description: project.description,
          industry: project.industry,
          templateId: project.templateId,
          status: project.status,
          health: project.health,
          startDate: project.startDate,
          endDate: project.endDate,
          managerId: project.managerId,
          memberIds: JSON.stringify(project.memberIds),
          color: project.color,
          phases: JSON.stringify(project.phases),
          createdAt: project.createdAt,
          ownerId: demoUser.id,
        },
      });
    }

    // 2. Seed tasks parent-first with empty predecessorIds initially
    for (const task of orderedTasks) {
      await tx.task.upsert({
        where: { id: task.id },
        update: {},
        create: {
          id: task.id,
          code: task.code,
          projectId: task.projectId,
          phaseId: task.phaseId,
          parentId: task.parentId,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          assigneeId: task.assigneeId,
          startDate: task.startDate,
          dueDate: task.dueDate,
          estimatedHours: task.estimatedHours,
          progress: task.progress,
          isMilestone: task.isMilestone,
          predecessorIds: '[]',
          comments: JSON.stringify(task.comments),
          tags: JSON.stringify(task.tags),
          updatedAt: task.updatedAt,
        },
      });
    }

    // 3. Validate and attach Finish-to-Start dependencies after all task records exist
    for (const task of orderedTasks) {
      if (task.predecessorIds.length === 0) continue;
      for (const predId of task.predecessorIds) {
        const pred = taskById.get(predId);
        if (!pred || pred.projectId !== task.projectId || predId === task.id) {
          throw new Error(
            `Invalid demo dependency: task ${task.id} -> predecessor ${predId}`
          );
        }
      }
      await tx.task.update({
        where: { id: task.id },
        data: { predecessorIds: JSON.stringify(task.predecessorIds) },
      });
    }

    // 4. Mark one-time seed applied in AppMeta
    await tx.appMeta.create({
      data: {
        key: SEED_META_KEY,
        value: new Date().toISOString(),
      },
    });
  });

  console.log(
    `Seeded ${DEMO_PROJECTS.length} demo projects and ${orderedTasks.length} demo tasks (tracked by AppMeta "${SEED_META_KEY}").`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
