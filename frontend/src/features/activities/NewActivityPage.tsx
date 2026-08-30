import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm, useFieldArray, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { activitiesApi, usersApi, clientsApi } from '../../api/endpoints'
import type { User, Client } from '../../types'
import { useAuth } from '../../store/AuthContext'
import { UserSearchSelect } from '../../components/UserSearchSelect'
import { Plus, Trash2, ArrowLeft, Loader2, Phone, Users, MessageSquare, Calendar, Building2, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

const schema = z.object({
  type: z.enum(['call', 'meeting', 'discussion']),
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  activity_date: z.string().min(1, 'Date is required'),
  client_id: z.string().optional(),
  participant_ids: z.array(z.string()).default([]),
  action_items: z.array(z.object({
    title: z.string().min(1, 'Task title required'),
    assignee_ids: z.array(z.string()).min(1, 'At least one assignee required'),
    due_date: z.string().optional(),
    due_time: z.string().optional(),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
  })).default([]),
})

type FormData = z.infer<typeof schema>

export function NewActivityPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user } = useAuth()

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users', 'list'],
    queryFn: () => usersApi.list({ page_size: 100 }).then((r) => r.data),
  })

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['clients', 'list'],
    queryFn: () => clientsApi.list({ page_size: 100 }).then((r) => r.data),
  })

  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: 'call',
      activity_date: new Date().toISOString().split('T')[0],
      participant_ids: user?.id ? [user.id] : [],
      action_items: [],
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'action_items' })

  const mutation = useMutation({
    mutationFn: (data: FormData) => activitiesApi.create({
      ...data,
      client_id: data.client_id || undefined,
    }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['activities'] })
      toast.success('Activity logged successfully!')
      navigate(`/activities/${res.data.id}`)
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || 'Failed to create activity')
    },
  })

  const onSubmit = (data: FormData) => mutation.mutate(data)

  return (
    <div className="max-w-3xl mx-auto animate-fade-in space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/activities')} className="btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5" id="back-to-activities-btn">
          <ArrowLeft size={14} />
          <span>Back to Activities</span>
        </button>
        <div>

          <h1 className="text-xl font-bold text-slate-900">Log New Activity</h1>
          <p className="text-slate-500 text-xs">Record a call, meeting, or client discussion with action items</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Activity Details Card */}
        <div className="card space-y-5">
          <h2 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center gap-2">
            <span>Activity Overview</span>
          </h2>

          {/* Type Selector */}
          <div>
            <label className="label">Activity Type</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { type: 'call', label: 'Call', icon: Phone, color: 'text-sky-600' },
                { type: 'meeting', label: 'Meeting', icon: Users, color: 'text-purple-600' },
                { type: 'discussion', label: 'Discussion', icon: MessageSquare, color: 'text-teal-600' },
              ].map(({ type: t, label, icon: Icon, color }) => (
                <label key={t} className="cursor-pointer">
                  <input type="radio" value={t} {...register('type')} className="sr-only peer" />
                  <div className="flex items-center justify-center gap-2 p-3 rounded-lg border border-slate-200 hover:border-slate-300 transition-all peer-checked:border-navy-900 peer-checked:bg-navy-900/5 peer-checked:font-semibold text-sm text-slate-700">
                    <Icon size={16} className={color} />
                    <span>{label}</span>
                  </div>
                </label>
              ))}
            </div>
            {errors.type && <p className="text-rose-600 text-xs mt-1">{errors.type.message}</p>}
          </div>

          {/* Title */}
          <div>
            <label className="label">Title / Subject</label>
            <input
              {...register('title')}
              className="input"
              placeholder="e.g. Q3 Sales Review with Medtronic"
              id="activity-title"
            />
            {errors.title && <p className="text-rose-600 text-xs mt-1">{errors.title.message}</p>}
          </div>

          {/* Date and Client */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Date</label>
              <div className="relative">
                <input type="date" {...register('activity_date')} className="input" id="activity-date" />
              </div>
              {errors.activity_date && <p className="text-rose-600 text-xs mt-1">{errors.activity_date.message}</p>}
            </div>

            <div>
              <label className="label">Client / Account (Optional)</label>
              <select {...register('client_id')} className="select" id="activity-client">
                <option value="">No Client Linked</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.is_internal ? '(Internal Tooling)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="label">Notes / Summary</label>
            <textarea
              {...register('description')}
              className="input min-h-[90px] resize-y text-sm"
              placeholder="Key talking points, decisions made, client feedback..."
              id="activity-description"
            />
          </div>

          {/* Participants - Type Ahead Multi-Select */}
          <div>
            <Controller
              control={control}
              name="participant_ids"
              render={({ field }) => (
                <UserSearchSelect
                  users={users}
                  selectedIds={field.value}
                  onChange={field.onChange}
                  label="Participants (Search and select multiple)"
                  placeholder="Type employee name or email to add..."
                  id="activity-participants"
                />
              )}
            />
          </div>
        </div>

        {/* Action Items Card */}
        <div className="card space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-bold text-slate-900 text-sm">Action Items</h2>
              <p className="text-slate-500 text-xs">Assign follow-up tasks to one or more team members</p>
            </div>
            <button
              type="button"
              onClick={() => append({
                title: '',
                assignee_ids: user?.id ? [user.id] : [],
                due_date: new Date().toISOString().split('T')[0],
                due_time: '',
                priority: 'medium',
              })}
              className="btn-secondary text-xs py-1.5 px-3"
              id="add-action-item"
            >
              <Plus size={14} /> Add Task
            </button>
          </div>

          {fields.length === 0 && (
            <div className="text-center py-6 border-2 border-dashed border-slate-200 rounded-lg">
              <p className="text-slate-500 text-sm">No action items added yet.</p>
              <p className="text-slate-400 text-xs mt-0.5">Click "Add Task" above to attach follow-up action items.</p>
            </div>
          )}

          <div className="space-y-4">
            {fields.map((field, idx) => (
              <div key={field.id} className="p-4 bg-slate-50/80 border border-slate-200 rounded-xl space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">Task {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => remove(idx)}
                    className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                    title="Remove task"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div>
                  <input
                    {...register(`action_items.${idx}.title`)}
                    className="input"
                    placeholder="e.g. Send technical integration proposal"
                  />
                  {errors.action_items?.[idx]?.title && (
                    <p className="text-rose-600 text-xs mt-1">{errors.action_items[idx]?.title?.message}</p>
                  )}
                </div>

                {/* Assignees type-ahead search select (Multi-assignee support) */}
                <div>
                  <Controller
                    control={control}
                    name={`action_items.${idx}.assignee_ids`}
                    render={({ field }) => (
                      <UserSearchSelect
                        users={users}
                        selectedIds={field.value || []}
                        onChange={field.onChange}
                        label="Assignees"
                        placeholder="Search employee(s) to assign..."
                      />
                    )}
                  />
                  {errors.action_items?.[idx]?.assignee_ids && (
                    <p className="text-rose-600 text-xs mt-1">{errors.action_items[idx]?.assignee_ids?.message}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="label">Priority</label>
                    <select {...register(`action_items.${idx}.priority`)} className="select">
                      <option value="low">Low Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="high">High Priority</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Due Date</label>
                    <input type="date" {...register(`action_items.${idx}.due_date`)} className="input" />
                  </div>
                  <div>
                    <label className="label">Due Time (Optional)</label>
                    <input type="time" {...register(`action_items.${idx}.due_time`)} className="input" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary flex-1 justify-center py-2.5">
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary flex-1 justify-center py-2.5"
            id="submit-activity"
          >
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
            {isSubmitting ? 'Saving Activity...' : 'Log Activity'}
          </button>
        </div>
      </form>
    </div>
  )
}
