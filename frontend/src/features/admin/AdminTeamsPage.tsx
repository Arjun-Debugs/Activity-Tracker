import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { teamsApi, usersApi } from '../../api/endpoints'
import type { Team, User } from '../../types'
import { UserSearchSelect } from '../../components/UserSearchSelect'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Shield, Trash2, X, Loader2, Users, UserPlus, UserMinus, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'

const schema = z.object({
  name: z.string().min(1, 'Team name required'),
})

type FormData = z.infer<typeof schema>

function TeamMemberModal({ team, onClose }: { team: Team; onClose: () => void }) {
  const qc = useQueryClient()
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])

  const { data: members = [], isLoading: memLoading } = useQuery<User[]>({
    queryKey: ['team-members', team.id],
    queryFn: () => teamsApi.getMembers(team.id).then((r) => r.data),
  })

  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ['admin-users'],
    queryFn: () => usersApi.list({ page_size: 100 }).then((r) => r.data),
  })

  // Filter out users who are already in this team
  const candidateUsers = allUsers.filter((u) => u.team_id !== team.id)

  const addMemberMutation = useMutation({
    mutationFn: (userId: string) => teamsApi.addMember(team.id, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-members', team.id] })
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      toast.success('Member added to team!')
      setSelectedUserIds([])
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to add member'),
  })

  const removeMemberMutation = useMutation({
    mutationFn: (userId: string) => teamsApi.removeMember(team.id, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-members', team.id] })
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      toast.success('Member removed from team')
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to remove member'),
  })

  const handleAddSelected = () => {
    if (selectedUserIds.length === 0) return
    // Add each selected user
    Promise.all(selectedUserIds.map((uid) => teamsApi.addMember(team.id, uid)))
      .then(() => {
        qc.invalidateQueries({ queryKey: ['team-members', team.id] })
        qc.invalidateQueries({ queryKey: ['admin-users'] })
        toast.success('Members assigned to team!')
        setSelectedUserIds([])
      })
      .catch((err) => toast.error('Failed to assign some members'))
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg animate-fade-in overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
          <div>
            <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Shield size={16} className="text-navy-900" />
              {team.name} — Member Roster
            </h2>
            <p className="text-xs text-slate-500">Manage employees assigned to this team</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Add member section */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <UserSearchSelect
              users={candidateUsers}
              selectedIds={selectedUserIds}
              onChange={setSelectedUserIds}
              label="Add Employee(s) to Team"
              placeholder="Search candidate employee to add..."
            />
            {selectedUserIds.length > 0 && (
              <button
                onClick={handleAddSelected}
                className="btn-primary text-xs py-1.5 w-full justify-center"
              >
                <UserPlus size={14} /> Assign {selectedUserIds.length} Employee{selectedUserIds.length > 1 ? 's' : ''}
              </button>
            )}
          </div>

          {/* Current Members List */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Current Members ({members.length})
            </h3>

            {memLoading ? (
              <div className="flex justify-center py-6">
                <div className="w-6 h-6 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : members.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-slate-200 rounded-lg text-xs text-slate-400">
                No members currently assigned to this team.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {members.map((u) => (
                  <div key={u.id} className="flex items-center justify-between p-3 bg-white hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-navy-900 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-xs text-slate-900 truncate">{u.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                        {u.role}
                      </span>
                      <button
                        onClick={() => removeMemberMutation.mutate(u.id)}
                        disabled={removeMemberMutation.isPending}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                        title="Remove from team"
                      >
                        <UserMinus size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button onClick={onClose} className="btn-secondary text-xs py-1.5 px-4">
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

export function AdminTeamsPage() {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null)
  const qc = useQueryClient()

  const { data: teams = [], isLoading } = useQuery<Team[]>({
    queryKey: ['teams'],
    queryFn: () => teamsApi.list().then((r) => r.data),
  })

  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ['admin-users'],
    queryFn: () => usersApi.list({ page_size: 100 }).then((r) => r.data),
  })

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const createMutation = useMutation({
    mutationFn: (data: FormData) => teamsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teams'] })
      toast.success('Team created!')
      reset()
      setShowCreateModal(false)
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to create team'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => teamsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teams'] })
      toast.success('Team deleted')
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Delete failed'),
  })

  return (
    <div className="space-y-5 animate-fade-in max-w-4xl mx-auto">
      {/* Create Team Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md animate-fade-in overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
              <h2 className="font-bold text-slate-900 text-sm">Create New Team</h2>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="p-5 space-y-4">
              <div>
                <label className="label">Team Name</label>
                <input
                  {...register('name')}
                  className="input"
                  placeholder="e.g. Strategic Partnerships"
                  id="team-name-input"
                  autoFocus
                />
                {errors.name && <p className="text-rose-600 text-xs mt-1">{errors.name.message}</p>}
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary flex-1 justify-center">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="btn-primary flex-1 justify-center" id="submit-team">
                  {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  Create Team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Team Member Management Modal */}
      {selectedTeam && (
        <TeamMemberModal team={selectedTeam} onClose={() => setSelectedTeam(null)} />
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Shield size={20} className="text-navy-900" />
            Team Management
          </h1>
          <p className="text-slate-500 text-xs">Organize organizational units and manage team rosters</p>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="btn-primary" id="add-team-btn">
          <Plus size={16} /> New Team
        </button>
      </div>

      {/* Teams Grid */}
      <div className="grid md:grid-cols-2 gap-4">
        {isLoading ? (
          <div className="col-span-2 flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : teams.length === 0 ? (
          <div className="col-span-2 card text-center py-12 text-slate-400 text-sm">
            No teams created yet.
          </div>
        ) : (
          teams.map((t) => {
            const memberCount = allUsers.filter((u) => u.team_id === t.id).length
            return (
              <div
                key={t.id}
                className="card hover:border-navy-900/40 cursor-pointer transition-all duration-150 p-4 space-y-3"
                onClick={() => setSelectedTeam(t)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-navy-900 text-white flex items-center justify-center font-bold text-sm shadow-2xs">
                      {t.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate">{t.name}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Users size={12} />
                        {memberCount} member{memberCount !== 1 ? 's' : ''} assigned
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setSelectedTeam(t)}
                      className="btn-secondary text-xs py-1 px-2.5"
                    >
                      Manage Roster
                    </button>
                    <button
                      onClick={() => deleteMutation.mutate(t.id)}
                      className="text-slate-300 hover:text-rose-600 p-1.5 rounded transition-colors"
                      title="Delete Team"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
