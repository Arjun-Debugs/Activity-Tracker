export interface User {
  id: string
  name: string
  email: string
  role: 'employee' | 'manager' | 'admin'
  team_id?: string
  manager_id?: string
  is_active: boolean
  created_at?: string
  team?: Team
}

export interface Team {
  id: string
  name: string
  member_count?: number
}

export interface Client {
  id: string
  name: string
  industry?: string
  is_internal?: boolean
  primary_contact_name?: string
  primary_contact_email?: string
  created_by: string
  created_at?: string
}

export interface Activity {
  id: string
  type: 'call' | 'meeting' | 'discussion'
  title: string
  description?: string
  activity_date: string
  created_by: string
  client_id?: string
  created_at?: string
  participants: User[]
}

export interface ActionItem {
  id: string
  activity_id: string
  title: string
  description?: string
  assigned_to?: string
  assigned_by: string
  due_date?: string
  due_time?: string
  priority: 'low' | 'medium' | 'high'
  status: 'todo' | 'in_progress' | 'blocked' | 'done'
  blocked_reason?: string
  created_at?: string
  updated_at?: string

  assignee?: User
  assignees?: User[]
  assigner?: User
}

export interface Comment {
  id: string
  action_item_id: string
  user_id: string
  comment: string
  created_at?: string
  user?: User
}

export interface Notification {
  id: string
  user_id: string
  message: string
  type: 'assigned' | 'due_soon' | 'overdue' | 'status_change'
  is_read: boolean
  related_action_item_id?: string
  created_at?: string
}

export interface OrgHealth {
  total_tasks: number
  done_tasks: number
  open_tasks: number
  overdue_tasks: number
  completion_rate: number
  total_activities: number
  total_teams: number
  active_users: number
}

export interface TeamComparison {
  team_id: string
  team_name: string
  member_count: number
  total_tasks: number
  done_tasks: number
  open_tasks: number
  overdue_tasks: number
  completion_rate: number
  overdue_rate: number
}

export interface WorkloadUser {
  user_id: string
  name: string
  role: string
  team_name: string
  total_tasks: number
  open_tasks: number
  done_tasks: number
  overdue_tasks: number
  status: 'Overloaded' | 'Healthy' | 'Available'
}

export interface ClientHealth {
  client_id: string
  name: string
  industry: string
  is_internal: boolean
  total_activities: number
  last_activity_date?: string
  days_since_activity?: number
  is_stale: boolean
}
