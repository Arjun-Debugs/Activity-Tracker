import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { usersApi, teamsApi } from '../../api/endpoints'
import type { User, Team } from '../../types'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Users, X, Loader2, UserX, Shield, Edit2, Check } from 'lucide-react'
import toast from 'react-hot-toast'

const createSchema = z.object({
  name: z.string().min(1, 'Name required'),
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Min 8 chars, 1 uppercase, 1 lowercase, 1 number'),
  role: z.enum(['employee', 'manager', 'admin']),
  team_id: z.string().optional(),
})

const editSchema = z.object({
  name: z.string().min(1, 'Name required'),
  email: z.string().email('Invalid email'),
  role: z.enum(['employee', 'manager', 'admin']),
  team_id: z.string().optional(),
})

type CreateFormData = z.infer<typeof createSchema>
type EditFormData = z.infer<typeof editSchema>

function CreateUserModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['teams'],
    queryFn: () => teamsApi.list().then((r) => r.data),
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<CreateFormData>({
    resolver: zodResolver(createSchema),
    defaultValues: { role: 'employee' },
  })

  const mutation = useMutation({
    mutationFn: (data: CreateFormData) => usersApi.create({ ...data, team_id: data.team_id || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      toast.success('User created successfully!')
      onClose()
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to create user'),
  })

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md animate-fade-in overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
          <h2 className="font-bold text-slate-900 text-sm">Create New User</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="p-5 space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input {...register('name')} className="input" placeholder="John Doe" id="new-user-name" autoFocus />
            {errors.name && <p className="text-rose-600 text-xs mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <label className="label">Email Address</label>
            <input {...register('email')} type="email" className="input" placeholder="john@company.com" id="new-user-email" />
            {errors.email && <p className="text-rose-600 text-xs mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="label">Password</label>
            <input {...register('password')} type="password" className="input" placeholder="••••••••" id="new-user-password" />
            {errors.password && <p className="text-rose-600 text-xs mt-1">{errors.password.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Role</label>
              <select {...register('role')} className="select" id="new-user-role">
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="label">Team Assignment</label>
              <select {...register('team_id')} className="select" id="new-user-team">
                <option value="">No Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1 justify-center" id="submit-user">
              {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              Create User
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function EditUserModal({ user, onClose }: { user: User; onClose: () => void }) {
  const qc = useQueryClient()
  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['teams'],
    queryFn: () => teamsApi.list().then((r) => r.data),
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: user.name,
      email: user.email,
      role: user.role,
      team_id: user.team_id || '',
    },
  })

  const mutation = useMutation({
    mutationFn: (data: EditFormData) =>
      usersApi.update(user.id, { ...data, team_id: data.team_id || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      qc.invalidateQueries({ queryKey: ['team-members'] })
      toast.success('User updated successfully!')
      onClose()
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to update user'),
  })

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md animate-fade-in overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
          <h2 className="font-bold text-slate-900 text-sm">Edit User & Team Assignment</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="p-5 space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input {...register('name')} className="input" />
            {errors.name && <p className="text-rose-600 text-xs mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <label className="label">Email Address</label>
            <input {...register('email')} type="email" className="input" />
            {errors.email && <p className="text-rose-600 text-xs mt-1">{errors.email.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Role</label>
              <select {...register('role')} className="select">
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="label">Team Assignment</label>
              <select {...register('team_id')} className="select">
                <option value="">No Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1 justify-center">
              {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function AdminUsersPage() {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const qc = useQueryClient()

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ['admin-users'],
    queryFn: () => usersApi.list({ page_size: 100 }).then((r) => r.data),
  })

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['teams'],
    queryFn: () => teamsApi.list().then((r) => r.data),
  })

  const teamMap = new Map(teams.map((t) => [t.id, t.name]))

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => usersApi.deactivate(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      toast.success('User deactivated')
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Deactivation failed'),
  })

  return (
    <div className="space-y-5 animate-fade-in max-w-5xl mx-auto">
      {showCreateModal && <CreateUserModal onClose={() => setShowCreateModal(false)} />}
      {editingUser && <EditUserModal user={editingUser} onClose={() => setEditingUser(null)} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users size={20} className="text-navy-900" />
            User Management
          </h1>
          <p className="text-slate-500 text-xs">Manage employees, team assignments, and access roles</p>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="btn-primary" id="add-user-btn">
          <Plus size={16} /> Add User
        </button>
      </div>

      <div className="card overflow-hidden p-0 border border-slate-200 shadow-sm">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Assigned Team</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-navy-900 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{u.name}</p>
                          <p className="text-[11px] text-slate-400">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="badge bg-slate-100 text-slate-700 font-semibold capitalize">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {u.team_id && teamMap.has(u.team_id) ? (
                        <span className="font-medium text-slate-800 flex items-center gap-1.5">
                          <Shield size={12} className="text-slate-400" />
                          {teamMap.get(u.team_id)}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">No Team</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {u.is_active ? (
                        <span className="badge-done">Active</span>
                      ) : (
                        <span className="badge-blocked">Deactivated</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1.5">
                      <button
                        onClick={() => setEditingUser(u)}
                        className="btn-secondary text-xs py-1 px-2.5 inline-flex items-center gap-1"
                        title="Edit User & Team"
                      >
                        <Edit2 size={12} /> Edit
                      </button>
                      {u.is_active && u.role !== 'admin' && (
                        <button
                          onClick={() => deactivateMutation.mutate(u.id)}
                          className="btn-danger text-xs py-1 px-2.5 inline-flex items-center gap-1"
                          title="Deactivate user"
                        >
                          <UserX size={12} /> Deactivate
                        </button>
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
  )
}
