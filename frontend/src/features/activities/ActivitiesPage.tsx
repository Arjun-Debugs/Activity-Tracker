import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { activitiesApi } from '../../api/endpoints'
import type { Activity } from '../../types'
import { format, parseISO } from 'date-fns'
import { Plus, Search, Calendar, Phone, Users, MessageSquare, ChevronRight } from 'lucide-react'
import { useAuth } from '../../store/AuthContext'

const typeConfig: Record<string, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  call: { icon: <Phone size={14} />, color: 'text-sky-700', bg: 'bg-sky-50 border-sky-200', label: 'Call' },
  meeting: { icon: <Users size={14} />, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200', label: 'Meeting' },
  discussion: { icon: <MessageSquare size={14} />, color: 'text-teal-700', bg: 'bg-teal-50 border-teal-200', label: 'Discussion' },
}

export function ActivitiesPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [scope, setScope] = useState<'mine' | 'team' | 'all'>('mine')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')

  const { data: activities = [], isLoading } = useQuery<Activity[]>({
    queryKey: ['activities', scope, type],
    queryFn: () => activitiesApi.list({ scope, type: type || undefined, page_size: 50 }).then((r) => r.data),
  })

  const filtered = activities.filter((a) =>
    a.title.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-5 animate-fade-in max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Activities</h1>
          <p className="text-slate-500 text-xs">Logged calls, meetings, and client discussions</p>
        </div>
        <button onClick={() => navigate('/activities/new')} className="btn-primary" id="new-activity-btn">
          <Plus size={16} /> Log Activity
        </button>
      </div>

      {/* Filters */}
      <div className="card p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9 text-xs"
              placeholder="Search activities by title or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="activity-search"
            />
          </div>

          <select className="select w-auto text-xs py-1.5" value={type} onChange={(e) => setType(e.target.value)} id="activity-type-filter">
            <option value="">All Types</option>
            <option value="call">Call</option>
            <option value="meeting">Meeting</option>
            <option value="discussion">Discussion</option>
          </select>

          {(user?.role === 'manager' || user?.role === 'admin') && (
            <div className="flex rounded-lg border border-slate-200 overflow-hidden bg-slate-100 p-0.5">
              {(['mine', 'team', ...(user.role === 'admin' ? ['all'] : [])] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setScope(s as any)}
                  className={`px-3 py-1 text-xs font-semibold capitalize rounded-md transition-colors ${
                    scope === s ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s === 'mine' ? 'My Activities' : s === 'team' ? 'Team' : 'All Org'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Activity list */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12">
          <Calendar size={36} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-600 font-medium text-sm">No activities found</p>
          <button onClick={() => navigate('/activities/new')} className="btn-secondary text-xs mt-3 mx-auto">
            <Plus size={14} /> Log your first activity
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((activity) => {
            const cfg = typeConfig[activity.type] || typeConfig.call
            return (
              <div
                key={activity.id}
                onClick={() => navigate(`/activities/${activity.id}`)}
                className="card p-4 cursor-pointer hover:border-navy-900/30 transition-all group flex items-center gap-4"
                id={`activity-${activity.id}`}
              >
                <div className={`p-2.5 rounded-lg border ${cfg.bg} ${cfg.color} flex-shrink-0`}>
                  {cfg.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 group-hover:text-navy-900 transition-colors truncate text-sm">
                    {activity.title}
                  </p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Calendar size={11} className="text-slate-400" />
                      {format(parseISO(activity.activity_date), 'MMM d, yyyy')}
                    </span>
                    {activity.participants.length > 0 && (
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Users size={11} className="text-slate-400" />
                        {activity.participants.length} participant{activity.participants.length !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.bg} ${cfg.color} capitalize`}>
                  {cfg.label}
                </span>
                <ChevronRight size={16} className="text-slate-400 group-hover:text-slate-600 transition-colors flex-shrink-0" />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
