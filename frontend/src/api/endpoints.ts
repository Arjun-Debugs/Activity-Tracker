import api from './axios'

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/api/auth/login', { email, password }),
  logout: () => api.post('/api/auth/logout'),
  me: () => api.get('/api/auth/me'),
  refresh: () => api.post('/api/auth/refresh'),
}

// Users
export const usersApi = {
  list: (params?: object) => api.get('/api/users', { params }),
  create: (data: object) => api.post('/api/users', data),
  get: (id: string) => api.get(`/api/users/${id}`),
  update: (id: string, data: object) => api.put(`/api/users/${id}`, data),
  deactivate: (id: string) => api.patch(`/api/users/${id}/deactivate`),
}

// Teams
export const teamsApi = {
  list: () => api.get('/api/teams'),
  create: (data: object) => api.post('/api/teams', data),
  get: (id: string) => api.get(`/api/teams/${id}`),
  update: (id: string, data: object) => api.put(`/api/teams/${id}`, data),
  delete: (id: string) => api.delete(`/api/teams/${id}`),
  getMembers: (id: string) => api.get(`/api/teams/${id}/members`),
  addMember: (id: string, user_id: string) => api.post(`/api/teams/${id}/members`, { user_id }),
  removeMember: (id: string, user_id: string) => api.delete(`/api/teams/${id}/members/${user_id}`),
}

// Clients
export const clientsApi = {
  list: (params?: object) => api.get('/api/clients', { params }),
  create: (data: object) => api.post('/api/clients', data),
  get: (id: string) => api.get(`/api/clients/${id}`),
  update: (id: string, data: object) => api.put(`/api/clients/${id}`, data),
  getActivities: (id: string) => api.get(`/api/clients/${id}/activities`),
}

// Activities
export const activitiesApi = {
  list: (params?: object) => api.get('/api/activities', { params }),
  create: (data: object) => api.post('/api/activities', data),
  get: (id: string) => api.get(`/api/activities/${id}`),
  update: (id: string, data: object) => api.put(`/api/activities/${id}`, data),
  getActionItems: (id: string) => api.get(`/api/activities/${id}/action-items`),
  createActionItem: (id: string, data: object) =>
    api.post(`/api/activities/${id}/action-items`, data),
}

// Action Items
export const actionItemsApi = {
  list: (params?: object) => api.get('/api/action-items', { params }),
  get: (id: string) => api.get(`/api/action-items/${id}`),
  update: (id: string, data: object) => api.put(`/api/action-items/${id}`, data),
  updateStatus: (id: string, status: string, blocked_reason?: string) =>
    api.patch(`/api/action-items/${id}/status`, { status, blocked_reason }),

  reassign: (id: string, payload: { assigned_to?: string; assignee_ids?: string[] } | string) => {
    const body = typeof payload === 'string' ? { assigned_to: payload } : payload
    return api.patch(`/api/action-items/${id}/reassign`, body)
  },
  getComments: (id: string) => api.get(`/api/action-items/${id}/comments`),
  addComment: (id: string, comment: string) =>
    api.post(`/api/action-items/${id}/comments`, { comment }),
}

// Notifications
export const notificationsApi = {
  list: () => api.get('/api/notifications'),
  markRead: (id: string) => api.patch(`/api/notifications/${id}/read`),
  markAllRead: () => api.patch('/api/notifications/read-all'),
}

// Reports
export const reportsApi = {
  orgHealth: () => api.get('/api/reports/org-health'),
  teamSummary: (params?: object) => api.get('/api/reports/team-summary', { params }),
  teamComparison: () => api.get('/api/reports/team-comparison'),
  workloadDistribution: () => api.get('/api/reports/workload-distribution'),
  clientHealth: () => api.get('/api/reports/client-health'),
  overdue: (params?: object) => api.get('/api/reports/overdue', { params }),
  activityVolume: (params?: object) => api.get('/api/reports/activity-volume', { params }),
}
