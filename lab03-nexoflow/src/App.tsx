import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { authApi, type AuthUser } from './api/auth';
import { AuthPage } from './features/auth/AuthPage';
import { AppLayout } from './components/layout/AppLayout';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { WorkloadPage } from './features/workload/WorkloadPage';
import { RoadmapPage } from './features/roadmap/RoadmapPage';
import { MyTasksPage } from './features/my-tasks/MyTasksPage';
import { useAppStore } from './store/useAppStore';

export const App: React.FC = () => {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((res) => {
        if (active) setAuthUser(res.user);
      })
      .catch(() => {
        if (active) setAuthUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const resetClientWorkspaceState = () => {
    useAppStore.setState({
      projects: [],
      tasks: [],
      selectedProjectId: '',
      selectedTaskId: null,
      scheduleConflictPreview: null,
      undoStack: [],
      redoStack: [],
      projectTaskSeq: {},
      globalSearchQuery: '',
      toasts: [],
      projectsLoaded: false,
      tasksLoaded: false,
      projectsApiError: null,
      tasksApiError: null,
    });
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('nexoflow-pm-demo-v1');
    }
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session state even if network request fails
    } finally {
      resetClientWorkspaceState();
      setAuthUser(null);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-ledger-canvas text-ledger-muted flex items-center justify-center text-sm">
        Đang kiểm tra phiên đăng nhập…
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthPage
        onAuthenticated={(user) => {
          resetClientWorkspaceState();
          setAuthUser(user);
        }}
      />
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<AppLayout authUser={authUser} onLogout={() => void handleLogout()} />}
        >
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
