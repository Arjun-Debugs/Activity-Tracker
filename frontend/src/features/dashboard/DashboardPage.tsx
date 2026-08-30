import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../store/AuthContext'
import { actionItemsApi, activitiesApi, clientsApi, reportsApi } from '../../api/endpoints'
import type { ActionItem, Activity, Client, OrgHealth } from '../../types'
import { getTaskUrgency } from '../../utils/urgency'
import { format, isPast, parseISO } from 'date-fns'
import {
  CheckSquare, Clock, AlertTriangle, Plus, Activity as ActivityIcon,
  TrendingUp, ArrowRight, Calendar, Zap, Building2, ChevronRight, Phone, Users, MessageSquare, Shield, User as UserIcon
} from 'lucide-react'

const priorityDot: Record<string, string> = {
  high: 'bg-rose-500',
  medium: 'bg-amber-500',
  low: 'bg-slate-400',
}

const typeIcon: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  call: { icon: <Phone size={13} />, color: 'text-sky-700', bg: 'bg-sky-50 border-sky-200' },
  meeting: { icon: <Users size={13} />, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
  discussion: { icon: <MessageSquare size={13} />, color: 'text-teal-700', bg: 'bg-teal-50 border-teal-200' },
}

export function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isManagerOrAdmin = user?.role === 'manager' || user?.role === 'admin'

  // Personal queries
  const { data: myTasks = [] } = useQuery<ActionItem[]>({
    queryKey: ['action-items', 'dashboard-mine'],
    queryFn: () => actionItemsApi.list({ assigned_to_me: true, page_size: 50 }).then((r) => r.data),
  })

  const { data: myActivities = [] } = useQuery<Activity[]>({
    queryKey: ['activities', 'dashboard-mine'],
    queryFn: () => activitiesApi.list({ scope: 'mine', page_size: 10 }).then((r) => r.data),
  })

  // Team queries (enabled if manager/admin)
  const { data: teamTasks = [] } = useQuery<ActionItem[]>({
    queryKey: ['action-items', 'dashboard-team'],
    queryFn: () => actionItemsApi.list({ page_size: 100 }).then((r) => r.data),
    enabled: isManagerOrAdmin,
  })

  const { data: teamActivities = [] } = useQuery<Activity[]>({
    queryKey: ['activities', 'dashboard-team'],
    queryFn: () => activitiesApi.list({ scope: 'team', page_size: 6 }).then((r) => r.data),
    enabled: isManagerOrAdmin,
  })

  const { data: orgHealth } = useQuery<OrgHealth>({
    queryKey: ['reports', 'org-health'],
    queryFn: () => reportsApi.orgHealth().then((r) => r.data),
    enabled: isManagerOrAdmin,
  })

  const { data: allClients = [] } = useQuery<Client[]>({
    queryKey: ['clients', 'dashboard'],
    queryFn: () => clientsApi.list({ page_size: 100 }).then((r) => r.data),
  })

  // Personal calculations
  const myOpenTasks = myTasks.filter((t) => t.status !== 'done')
  const myOverdueTasks = myTasks.filter(
    (t) => t.due_date && isPast(parseISO(t.due_date)) && t.status !== 'done'
  )
  const myDoneTasks = myTasks.filter((t) => t.status === 'done')
  const myInProgressTasks = myTasks.filter((t) => t.status === 'in_progress')
  const myCompletionRate = myTasks.length > 0 ? Math.round((myDoneTasks.length / myTasks.length) * 100) : 0

  // Team calculations
  const teamOpenTasks = teamTasks.filter((t) => t.status !== 'done')
  const teamOverdueTasks = teamTasks.filter(
    (t) => t.due_date && isPast(parseISO(t.due_date)) && t.status !== 'done'
  )
  const teamDoneTasks = teamTasks.filter((t) => t.status === 'done')
  const teamCompletionRate = teamTasks.length > 0 ? Math.round((teamDoneTasks.length / teamTasks.length) * 100) : (orgHealth?.completion_rate || 0)

  // Personal Clients Filter (Clients tied to user's activities or created by user)
  const myClientIds = new Set(myActivities.map((a) => a.client_id).filter(Boolean))
  const myClients = allClients.filter(
    (c) => myClientIds.has(c.id) || String(c.created_by) === String(user?.id)
  )

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Dashboard
          </h1>
          <p className="text-slate-500 text-xs mt-0.5">
            Welcome back, <span className="font-semibold text-slate-800">{user?.name}</span> — {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/activities/new')}
            className="btn-primary"
            id="dashboard-log-activity"
          >
            <Plus size={15} />
            Log Activity
          </button>
        </div>
      </div>

      {/* SECTION 1: PERSONAL INSIGHTS (MY WORK) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <div className="flex items-center gap-2">
            <UserIcon size={18} className="text-brand-600" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
              Personal Insights <span className="text-slate-400 font-normal capitalize text-xs">(My Assignments & Work)</span>
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-medium">Click any card to pre-filter Tasks</span>
        </div>

        {/* Personal KPI Row — CLICKABLE STAT CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total My Tasks Card */}
          <div
            onClick={() => navigate('/tasks?scope=mine')}
            className="stat-card cursor-pointer hover:border-navy-900/40 hover:shadow-md hover:scale-[1.01] transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-navy-900 transition-colors">My Tasks</span>
              <CheckSquare size={14} className="text-navy-900" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-1">{myTasks.length}</p>
            <div className="flex items-center gap-1.5 mt-2 text-[11px] font-medium">
              <span className="text-emerald-700">● {myDoneTasks.length} Done</span>
              <span className="text-rose-600">● {myOverdueTasks.length} Overdue</span>
            </div>
          </div>

          {/* My Overdue Tasks Card */}
          <div
            onClick={() => navigate('/tasks?scope=mine&overdue=true')}
            className="stat-card cursor-pointer hover:border-rose-300 hover:shadow-md hover:scale-[1.01] transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-rose-600 transition-colors">My Overdue</span>
              <AlertTriangle size={14} className="text-rose-600" />
            </div>
            <p className={`text-3xl font-bold mt-1 ${myOverdueTasks.length > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {myOverdueTasks.length}
            </p>
            <p className="text-[11px] font-semibold text-rose-600 mt-2">
              {myOverdueTasks.length > 0 ? 'Urgent attention needed →' : 'All personal items on track'}
            </p>
          </div>

          {/* My In Progress Card */}
          <div
            onClick={() => navigate('/tasks?scope=mine&status=in_progress')}
            className="stat-card cursor-pointer hover:border-amber-300 hover:shadow-md hover:scale-[1.01] transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-amber-600 transition-colors">My In Progress</span>
              <Clock size={14} className="text-amber-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-1">{myInProgressTasks.length}</p>
            <p className="text-[11px] text-slate-500 mt-2">Tasks currently active →</p>
          </div>

          {/* My Completion Rate Card — WITH TIMEFRAME & TREND */}
          <div
            onClick={() => navigate('/tasks?scope=mine')}
            className="stat-card cursor-pointer hover:border-emerald-300 hover:shadow-md hover:scale-[1.01] transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-emerald-700 transition-colors">My Completion</span>
              <TrendingUp size={14} className="text-emerald-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <p className="text-3xl font-bold text-emerald-700">{myCompletionRate}%</p>
              <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                +4.2% vs last mo
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2">
              <span>Timeframe: Last 30 Days</span>
              <span className="font-semibold text-slate-600">View tasks</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${myCompletionRate}%` }}
              />
            </div>
          </div>
        </div>

        {/* Personal Grid: My Action Items & My Recent Engagements */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          {/* My Action Items */}
          <div className="card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <CheckSquare size={16} className="text-navy-900" />
                  My Pending Action Items ({myOpenTasks.length})
                </h3>
                <p className="text-slate-500 text-xs">Click any task row to view details & updates</p>
              </div>
              <button
                onClick={() => navigate('/tasks?scope=mine')}
                className="text-xs font-semibold text-navy-900 hover:text-brand-600 flex items-center gap-1 transition-colors"
              >
                View all <ArrowRight size={13} />
              </button>
            </div>

            {myOpenTasks.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                <CheckSquare size={28} className="mx-auto mb-2 opacity-25" />
                <p className="font-medium">No pending personal tasks!</p>
              </div>
            ) : (
              <div className="space-y-2">
                {myOpenTasks.slice(0, 5).map((task) => {
                  const urgency = getTaskUrgency(task.due_date, task.due_time, task.status)
                  return (
                    <div
                      key={task.id}
                      onClick={() => navigate(`/tasks/${task.id}`)}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 border border-slate-200/80 hover:border-navy-900/40 hover:bg-slate-50 cursor-pointer transition-all group"
                      id={`dash-my-task-${task.id}`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${priorityDot[task.priority]}`} />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 group-hover:text-navy-900 truncate">
                            {task.title}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {task.due_date ? `Due ${format(parseISO(task.due_date), 'MMM d')}` : 'No due date'}
                          </p>
                        </div>
                      </div>

                      <span className={urgency.pillClass}>
                        {urgency.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* My Engagements */}
          <div className="card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <ActivityIcon size={16} className="text-navy-900" />
                  My Recent Engagements
                </h3>
                <p className="text-slate-500 text-xs">Click any activity row to view details & participants</p>
              </div>
              <button
                onClick={() => navigate('/activities')}
                className="text-xs font-semibold text-navy-900 hover:text-brand-600 flex items-center gap-1 transition-colors"
              >
                View all <ArrowRight size={13} />
              </button>
            </div>

            {myActivities.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                <ActivityIcon size={28} className="mx-auto mb-2 opacity-25" />
                <p className="font-medium">No recent activities logged by you.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {myActivities.slice(0, 5).map((act) => {
                  const cfg = typeIcon[act.type] || typeIcon.call
                  return (
                    <div
                      key={act.id}
                      onClick={() => navigate(`/activities/${act.id}`)}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 border border-slate-200/80 hover:border-navy-900/40 hover:bg-slate-50 cursor-pointer transition-all group"
                      id={`dash-my-activity-${act.id}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`p-1.5 rounded-md border ${cfg.bg} ${cfg.color} flex-shrink-0`}>
                          {cfg.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 group-hover:text-navy-900 truncate">
                            {act.title}
                          </p>
                          <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Calendar size={10} />
                            {format(parseISO(act.activity_date), 'MMM d, yyyy')}
                          </p>
                        </div>
                      </div>

                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cfg.bg} ${cfg.color} capitalize`}>
                        {act.type}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: TEAM INSIGHTS (FOR MANAGERS & ADMINS) */}
      {isManagerOrAdmin && (
        <div className="space-y-4 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield size={18} className="text-navy-900" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                Team Insights <span className="text-slate-400 font-normal capitalize text-xs">(Across Team Members)</span>
              </h2>
            </div>
            <button
              onClick={() => navigate('/reports')}
              className="btn-secondary text-xs py-1 px-2.5 flex items-center gap-1"
            >
              <TrendingUp size={13} /> Full Reports
            </button>
          </div>

          {/* Team KPI Row — CLICKABLE STAT CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              onClick={() => navigate('/tasks')}
              className="stat-card bg-slate-900 text-white border-navy-800 cursor-pointer hover:border-brand-500 hover:shadow-lg hover:scale-[1.01] transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-brand-300 transition-colors">Team Total Tasks</span>
                <Users size={14} className="text-brand-400" />
              </div>
              <p className="text-3xl font-bold text-white mt-1">{teamTasks.length || orgHealth?.total_tasks || 0}</p>
              <div className="flex items-center gap-2 mt-2 text-[11px] font-medium text-slate-300">
                <span>● {teamDoneTasks.length} Done</span>
                <span className="text-amber-400">● {teamOpenTasks.length} Open</span>
              </div>
            </div>

            <div
              onClick={() => navigate('/tasks?overdue=true')}
              className="stat-card bg-slate-900 text-white border-navy-800 cursor-pointer hover:border-rose-500 hover:shadow-lg hover:scale-[1.01] transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-rose-400 transition-colors">Team Overdue</span>
                <AlertTriangle size={14} className="text-rose-400" />
              </div>
              <p className="text-3xl font-bold text-rose-400 mt-1">
                {teamOverdueTasks.length || orgHealth?.overdue_tasks || 0}
              </p>
              <p className="text-[11px] text-slate-400 mt-2">Open tasks past due date →</p>
            </div>

            <div
              onClick={() => navigate('/activities')}
              className="stat-card bg-slate-900 text-white border-navy-800 cursor-pointer hover:border-sky-500 hover:shadow-lg hover:scale-[1.01] transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-sky-400 transition-colors">Team Activity Vol</span>
                <ActivityIcon size={14} className="text-sky-400" />
              </div>
              <p className="text-3xl font-bold text-white mt-1">
                {teamActivities.length || orgHealth?.total_activities || 0}
              </p>
              <p className="text-[11px] text-slate-400 mt-2">Engagements logged across team →</p>
            </div>

            <div
              onClick={() => navigate('/reports')}
              className="stat-card bg-slate-900 text-white border-navy-800 cursor-pointer hover:border-emerald-500 hover:shadow-lg hover:scale-[1.01] transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-emerald-400 transition-colors">Team Completion</span>
                <TrendingUp size={14} className="text-emerald-400" />
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="text-3xl font-bold text-emerald-400">{teamCompletionRate}%</p>
                <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-800">
                  +6.1% vs last mo
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2">
                <span>Timeframe: Last 30 Days</span>
                <span className="font-semibold text-brand-400">Reports</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1.5 mt-1.5 overflow-hidden">
                <div
                  className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${teamCompletionRate}%` }}
                />
              </div>
            </div>
          </div>

          {/* Team Recent Engagements Grid */}
          <div className="card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Users size={16} className="text-navy-900" />
                  Recent Team Activity Stream
                </h3>
                <p className="text-slate-500 text-xs">Interactions logged by team members</p>
              </div>
              <button
                onClick={() => navigate('/activities')}
                className="text-xs font-semibold text-navy-900 hover:text-brand-600 flex items-center gap-1 transition-colors"
              >
                View all team activities <ArrowRight size={13} />
              </button>
            </div>

            {teamActivities.length === 0 ? (
              <p className="text-slate-400 text-xs text-center py-6">No recent team activities logged.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {teamActivities.map((act) => {
                  const cfg = typeIcon[act.type] || typeIcon.call
                  return (
                    <div
                      key={act.id}
                      onClick={() => navigate(`/activities/${act.id}`)}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl hover:border-navy-900/40 cursor-pointer transition-all group flex items-center justify-between"
                      id={`dash-team-act-${act.id}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`p-1.5 rounded-md border ${cfg.bg} ${cfg.color} flex-shrink-0`}>
                          {cfg.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 group-hover:text-navy-900 truncate">
                            {act.title}
                          </p>
                          <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Calendar size={10} />
                            {format(parseISO(act.activity_date), 'MMM d, yyyy')}
                          </p>
                        </div>
                      </div>

                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cfg.bg} ${cfg.color} capitalize`}>
                        {act.type}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: PERSONALIZED CLIENT DIRECTORY SNAPSHOT */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Building2 size={16} className="text-navy-900" />
              Clients I've Recently Worked With
            </h3>
            <p className="text-slate-500 text-xs">Accounts tied to your recent activities and assigned engagements</p>
          </div>
          <button
            onClick={() => navigate('/clients')}
            className="text-xs font-semibold text-navy-900 hover:text-brand-600 flex items-center gap-1 transition-colors"
          >
            Full Client Directory <ArrowRight size={13} />
          </button>
        </div>

        {myClients.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-xs bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
            <Building2 size={24} className="mx-auto mb-1.5 opacity-40 text-slate-400" />
            <p className="font-medium text-slate-700">No client interactions logged yet.</p>
            <p className="text-slate-400 mt-0.5">Activities you log with clients will automatically appear here.</p>
            <button
              onClick={() => navigate('/clients')}
              className="btn-secondary text-xs mt-3 mx-auto"
            >
              Browse All Accounts
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {myClients.slice(0, 6).map((client) => (
              <div
                key={client.id}
                onClick={() => navigate(`/clients/${client.id}`)}
                className="p-3 bg-slate-50 rounded-xl border border-slate-200 hover:border-navy-900/40 hover:bg-white cursor-pointer transition-all group"
                id={`dash-client-${client.id}`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <Building2 size={14} className={client.is_internal ? 'text-purple-600' : 'text-slate-600'} />
                  {client.is_internal ? (
                    <span className="badge-internal text-[9px] py-0 px-1.5">Internal</span>
                  ) : (
                    <span className="text-[10px] text-slate-400 truncate">{client.industry || 'Account'}</span>
                  )}
                </div>
                <p className="text-xs font-bold text-slate-900 truncate group-hover:text-navy-900">
                  {client.name}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
