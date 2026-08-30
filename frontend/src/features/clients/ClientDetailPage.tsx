import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { clientsApi } from '../../api/endpoints'
import type { Client, Activity } from '../../types'
import { format, parseISO } from 'date-fns'
import { ArrowLeft, Building2, Calendar, Phone, Users, MessageSquare, ChevronRight, Mail, User as UserIcon, Plus } from 'lucide-react'

const typeIcon: Record<string, { icon: React.ReactNode; label: string; color: string; bg: string }> = {
  call: { icon: <Phone size={14} />, label: 'Call', color: 'text-sky-700', bg: 'bg-sky-50 border-sky-200' },
  meeting: { icon: <Users size={14} />, label: 'Meeting', color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
  discussion: { icon: <MessageSquare size={14} />, label: 'Discussion', color: 'text-teal-700', bg: 'bg-teal-50 border-teal-200' },
}

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: client, isLoading: clientLoading } = useQuery<Client>({
    queryKey: ['client', id],
    queryFn: () => clientsApi.get(id!).then((r) => r.data),
    enabled: !!id,
  })

  const { data: activities = [], isLoading: actLoading } = useQuery<Activity[]>({
    queryKey: ['client-activities', id],
    queryFn: () => clientsApi.getActivities(id!).then((r) => r.data),
    enabled: !!id,
  })

  if (clientLoading) return (
    <div className="flex justify-center py-20">
      <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!client) return <div className="text-center py-20 text-slate-500">Client not found.</div>

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/clients')} className="btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5" id="back-to-clients-btn">
          <ArrowLeft size={14} />
          <span>Back to Clients</span>
        </button>
        <div className="flex-1 min-w-0">

          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900 truncate">{client.name}</h1>
            {client.is_internal ? (
              <span className="badge-internal">Internal Account</span>
            ) : client.industry ? (
              <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {client.industry}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">Account Overview & Activity History</p>
        </div>
      </div>

      {/* Primary Contact Info (Only for External) */}
      {!client.is_internal && (
        <div className="card space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Primary Contact</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-medium">
            <div className="flex items-center gap-2 text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <UserIcon size={15} className="text-slate-400" />
              <span>{client.primary_contact_name || 'No contact name specified'}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <Mail size={15} className="text-slate-400" />
              <span>{client.primary_contact_email || 'No email specified'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Activity History */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-bold text-slate-900 text-sm">Activity History ({activities.length})</h2>
            <p className="text-xs text-slate-500">Logged interactions with this account</p>
          </div>
          <button
            onClick={() => navigate('/activities/new')}
            className="btn-primary text-xs py-1.5 px-3"
          >
            <Plus size={13} /> Log Activity
          </button>
        </div>

        {actLoading ? (
          <div className="flex justify-center py-6">
            <div className="w-6 h-6 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : activities.length === 0 ? (
          <p className="text-slate-400 text-xs text-center py-8 border border-dashed border-slate-200 rounded-lg">
            No activities logged for this client yet.
          </p>
        ) : (
          <div className="space-y-2">
            {activities.map((act) => {
              const cfg = typeIcon[act.type] || typeIcon.call
              return (
                <div
                  key={act.id}
                  onClick={() => navigate(`/activities/${act.id}`)}
                  className="flex items-center justify-between p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl cursor-pointer hover:border-navy-900/30 hover:bg-slate-50 transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`p-2 rounded-lg border ${cfg.bg} ${cfg.color} flex-shrink-0`}>
                      {cfg.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 group-hover:text-navy-900 truncate">
                        {act.title}
                      </p>
                      <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <Calendar size={11} />
                        {format(parseISO(act.activity_date), 'MMM d, yyyy')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.bg} ${cfg.color} capitalize`}>
                      {cfg.label}
                    </span>
                    <ChevronRight size={16} className="text-slate-400 group-hover:text-slate-600" />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
