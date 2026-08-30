import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { actionItemsApi, usersApi } from '../../api/endpoints'
import type { ActionItem, Comment, User } from '../../types'
import { useAuth } from '../../store/AuthContext'
import { getTaskUrgency } from '../../utils/urgency'
import { UserSearchSelect } from '../../components/UserSearchSelect'
import { format, parseISO } from 'date-fns'
import {
  ArrowLeft, Send, Loader2, UserCheck, Clock, AlertTriangle,
  Calendar, CheckCircle2, MessageSquare, Tag, Shield, X
} from 'lucide-react'

import toast from 'react-hot-toast'

const statusOptions = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'done', label: 'Done' },
]

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [commentText, setCommentText] = useState('')
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<string[]>([])
  const [showReassign, setShowReassign] = useState(false)
  const [showBlockedModal, setShowBlockedModal] = useState(false)
  const [blockedReasonInput, setBlockedReasonInput] = useState('')
  const [pendingStatus, setPendingStatus] = useState<string | null>(null)

  const { data: task, isLoading } = useQuery<ActionItem>({
    queryKey: ['action-item', id],
    queryFn: () => actionItemsApi.get(id!).then((r) => r.data),
    enabled: !!id,
  })

  const { data: comments = [], isLoading: commLoading } = useQuery<Comment[]>({
    queryKey: ['comments', id],
    queryFn: () => actionItemsApi.getComments(id!).then((r) => r.data),
    enabled: !!id,
  })

  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ['users', 'list'],
    queryFn: () => usersApi.list({ page_size: 100 }).then((r) => r.data),
  })

  const updateStatus = useMutation({
    mutationFn: ({ status, blocked_reason }: { status: string; blocked_reason?: string }) =>
      actionItemsApi.updateStatus(id!, status, blocked_reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['action-item', id] })
      qc.invalidateQueries({ queryKey: ['action-items'] })
      setShowBlockedModal(false)
      toast.success('Status updated')
    },
    onError: () => toast.error('Failed to update status'),
  })

  const handleStatusChange = (newStatus: string) => {
    if (newStatus === 'blocked') {
      setPendingStatus('blocked')
      setBlockedReasonInput(task?.blocked_reason || '')
      setShowBlockedModal(true)
    } else {
      updateStatus.mutate({ status: newStatus })
    }
  }

  const addComment = useMutation({
    mutationFn: (text: string) => actionItemsApi.addComment(id!, text),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['comments', id] })
      setCommentText('')
      toast.success('Comment posted!')
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.detail || 'Failed to add comment')
    },
  })

  const reassign = useMutation({
    mutationFn: (assigneeIds: string[]) =>
      actionItemsApi.reassign(id!, { assignee_ids: assigneeIds }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['action-item', id] })
      qc.invalidateQueries({ queryKey: ['action-items'] })
      setShowReassign(false)
      toast.success('Task reassigned successfully!')
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to reassign'),
  })

  const isAssignee = task && (
    String(task.assigned_to) === String(user?.id) ||
    task.assignees?.some((a) => String(a.id) === String(user?.id))
  )
  const isCreator = task && String(task.assigned_by) === String(user?.id)
  const canReassign = user?.role === 'admin' || user?.role === 'manager' || isCreator
  const canUpdateStatus = isAssignee || user?.role !== 'employee'

  if (isLoading) return (
    <div className="flex justify-center py-20">
      <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!task) return <div className="text-center py-20 text-slate-500">Task not found.</div>

  const urgency = getTaskUrgency(task.due_date, task.due_time, task.status)
  const assignees = task.assignees && task.assignees.length > 0 ? task.assignees : (task.assignee ? [task.assignee] : [])

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      {/* Blocked Reason Modal */}
      {showBlockedModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md animate-fade-in overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-rose-50/50">
              <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
                <AlertTriangle size={18} />
                <span>Reason for Blocking Task</span>
              </div>
              <button onClick={() => setShowBlockedModal(false)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!blockedReasonInput.trim()) {
                  toast.error('Please enter a reason why this task is blocked')
                  return
                }
                updateStatus.mutate({ status: 'blocked', blocked_reason: blockedReasonInput.trim() })
              }}
              className="p-5 space-y-4"
            >
              <div>
                <p className="text-xs text-slate-600 mb-2">Please describe what is blocking this task:</p>
                <textarea
                  className="input text-xs min-h-[90px] resize-y"
                  placeholder="e.g. Waiting on legal review, Pending client sign-off, Blocked by upstream API..."
                  value={blockedReasonInput}
                  onChange={(e) => setBlockedReasonInput(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowBlockedModal(false)} className="btn-secondary text-xs py-1.5 px-3">
                  Cancel
                </button>
                <button type="submit" disabled={updateStatus.isPending} className="btn-danger text-xs py-1.5 px-4 font-semibold">
                  {updateStatus.isPending ? <Loader2 size={13} className="animate-spin" /> : null}
                  Confirm & Mark Blocked
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Top Breadcrumb */}
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/tasks')} className="btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5" id="back-to-tasks-btn">
          <ArrowLeft size={14} />
          <span>Back to Tasks</span>
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-slate-900 truncate">{task.title}</h1>
          <p className="text-xs text-slate-500">Action Item Details</p>
        </div>
      </div>

      {/* Prominent Urgency & Priority Banner */}
      <div className="card bg-gradient-to-r from-slate-50 via-white to-slate-50 border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Urgency Level</p>
              <div className="mt-1">
                <span className={`${urgency.pillClass} text-sm font-semibold px-3 py-1`}>
                  {urgency.isOverdue && <AlertTriangle size={14} className="inline mr-1" />}
                  {urgency.label}
                </span>
              </div>
            </div>

            <div className="border-l border-slate-200 pl-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Priority</p>
              <div className="mt-1">
                <span className={`badge badge-${task.priority} capitalize text-xs font-semibold`}>
                  {task.priority} Priority
                </span>
              </div>
            </div>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Status</p>
            {canUpdateStatus ? (
              <select
                value={task.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="select text-xs font-semibold py-1.5 px-3 min-w-32"
                disabled={updateStatus.isPending}
                id="task-status-select"
              >
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : (
              <span className={`badge badge-${task.status} capitalize text-xs`}>
                {task.status.replace('_', ' ')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Blocked Reason Callout Banner */}
      {(task.status === 'blocked' || task.blocked_reason) && (
        <div className="card bg-rose-50/80 border-rose-200 p-4 space-y-1 text-slate-800 animate-fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-rose-700 font-bold text-xs uppercase tracking-wider">
              <AlertTriangle size={16} />
              <span>Task Blocked Reason</span>
            </div>
            {canUpdateStatus && (
              <button
                onClick={() => {
                  setBlockedReasonInput(task.blocked_reason || '')
                  setShowBlockedModal(true)
                }}
                className="text-[11px] font-semibold text-rose-700 hover:text-rose-900 underline"
              >
                Edit Reason
              </button>
            )}
          </div>
          <p className="text-sm font-semibold text-rose-950 pl-6 leading-relaxed">
            {task.blocked_reason || 'No specific blocked reason recorded.'}
          </p>
        </div>
      )}


      {/* Main Task Information */}
      <div className="card space-y-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
          Task Specifications
        </h2>

        {task.description && (
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-1">Description / Deliverables</p>
            <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-200">
              {task.description}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          {/* Assignees */}
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-1.5">Assigned To</p>
            {assignees.length === 0 ? (
              <p className="text-xs text-slate-400">Unassigned</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {assignees.map((u) => (
                  <div key={u.id} className="flex items-center gap-2 px-3 py-1 bg-slate-100 rounded-full border border-slate-200">
                    <div className="w-5 h-5 rounded-full bg-navy-900 text-white flex items-center justify-center text-[9px] font-bold">
                      {u.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-xs font-medium text-slate-800">{u.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Due date and time */}
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-1.5">Due Date & Time</p>
            <div className="flex items-center gap-2 text-slate-700 text-xs font-medium">
              <Calendar size={14} className="text-slate-400" />
              <span>{task.due_date ? format(parseISO(task.due_date), 'MMMM d, yyyy') : 'No date set'}</span>
              {task.due_time && (
                <span className="flex items-center gap-1 text-slate-500 ml-1">
                  <Clock size={12} />
                  {task.due_time}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Reassign action with type-ahead multi-select */}
        {canReassign && (
          <div className="pt-3 border-t border-slate-100">
            <button
              onClick={() => {
                setSelectedAssigneeIds(assignees.map((a) => a.id))
                setShowReassign(!showReassign)
              }}
              className="btn-secondary text-xs py-1.5 px-3"
              id="reassign-btn"
            >
              <UserCheck size={14} /> Reassign Task
            </button>

            {showReassign && (
              <div className="mt-3 p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <UserSearchSelect
                  users={allUsers}
                  selectedIds={selectedAssigneeIds}
                  onChange={setSelectedAssigneeIds}
                  label="Select new assignee(s)"
                  placeholder="Type to search employees..."
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReassign(false)}
                    className="btn-secondary text-xs py-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => reassign.mutate(selectedAssigneeIds)}
                    disabled={selectedAssigneeIds.length === 0 || reassign.isPending}
                    className="btn-primary text-xs py-1"
                  >
                    {reassign.isPending ? <Loader2 size={13} className="animate-spin" /> : 'Confirm Assignment'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Comments Section (Bug #6 fix verified) */}
      <div className="card space-y-4">
        <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <MessageSquare size={16} className="text-slate-500" />
          Comments & Updates ({comments.length})
        </h2>

        <div className="space-y-3">
          {commLoading ? (
            <div className="flex justify-center py-4">
              <div className="w-5 h-5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : comments.length === 0 ? (
            <p className="text-slate-400 text-xs text-center py-4 border border-dashed border-slate-200 rounded-lg">
              No comments yet. Post an update or note below.
            </p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex items-start gap-3 p-3 bg-slate-50/80 border border-slate-200 rounded-xl">
                <div className="w-7 h-7 rounded-full bg-navy-900 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {c.user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{c.user?.name || 'Unknown User'}</span>
                    {c.created_at && (
                      <span className="text-[11px] text-slate-400">
                        {format(new Date(c.created_at), 'MMM d, h:mm a')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 mt-1 leading-relaxed whitespace-pre-wrap">{c.comment}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add comment form */}
        <div className="pt-3 border-t border-slate-100 flex gap-2">
          <textarea
            className="input flex-1 text-xs min-h-[60px] resize-y"
            placeholder="Write a comment or status update..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            id="comment-input"
          />
          <button
            onClick={() => commentText.trim() && addComment.mutate(commentText.trim())}
            disabled={!commentText.trim() || addComment.isPending}
            className="btn-primary self-end py-2 px-3 text-xs"
            id="submit-comment"
          >
            {addComment.isPending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          </button>
        </div>
      </div>
    </div>
  )
}
