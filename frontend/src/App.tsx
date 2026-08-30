import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './store/AuthContext'
import { AuthGuard, RequireRole } from './components/AuthGuard'
import { Layout } from './components/Layout'

import { LoginPage } from './features/auth/LoginPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { ActivitiesPage } from './features/activities/ActivitiesPage'
import { NewActivityPage } from './features/activities/NewActivityPage'
import { ActivityDetailPage } from './features/activities/ActivityDetailPage'
import { TasksPage } from './features/tasks/TasksPage'
import { TaskDetailPage } from './features/tasks/TaskDetailPage'
import { ClientsPage } from './features/clients/ClientsPage'
import { ClientDetailPage } from './features/clients/ClientDetailPage'
import { ReportsPage } from './features/reports/ReportsPage'
import { AdminUsersPage } from './features/admin/AdminUsersPage'
import { AdminTeamsPage } from './features/admin/AdminTeamsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#0f172a',
              color: '#f8fafc',
              border: '1px solid #334155',
            },
          }}
        />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route
              path="/*"
              element={
                <AuthGuard>
                  <Layout>
                    <Routes>
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/activities" element={<ActivitiesPage />} />
                      <Route path="/activities/new" element={<NewActivityPage />} />
                      <Route path="/activities/:id" element={<ActivityDetailPage />} />
                      <Route path="/tasks" element={<TasksPage />} />
                      <Route path="/tasks/:id" element={<TaskDetailPage />} />
                      <Route path="/clients" element={<ClientsPage />} />
                      <Route path="/clients/:id" element={<ClientDetailPage />} />
                      
                      <Route
                        path="/reports"
                        element={
                          <RequireRole roles={['manager', 'admin']} fallback={<Navigate to="/dashboard" replace />}>
                            <ReportsPage />
                          </RequireRole>
                        }
                      />
                      
                      <Route
                        path="/admin/users"
                        element={
                          <RequireRole roles={['admin']} fallback={<Navigate to="/dashboard" replace />}>
                            <AdminUsersPage />
                          </RequireRole>
                        }
                      />
                      
                      <Route
                        path="/admin/teams"
                        element={
                          <RequireRole roles={['admin']} fallback={<Navigate to="/dashboard" replace />}>
                            <AdminTeamsPage />
                          </RequireRole>
                        }
                      />

                      <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </Routes>
                  </Layout>
                </AuthGuard>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
