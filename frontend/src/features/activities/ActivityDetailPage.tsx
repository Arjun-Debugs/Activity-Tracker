import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { activitiesApi, usersApi } from '../../api/endpoints'
import type { Activity, ActionItem, User } from '../../types'
import { useAuth } from '../../store/AuthContext'
import { UserSearchSelect } from '../../components/UserSearchSelect'
import { getTaskUrgency } from '../../utils/urgency'
import { format, parseISO } from 'date-fns'
import {
  ArrowLeft, Calendar, Users, Phone, MessageSquare, Plus,
  X, Loader2, Clock, Building2, CheckCircle2, Edit2
} from 'lucide-react'
import toast from 'react-hot-toast'

const typeConfig: Record<string, { icon: React.ReactNode; label: string; color: string; bg: string }> = {
  call: { icon: <Phone size={16} />, label: 'Call', color: 'text-sky-700', bg: 'bg-sky-50 border-sky-200' },
  meeting: { icon: <Users size={16} />, label: 'Meeting', color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
  discussion: { icon: <MessageSquare size={16} />, label: 'Discussion', color: 'text-teal-700', bg: 'bg-teal-50 border-teal-200' },
}

function EditActivityModal({ activity, allUsers, onClose }: { activity: Activity; allUsers: User[]; onClose: () => void }) {
  const qc = useQueryClient()
  const [title, setTitle] = useState(activity.title)
  const [description, setDescription] = useState(activity.description || '')
  const [type, setType] = useState(activity.type)
  const [activityDate, setActivityDate] = useState(activity.activity_date)
  const [participantIds, setParticipantIds] = useState<string[]>(activity.participants.map(p => p.id))

  const updateMutation = useMutation({
    mutationFn: (data: object) => activitiesApi.update(activity.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['activity', activity.id] })
      qc.invalidateQueries({ queryKey: ['activities'] })
      toast.success('Activity updated successfully!')
      onClose()
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.detail || 'Failed to update activity')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('Title is required')
      return
    }
    updateMutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      type,
      activity_date: activityDate,
      participant_ids: participantIds,
    })
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg animate-fade-in overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
          <h2 className="font-bold text-slate-900 text-sm">Edit Activity Details & Participants</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="label">Activity Title</label>
            <input
              type="text"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Activity title..."
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Type</label>
              <select className="select" value={type} onChange={(e: any) => setType(e.target.value)}>
                <option value="call">Call</option>
                <option value="meeting">Meeting</option>
                <option value="discussion">Discussion</option>
              </select>
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                className="input"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label">Summary / Notes</label>
            <textarea
              className="input min-h-[90px] resize-y text-xs"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Activity notes and outcomes..."
            />
          </div>

          <div>
            <UserSearchSelect
              users={allUsers}
              selectedIds={participantIds}
              onChange={setParticipantIds}
              label="Participants"
              placeholder="Add or remove participants..."
            />
          </div>

          <div className="flex gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="btn-primary flex-1 justify-center"
              id="submit-edit-activity"
            >
              {updateMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : null}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ActivityDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const qc = useQueryClient()

  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [taskAssigneeIds, setTaskAssigneeIds] = useState<string[]>(user?.id ? [user.id] : [])
  const [taskDueDate, setTaskDueDate] = useState(new Date().toISOString().split('T')[0])
  const [taskDueTime, setTaskDueTime] = useState('')
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium')

  const { data: activity, isLoading: actLoading } = useQuery<Activity>({
    queryKey: ['activity', id],
    queryFn: () => activitiesApi.get(id!).then((r) => r.data),
    enabled: !!id,
  })

  const { data: actionItems = [], isLoading: aiLoading } = useQuery<ActionItem[]>({
    queryKey: ['activity-action-items', id],
    queryFn: () => activitiesApi.getActionItems(id!).then((r) => r.data),
    enabled: !!id,
  })

  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ['users', 'list'],
    queryFn: () => usersApi.list({ page_size: 100 }).then((r) => r.data),
  })

  const addActionItemMutation = useMutation({
    mutationFn: (data: object) => activitiesApi.createActionItem(id!, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['activity-action-items', id] })
      qc.invalidateQueries({ queryKey: ['action-items'] })
      toast.success('Action item created!')
      setShowAddModal(false)
      setTaskTitle('')
      setTaskDescription('')
      setTaskDueTime('')
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.detail || 'Failed to add action item')
    },
  })

  if (actLoading) return (
    <div className="flex justify-center py-20">
      <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!activity) return (
    <div className="text-center py-20 text-slate-500">Activity not found.</div>
  )

  const cfg = typeConfig[activity.type] || typeConfig.call
  const isParticipant = activity.participants.some((p) => String(p.id) === String(user?.id))
  const isCreator = String(activity.created_by) === String(user?.id)
  const canEditActivity = isCreator || isParticipant || user?.role === 'admin' || user?.role === 'manager'
  const canAddActionItem = canEditActivity


  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskTitle.trim()) {
      toast.error('Task title is required')
      return
    }
    if (taskAssigneeIds.length === 0) {
      toast.error('Please assign to at least one person')
      return
    }
    addActionItemMutation.mutate({
      title: taskTitle.trim(),
      description: taskDescription.trim() || undefined,
      assignee_ids: taskAssigneeIds,
      due_date: taskDueDate || undefined,
      due_time: taskDueTime || undefined,
      priority: taskPriority,
    })
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      {/* Edit Activity Modal */}
      {showEditModal && (
        <EditActivityModal
          activity={activity}
          allUsers={allUsers}
          onClose={() => setShowEditModal(false)}
        />
      )}

      {/* Modal for adding action item */}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg animate-fade-in overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
              <h2 className="font-bold text-slate-900 text-sm">Add Action Item to Activity</h2>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="p-5 space-y-4">
              <div>
                <label className="label">Task Title</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Redline SLA terms in contract"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label className="label">Notes / Description (Optional)</label>
                <textarea
                  className="input min-h-[70px] resize-none text-sm"
                  placeholder="Additional context or deliverables..."
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                />
              </div>

              <div>
                <UserSearchSelect
                  users={allUsers}
                  selectedIds={taskAssigneeIds}
                  onChange={setTaskAssigneeIds}
                  label="Assignees"
                  placeholder="Search and select assignee(s)..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="label">Priority</label>
                  <select
                    className="select"
                    value={taskPriority}
                    onChange={(e: any) => setTaskPriority(e.target.value)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="label">Due Date</label>
                  <input
                    type="date"
                    className="input"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Due Time (Opt)</label>
                  <input
                    type="time"
                    className="input"
                    value={taskDueTime}
                    onChange={(e) => setTaskDueTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary flex-1 justify-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addActionItemMutation.isPending}
                  className="btn-primary flex-1 justify-center"
                >
                  {addActionItemMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  Add Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Top Breadcrumb & Title */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => navigate('/activities')} className="btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5" id="back-to-activities-btn">
            <ArrowLeft size={14} />
            <span>Back to Activities</span>
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider border ${cfg.bg} ${cfg.color}`}>
                {cfg.label}
              </span>
              <span className="text-slate-400 text-xs flex items-center gap-1">
                <Calendar size={12} />
                {format(parseISO(activity.activity_date), 'MMMM d, yyyy')}
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 truncate mt-1">{activity.title}</h1>
          </div>
        </div>

        {canEditActivity && (
          <button
            onClick={() => setShowEditModal(true)}
            className="btn-secondary text-xs py-1.5 px-3 flex-shrink-0 flex items-center gap-1.5"
            id="edit-activity-btn"
            title="Edit Activity Details & Participants"
          >
            <Edit2 size={13} />
            <span className="hidden sm:inline">Edit Activity</span>
          </button>
        )}
      </div>


      {/* Activity Summary Card */}
      {activity.description && (
        <div className="card space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Summary & Notes</h2>
          <p className="text-slate-800 text-sm leading-relaxed whitespace-pre-wrap">{activity.description}</p>
        </div>
      )}

      {/* Participants */}
      <div className="card space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Users size={14} className="text-slate-400" />
          Participants ({activity.participants.length})
        </h2>
        {activity.participants.length === 0 ? (
          <p className="text-xs text-slate-500">No participants recorded.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activity.participants.map((p) => (
              <div key={p.id} className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-full">
                <div className="w-5 h-5 rounded-full bg-navy-900 text-white flex items-center justify-center text-[10px] font-bold">
                  {p.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-medium text-slate-800">{p.name}</span>
                <span className="text-[10px] text-slate-400">({p.role})</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Items List & Add Button */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-bold text-slate-900 text-sm">Action Items ({actionItems.length})</h2>
            <p className="text-xs text-slate-500">Tasks resulting from this activity</p>
          </div>
          {canAddActionItem && (
            <button
              onClick={() => setShowAddModal(true)}
              className="btn-primary text-xs py-1.5 px-3"
              id="add-action-item-btn"
            >
              <Plus size={13} /> Add Task
            </button>
          )}
        </div>

        {aiLoading ? (
          <div className="flex justify-center py-6">
            <div className="w-6 h-6 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : actionItems.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-200 rounded-lg">
            <p className="text-slate-500 text-sm">No action items for this activity.</p>
            {canAddActionItem && (
              <button
                onClick={() => setShowAddModal(true)}
                className="btn-secondary text-xs mt-2 mx-auto"
              >
                <Plus size={13} /> Add first action item
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {actionItems.map((item) => {
              const urgency = getTaskUrgency(item.due_date, item.due_time, item.status)
              const assignees = item.assignees && item.assignees.length > 0 ? item.assignees : (item.assignee ? [item.assignee] : [])

              return (
                <div
                  key={item.id}
                  onClick={() => navigate(`/tasks/${item.id}`)}
                  className="flex items-start justify-between gap-3 p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl cursor-pointer hover:border-navy-800/40 hover:bg-slate-50 transition-all group"
                >
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-sm font-semibold text-slate-800 group-hover:text-navy-900 transition-colors">
                      {item.title}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`badge badge-${item.status}`}>
                        {item.status.replace('_', ' ')}
                      </span>
                      <span className={`badge badge-${item.priority} capitalize`}>
                        {item.priority}
                      </span>
                      <span className={urgency.pillClass}>
                        {urgency.label}
                      </span>
                    </div>
                  </div>

                  {/* Assignees Avatars */}
                  <div className="flex items-center -space-x-1.5 flex-shrink-0 pt-0.5">
                    {assignees.map((assignee) => (
                      <div
                        key={assignee.id}
                        title={assignee.name}
                        className="w-7 h-7 rounded-full bg-navy-900 text-white border-2 border-white flex items-center justify-center text-[10px] font-bold shadow-2xs"
                      >
                        {assignee.name.charAt(0).toUpperCase()}
                      </div>
                    ))}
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
