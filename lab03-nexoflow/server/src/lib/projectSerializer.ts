import type { Project as PrismaProject } from '@prisma/client';
import type { ProjectDto, ProjectPhaseDto } from '../data/demoProjects.js';

export function serializeProject(row: PrismaProject): ProjectDto {
  let memberIds: string[] = [];
  let phases: ProjectPhaseDto[] = [];
  try {
    const parsed = JSON.parse(row.memberIds);
    memberIds = Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    memberIds = [];
  }
  try {
    const parsed = JSON.parse(row.phases);
    phases = Array.isArray(parsed) ? (parsed as ProjectPhaseDto[]) : [];
  } catch {
    phases = [];
  }

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    industry: row.industry,
    templateId: row.templateId,
    status: row.status as ProjectDto['status'],
    health: row.health as ProjectDto['health'],
    startDate: row.startDate,
    endDate: row.endDate,
    managerId: row.managerId,
    memberIds,
    color: row.color,
    phases,
    createdAt: row.createdAt,
  };
}
