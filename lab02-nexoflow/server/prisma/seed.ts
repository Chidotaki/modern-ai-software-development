import { PrismaClient } from '@prisma/client';
import { DEMO_PROJECTS } from '../src/data/demoProjects.js';

const prisma = new PrismaClient();

async function main() {
  for (const project of DEMO_PROJECTS) {
    await prisma.project.upsert({
      where: { id: project.id },
      update: {},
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
      },
    });
  }
  console.log(`Seeded ${DEMO_PROJECTS.length} demo projects (idempotent).`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
