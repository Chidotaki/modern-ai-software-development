-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "industry" TEXT NOT NULL DEFAULT 'Tổng hợp',
    "templateId" TEXT NOT NULL DEFAULT 'tpl-blank',
    "status" TEXT NOT NULL DEFAULT 'active',
    "health" TEXT NOT NULL DEFAULT 'on_track',
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "managerId" TEXT NOT NULL,
    "memberIds" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "phases" TEXT NOT NULL,
    "createdAt" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
