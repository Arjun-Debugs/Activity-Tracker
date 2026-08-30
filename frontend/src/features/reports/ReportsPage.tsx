import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reportsApi } from '../../api/endpoints'
import type { OrgHealth, TeamComparison, WorkloadUser, ClientHealth } from '../../types'
import { useAuth } from '../../store/AuthContext'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  LineChart, Line, Legend, Cell
} from 'recharts'
import {
  BarChart2, AlertTriangle, Activity, Users, Building2, TrendingUp,
  CheckCircle2, Clock, Shield, AlertCircle
} from 'lucide-react'

export function ReportsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [activeTab, setActiveTab] = useState<'overview' | 'workload' | 'teams' | 'clients'>('overview')

  const { data: orgHealth, isLoading: orgLoading } = useQuery<OrgHealth>({
    queryKey: ['reports-org-health'],
    queryFn: () => reportsApi.orgHealth().then((r) => r.data),
  })

  const { data: teamComp = [], isLoading: compLoading } = useQuery<TeamComparison[]>({
    queryKey: ['reports-team-comparison'],
    queryFn: () => reportsApi.teamComparison().then((r) => r.data),
  })

  const { data: workload = [], isLoading: workLoading } = useQuery<WorkloadUser[]>({
    queryKey: ['reports-workload-distribution'],
    queryFn: () => reportsApi.workloadDistribution().then((r) => r.data),
  })

  const { data: clientHealth = [], isLoading: clientLoading } = useQuery<ClientHealth[]>({
    queryKey: ['reports-client-health'],
    queryFn: () => reportsApi.clientHealth().then((r) => r.data),
  })

  const { data: overdueTrend = [], isLoading: overdueLoading } = useQuery<any[]>({
    queryKey: ['reports-overdue'],
    queryFn: () => reportsApi.overdue({ days: 30 }).then((r) => r.data),
  })

  const { data: volumeTrend = [], isLoading: volumeLoading } = useQuery<any[]>({
    queryKey: ['reports-volume'],
    queryFn: () => reportsApi.activityVolume({ days: 30 }).then((r) => r.data),
  })

  const staleClientsCount = clientHealth.filter((c) => c.is_stale).length

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAdmin ? 'Executive & Operational Analytics' : 'Team Performance Reports'}
          </h1>
          <p className="text-slate-500 text-xs">
            {isAdmin
              ? 'Organization-wide workload distribution, team comparison, task completion, and account health'
              : 'Productivity metrics, task completion rates, and team activity trends'}
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex rounded-lg border border-slate-200 overflow-hidden bg-slate-100 p-0.5">
          {[
            { key: 'overview', label: 'Org Overview' },
            { key: 'workload', label: 'Workload Distribution' },
            { key: 'teams', label: 'Team Comparison' },
            { key: 'clients', label: 'Account Health' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as any)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                activeTab === key
                  ? 'bg-white text-navy-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Completion Rate</span>
            <TrendingUp size={16} className="text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {orgLoading ? '...' : `${orgHealth?.completion_rate || 0}%`}
          </p>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${orgHealth?.completion_rate || 0}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {orgHealth?.done_tasks || 0} of {orgHealth?.total_tasks || 0} tasks finished
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Overdue Tasks</span>
            <AlertTriangle size={16} className="text-rose-600" />
          </div>
          <p className={`text-2xl font-bold mt-1 ${(orgHealth?.overdue_tasks || 0) > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
            {orgLoading ? '...' : orgHealth?.overdue_tasks || 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-2">
            {(orgHealth?.overdue_tasks || 0) > 0 ? 'Require immediate team attention' : 'All tasks on schedule'}
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Active Activities</span>
            <Activity size={16} className="text-sky-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {orgLoading ? '...' : orgHealth?.total_activities || 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-2">
            Logged across {orgHealth?.total_teams || 5} teams
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Stale Accounts</span>
            <Building2 size={16} className="text-amber-600" />
          </div>
          <p className={`text-2xl font-bold mt-1 ${staleClientsCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {clientLoading ? '...' : staleClientsCount}
          </p>
          <p className="text-[11px] text-slate-400 mt-2">
            No activity logged in ≥ 30 days
          </p>
        </div>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Team Performance Comparison Chart */}
            <div className="card space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Shield size={16} className="text-navy-900" />
                    Team Completion Rates (%)
                  </h2>
                  <p className="text-slate-500 text-xs">Side-by-side performance across operational units</p>
                </div>
              </div>

              {compLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : teamComp.length === 0 ? (
                <p className="text-slate-400 text-xs text-center py-10">No team data available.</p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={teamComp} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="team_name" stroke="#64748b" tick={{ fontSize: 11 }} />
                      <YAxis stroke="#64748b" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        formatter={(val: any) => [`${val}%`, 'Completion Rate']}
                      />
                      <Bar dataKey="completion_rate" fill="#0B1F33" radius={[4, 4, 0, 0]}>
                        {teamComp.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#0B1F33' : '#ea580c'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Overdue Task Trend */}
            <div className="card space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <AlertCircle size={16} className="text-rose-600" />
                    Overdue Tasks (30-Day Trend)
                  </h2>
                  <p className="text-slate-500 text-xs">Past due action items over time</p>
                </div>
              </div>

              {overdueLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : overdueTrend.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-slate-400 text-xs">
                  <CheckCircle2 size={32} className="text-emerald-500 mb-2" />
                  <p>Zero overdue tasks in the selected period.</p>
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={overdueTrend} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 10 }} />
                      <YAxis stroke="#64748b" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', borderRadius: '8px' }} />
                      <Line type="monotone" dataKey="count" stroke="#e11d48" strokeWidth={2.5} dot={{ fill: '#e11d48', r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Activity Volume by Day */}
          <div className="card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Activity size={16} className="text-teal-600" />
                  Activity Volume (Calls, Meetings, Discussions)
                </h2>
                <p className="text-slate-500 text-xs">Daily client engagements recorded</p>
              </div>
            </div>

            {volumeLoading ? (
              <div className="h-60 flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : volumeTrend.length === 0 ? (
              <p className="text-slate-400 text-xs text-center py-10">No activity volume data recorded.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={volumeTrend} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 10 }} />
                    <YAxis stroke="#64748b" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', borderRadius: '8px' }} />
                    <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Workload Distribution */}
      {activeTab === 'workload' && (
        <div className="space-y-6">
          <div className="card space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Users size={16} className="text-navy-900" />
                Employee Workload & Capacity Analysis
              </h2>
              <p className="text-slate-500 text-xs">Identify overloaded vs. underutilized team members across the organization</p>
            </div>

            {workLoading ? (
              <div className="flex justify-center py-12">
                <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : workload.length === 0 ? (
              <p className="text-slate-400 text-xs text-center py-8">No employee workload data available.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Team</th>
                      <th className="px-4 py-3 text-center">Open Tasks</th>
                      <th className="px-4 py-3 text-center">Completed</th>
                      <th className="px-4 py-3 text-center">Overdue</th>
                      <th className="px-4 py-3 text-center">Capacity Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {workload.map((u) => (
                      <tr key={u.user_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-navy-900 text-white flex items-center justify-center text-[10px] font-bold">
                              {u.name.charAt(0)}
                            </div>
                            <span>{u.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-500">{u.team_name}</td>
                        <td className="px-4 py-3 text-center font-bold text-slate-900">{u.open_tasks}</td>
                        <td className="px-4 py-3 text-center text-emerald-700 font-semibold">{u.done_tasks}</td>
                        <td className="px-4 py-3 text-center">
                          {u.overdue_tasks > 0 ? (
                            <span className="badge-overdue text-[10px]">{u.overdue_tasks} overdue</span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {u.status === 'Overloaded' ? (
                            <span className="badge-overdue">Overloaded (≥5)</span>
                          ) : u.status === 'Healthy' ? (
                            <span className="badge-done">Healthy Load</span>
                          ) : (
                            <span className="badge-todo">Available</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Team Comparison */}
      {activeTab === 'teams' && (
        <div className="space-y-6">
          <div className="card space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Shield size={16} className="text-navy-900" />
                Cross-Team Performance Matrix
              </h2>
              <p className="text-slate-500 text-xs">Completion rate, task throughput, and overdue ratios across units</p>
            </div>

            {compLoading ? (
              <div className="flex justify-center py-12">
                <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Team Name</th>
                      <th className="px-4 py-3 text-center">Headcount</th>
                      <th className="px-4 py-3 text-center">Total Tasks</th>
                      <th className="px-4 py-3 text-center">Done</th>
                      <th className="px-4 py-3 text-center">Overdue</th>
                      <th className="px-4 py-3 text-center">Completion %</th>
                      <th className="px-4 py-3 text-center">Overdue %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teamComp.map((t) => (
                      <tr key={t.team_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-bold text-slate-900">{t.team_name}</td>
                        <td className="px-4 py-3 text-center font-medium text-slate-600">{t.member_count}</td>
                        <td className="px-4 py-3 text-center font-semibold text-slate-900">{t.total_tasks}</td>
                        <td className="px-4 py-3 text-center text-emerald-700 font-semibold">{t.done_tasks}</td>
                        <td className="px-4 py-3 text-center text-rose-600 font-semibold">{t.overdue_tasks}</td>
                        <td className="px-4 py-3 text-center font-bold">
                          <span className={`px-2 py-0.5 rounded-full text-xs ${t.completion_rate >= 50 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                            {t.completion_rate}%
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center font-medium">
                          <span className={`px-2 py-0.5 rounded-full text-xs ${t.overdue_rate > 20 ? 'bg-rose-50 text-rose-700 font-semibold' : 'bg-slate-100 text-slate-600'}`}>
                            {t.overdue_rate}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Account / Client Health */}
      {activeTab === 'clients' && (
        <div className="space-y-6">
          <div className="card space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Building2 size={16} className="text-navy-900" />
                Account Engagement & Stale Accounts
              </h2>
              <p className="text-slate-500 text-xs">Accounts that require follow-up or re-engagement</p>
            </div>

            {clientLoading ? (
              <div className="flex justify-center py-12">
                <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : clientHealth.length === 0 ? (
              <p className="text-slate-400 text-xs text-center py-8">No client data found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Account</th>
                      <th className="px-4 py-3">Industry / Type</th>
                      <th className="px-4 py-3 text-center">Activities Logged</th>
                      <th className="px-4 py-3">Last Activity</th>
                      <th className="px-4 py-3 text-center">Engagement Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clientHealth.map((c) => (
                      <tr key={c.client_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {c.name}
                        </td>
                        <td className="px-4 py-3">
                          {c.is_internal ? (
                            <span className="badge-internal">Internal</span>
                          ) : (
                            <span className="text-slate-500">{c.industry}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-slate-900">{c.total_activities}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {c.last_activity_date ? (
                            <span>{c.last_activity_date} ({c.days_since_activity}d ago)</span>
                          ) : (
                            <span className="text-slate-400 italic">No activity</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {c.is_stale ? (
                            <span className="badge-stale font-bold">Needs Re-engagement (≥30d)</span>
                          ) : (
                            <span className="badge-done">Active Engagement</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
