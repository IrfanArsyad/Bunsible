import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from '@/components/layout';
import {
  LoginPage,
  DashboardPage,
  InventoriesPage,
  InventoryDetailPage,
  PlaybooksPage,
  PlaybookDetailPage,
  JobsPage,
  JobDetailPage,
  SchedulesPage,
  UsersPage,
  SettingsPage,
  AuditLogsPage,
  VariablesPage,
  CloudflareTunnelsPage,
  CloudflareTunnelDetailPage,
} from '@/pages';
import { useAuthStore } from '@/stores';

function App() {
  const { fetchUser } = useAuthStore();

  useEffect(() => {
    // Check if user is already logged in
    fetchUser();
  }, []);

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected routes */}
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/inventories" element={<InventoriesPage />} />
          <Route path="/inventories/:id" element={<InventoryDetailPage />} />
          <Route path="/playbooks" element={<PlaybooksPage />} />
          <Route path="/playbooks/:id" element={<PlaybookDetailPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/new" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobDetailPage />} />
          <Route path="/schedules" element={<SchedulesPage />} />
          <Route path="/variables" element={<VariablesPage />} />
          <Route path="/tunnels" element={<CloudflareTunnelsPage />} />
          <Route path="/tunnels/:id" element={<CloudflareTunnelDetailPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/audit-logs" element={<AuditLogsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
