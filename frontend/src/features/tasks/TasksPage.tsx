import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { actionItemsApi } from '../../api/endpoints'
import type { ActionItem } from '../../types'
import { getTaskUrgency } from '../../utils/urgency'
import { format, parseISO } from 'date-fns'
import {
  LayoutGrid, List, ChevronRight, Clock, AlertTriangle, CheckCircle2,
  Filter, Search, GripVertical
} from 'lucide-react'
import toast from 'react-hot-toast'

import {
  DndContext,
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor,
  useDroppable,
  useDraggable,
  DragEndEvent,
  DragStartEvent,
} from '@dnd-kit/core'

const COLUMNS: { key: ActionItem['status']; label: string; dot: string; bg: string; border: string }[] = [
  { key: 'todo', label: 'To Do', dot: 'bg-slate-400', bg: 'bg-slate-50', border: 'border-slate-200' },
  { key: 'in_progress', label: 'In Progress', dot: 'bg-amber-500', bg: 'bg-amber-50/40', border: 'border-amber-200/80' },
  { key: 'blocked', label: 'Blocked', dot: 'bg-rose-500', bg: 'bg-rose-50/40', border: 'border-rose-200/80' },
  { key: 'done', label: 'Done', dot: 'bg-emerald-500', bg: 'bg-emerald-50/40', border: 'border-emerald-200/80' },
]

const priorityBadge: Record<string, string> = {
  high: 'badge-high',
  medium: 'badge-medium',
  low: 'badge-low',
}

function DraggableCard({ task, onClick }: { task: ActionItem; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
  })

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined

  const urgency = getTaskUrgency(task.due_date, task.due_time, task.status)
  const assignees = task.assignees && task.assignees.length > 0 ? task.assignees : (task.assignee ? [task.assignee] : [])

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs hover:shadow-sm hover:border-slate-300 transition-all duration-150 group cursor-pointer ${
        isDragging ? 'opacity-30' : ''
      }`}
      id={`task-card-${task.id}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800 group-hover:text-navy-900 leading-snug">
          {task.title}
        </p>
        <button
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="text-slate-300 hover:text-slate-600 p-0.5 rounded cursor-grab active:cursor-grabbing flex-shrink-0"
          title="Drag to change status"
        >
          <GripVertical size={14} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
        <span className={`${priorityBadge[task.priority]} capitalize text-[10px]`}>
          {task.priority}
        </span>
        <span className={`${urgency.pillClass} text-[10px]`}>
          {urgency.label}
        </span>
      </div>

      {/* Blocked Reason Note on Card */}
      {(task.status === 'blocked' || task.blocked_reason) && (
        <div className="mt-2.5 p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-start gap-1.5 leading-snug">
          <AlertTriangle size={13} className="text-rose-600 flex-shrink-0 mt-0.5" />
          <span className="font-semibold">{task.blocked_reason || 'Blocked — reason unspecified'}</span>
        </div>
      )}

      {/* Assignees */}
      {assignees.length > 0 && (
        <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100">
          <div className="flex items-center -space-x-1">
            {assignees.map((u) => (
              <div
                key={u.id}
                title={u.name}
                className="w-5 h-5 rounded-full bg-navy-900 text-white border-2 border-white flex items-center justify-center text-[9px] font-bold"
              >
                {u.name.charAt(0).toUpperCase()}
              </div>
            ))}
          </div>
          <span className="text-[11px] text-slate-400 truncate max-w-[120px]">
            {assignees.map((u) => u.name.split(' ')[0]).join(', ')}
          </span>
        </div>
      )}
    </div>
  )
}

