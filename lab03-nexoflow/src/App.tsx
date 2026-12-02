import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { WorkloadPage } from './features/workload/WorkloadPage';
import { RoadmapPage } from './features/roadmap/RoadmapPage';
import { MyTasksPage } from './features/my-tasks/MyTasksPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Navigate to="/projects" replace />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="workload" element={<WorkloadPage />} />
          <Route path="roadmap" element={<RoadmapPage />} />
          <Route path="my-tasks" element={<MyTasksPage />} />
          <Route path="*" element={<Navigate to="/projects" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