function DroppableColumn({
  col,
  tasks,
  onCardClick,
}: {
  col: typeof COLUMNS[0]
  tasks: ActionItem[]
  onCardClick: (id: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: col.key,
  })

  return (
    <div
      ref={setNodeRef}
      className={`rounded-2xl border ${col.border} ${col.bg} flex flex-col h-fit transition-colors duration-150 ${
        isOver ? 'ring-2 ring-navy-900/30 bg-slate-100' : ''
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/70 bg-white/60 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">{col.label}</h3>
        </div>
        <span className="text-xs font-semibold text-slate-500 bg-white border border-slate-200 rounded-full px-2 py-0.5">
          {tasks.length}
        </span>
      </div>

      {/* Cards Area — Grows to fit cards, compact when 0 tasks */}
      <div className="p-3 space-y-2.5">
        {tasks.length === 0 ? (
          <div className="py-6 text-center text-slate-400 text-xs border border-dashed border-slate-200/80 rounded-xl bg-white/40">
            Drag tasks here
          </div>
        ) : (
          tasks.map((task) => (
            <DraggableCard
              key={task.id}
              task={task}
              onClick={() => onCardClick(task.id)}
            />
          ))
        )}
      </div>
    </div>
  )
}

export function TasksPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const qc = useQueryClient()
  const [view, setView] = useState<'kanban' | 'list'>('kanban')

  const [assignedToMe, setAssignedToMe] = useState(() => searchParams.get('scope') === 'mine' || searchParams.get('assigned_to_me') === 'true')
  const [priority, setPriority] = useState(() => searchParams.get('priority') || '')
  const [overdueOnly, setOverdueOnly] = useState(() => searchParams.get('overdue') === 'true')
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '')
  const [search, setSearch] = useState('')
  const [activeTask, setActiveTask] = useState<ActionItem | null>(null)

  // Blocked reason prompt state
  const [pendingBlockedTask, setPendingBlockedTask] = useState<{ id: string; currentTask: ActionItem } | null>(null)
  const [blockedReasonInput, setBlockedReasonInput] = useState('')

  const { data: serverTasks = [], isLoading } = useQuery<ActionItem[]>({
    queryKey: ['action-items', assignedToMe, priority, overdueOnly, statusFilter],
    queryFn: () =>
      actionItemsApi.list({
        assigned_to_me: assignedToMe,
        priority: priority || undefined,
        status: statusFilter || undefined,
        overdue: overdueOnly,
        page_size: 100,
      }).then((r) => r.data),
  })

  // Local optimistic state
  const [localTasks, setLocalTasks] = useState<ActionItem[] | null>(null)
  const tasks = localTasks ?? serverTasks

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [tasks, search])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  )

  const updateStatus = useMutation({
    mutationFn: ({ id, status, blocked_reason }: { id: string; status: string; blocked_reason?: string }) =>
      actionItemsApi.updateStatus(id, status, blocked_reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['action-items'] })
      setLocalTasks(null)
      toast.success('Task status updated!')
    },
    onError: (e: any) => {
      setLocalTasks(null)
      toast.error(e?.response?.data?.detail || 'Failed to update status')
    },
  })

  const handleDragStart = (event: DragStartEvent) => {
    const task = (event.active.data.current as any)?.task
    if (task) setActiveTask(task)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveTask(null)

    if (!over) return

    const taskId = String(active.id)
    const targetStatus = String(over.id) as ActionItem['status']

    const currentTask = tasks.find((t) => t.id === taskId)
    if (!currentTask || currentTask.status === targetStatus) return

    if (targetStatus === 'blocked') {
      setPendingBlockedTask({ id: taskId, currentTask })
      setBlockedReasonInput(currentTask.blocked_reason || '')
      return
    }

    // Optimistic UI update
    const updated = tasks.map((t) =>
      t.id === taskId ? { ...t, status: targetStatus, blocked_reason: undefined } : t
    )
    setLocalTasks(updated)

    // Send API update
    updateStatus.mutate({ id: taskId, status: targetStatus })
  }


  return (
    <div className="space-y-5 animate-fade-in max-w-7xl mx-auto flex flex-col h-full">
      {/* Modal Prompt when moving task to Blocked status */}
      {pendingBlockedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md animate-fade-in overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-rose-50/50">
              <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
                <AlertTriangle size={18} />
                <span>Reason for Blocking Task</span>
              </div>
              <button onClick={() => setPendingBlockedTask(null)} className="text-slate-400 hover:text-slate-700">
                <AlertTriangle size={0} className="hidden" />
                <span className="text-lg font-bold">&times;</span>
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!blockedReasonInput.trim()) {
                  toast.error('Please specify why this task is blocked')
                  return
                }
                const taskId = pendingBlockedTask.id
                setPendingBlockedTask(null)
                const updated = tasks.map((t) =>
                  t.id === taskId ? { ...t, status: 'blocked' as const, blocked_reason: blockedReasonInput.trim() } : t
                )
                setLocalTasks(updated)
                updateStatus.mutate({ id: taskId, status: 'blocked', blocked_reason: blockedReasonInput.trim() })
              }}
              className="p-5 space-y-4"
            >
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1">
                  Task: <span className="text-slate-900 font-bold">{pendingBlockedTask.currentTask.title}</span>
                </p>
                <p className="text-xs text-slate-500 mb-3">
                  Describe what is currently preventing this task from moving forward:
                </p>
                <textarea
                  className="input text-xs min-h-[90px] resize-y"
                  placeholder="e.g. Waiting on legal review, Pending client sign-off, Blocked by upstream API..."
                  value={blockedReasonInput}
                  onChange={(e) => setBlockedReasonInput(e.target.value)}
                  autoFocus
                  id="blocked-reason-input"
                />
              </div>
              <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPendingBlockedTask(null)}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-danger text-xs py-1.5 px-4 font-semibold"
                  id="confirm-block-btn"
                >
                  Confirm & Mark Blocked
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">

        <div>
          <h1 className="text-xl font-bold text-slate-900">Task Board</h1>
          <p className="text-slate-500 text-xs">Track and manage action items across teams (drag & drop between columns)</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 overflow-hidden bg-slate-100 p-0.5">
            <button
              onClick={() => setView('kanban')}
              className={`p-1.5 rounded-md transition-colors ${view === 'kanban' ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              title="Kanban View"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              onClick={() => setView('list')}
              className={`p-1.5 rounded-md transition-colors ${view === 'list' ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              title="List View"
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="card p-3 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAssignedToMe(!assignedToMe)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-all ${
              assignedToMe
                ? 'border-navy-900 bg-navy-900 text-white shadow-2xs'
                : 'border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            My Tasks
          </button>
          <button
            onClick={() => setOverdueOnly(!overdueOnly)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-all ${
              overdueOnly
                ? 'border-rose-300 bg-rose-50 text-rose-700 shadow-2xs'
                : 'border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Overdue Only
          </button>
          {(['high', 'medium', 'low'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPriority(priority === p ? '' : p)}
              className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-all capitalize ${
                priority === p
                  ? 'border-amber-400 bg-amber-50 text-amber-900 shadow-2xs'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p} Priority
            </button>
          ))}
        </div>

        <div className="relative min-w-44">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-8 py-1 text-xs"
            placeholder="Filter tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Main Board Area */}
      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : view === 'kanban' ? (
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 flex-1 min-h-0">
            {COLUMNS.map((col) => (
              <DroppableColumn
                key={col.key}
                col={col}
                tasks={filteredTasks.filter((t) => t.status === col.key)}
                onCardClick={(id) => navigate(`/tasks/${id}`)}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask ? (
              <div className="bg-white border-2 border-navy-900 rounded-xl p-3.5 shadow-xl w-72 rotate-2 opacity-95">
                <p className="text-sm font-semibold text-slate-900">{activeTask.title}</p>
                <div className="flex gap-1.5 mt-2">
                  <span className="badge badge-medium text-[10px]">{activeTask.priority}</span>
                </div>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        /* List View Fallback */
        <div className="space-y-2">
          {filteredTasks.length === 0 ? (
            <div className="card text-center py-12 text-slate-400 text-sm">No tasks found.</div>
          ) : (
            filteredTasks.map((task) => {
              const urgency = getTaskUrgency(task.due_date, task.due_time, task.status)
              const assignees = task.assignees && task.assignees.length > 0 ? task.assignees : (task.assignee ? [task.assignee] : [])

              return (
                <div
                  key={task.id}
                  className="card p-3.5 flex items-center justify-between gap-4 cursor-pointer hover:border-slate-400 transition-all group"
                  onClick={() => navigate(`/tasks/${task.id}`)}
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-slate-800 group-hover:text-navy-900 truncate">
                      {task.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`badge ${priorityBadge[task.priority]} capitalize text-[10px]`}>
                        {task.priority}
                      </span>
                      <span className={`${urgency.pillClass} text-[10px]`}>
                        {urgency.label}
                      </span>
                    </div>
                  </div>

                  {/* Assignees */}
                  <div className="flex items-center -space-x-1 flex-shrink-0">
                    {assignees.map((u) => (
                      <div
                        key={u.id}
                        title={u.name}
                        className="w-6 h-6 rounded-full bg-navy-900 text-white border-2 border-white flex items-center justify-center text-[10px] font-bold"
                      >
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                    ))}
                  </div>

                  {/* Status Dropdown */}
                  <select
                    value={task.status}
                    onChange={(e) => {
                      e.stopPropagation()
                      updateStatus.mutate({ id: task.id, status: e.target.value })
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="select w-auto text-xs py-1 font-medium"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="blocked">Blocked</option>
                    <option value="done">Done</option>
                  </select>

                  <ChevronRight size={16} className="text-slate-400 group-hover:text-slate-700 flex-shrink-0" />
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
