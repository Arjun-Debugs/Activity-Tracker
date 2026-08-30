import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { clientsApi } from '../../api/endpoints'
import type { Client } from '../../types'
import { useAuth } from '../../store/AuthContext'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Building2, ChevronRight, X, Loader2, Search, Tag } from 'lucide-react'
import toast from 'react-hot-toast'

const schema = z.object({
  name: z.string().min(1, 'Name required'),
  is_internal: z.boolean().default(false),
  industry: z.string().optional(),
  primary_contact_name: z.string().optional(),
  primary_contact_email: z.string().email('Invalid email').optional().or(z.literal('')),
})

type FormData = z.infer<typeof schema>

function ClientModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      is_internal: false,
    },
  })

  const isInternal = watch('is_internal')

  const mutation = useMutation({
    mutationFn: (data: FormData) => clientsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] })
      toast.success('Client / Account created!')
      onClose()
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to create client'),
  })

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md animate-fade-in overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
          <h2 className="font-bold text-slate-900 text-sm">New Client / Account</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="p-5 space-y-4">
          <div>
            <label className="label">Account / Company Name</label>
            <input
              {...register('name')}
              className="input"
              placeholder="e.g. Medtronic or Internal Tooling"
              id="client-name"
              autoFocus
            />
            {errors.name && <p className="text-rose-600 text-xs mt-1">{errors.name.message}</p>}
          </div>

          {/* Account Type Radio (Section 4) */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <label className="label mb-2">Account Type</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                <input
                  type="radio"
                  value="false"
                  checked={!isInternal}
                  onChange={() => {
                    const el = document.getElementById('is-internal-checkbox') as HTMLInputElement
                    if (el) el.click()
                  }}
                  className="sr-only"
                />
                <span className={`px-3 py-1.5 rounded-lg border text-xs ${!isInternal ? 'bg-navy-900 text-white border-navy-900 shadow-2xs' : 'bg-white text-slate-600 border-slate-300'}`}>
                  External Client
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  id="is-internal-checkbox"
                  {...register('is_internal')}
                  className="sr-only"
                />
                <span className={`px-3 py-1.5 rounded-lg border text-xs ${isInternal ? 'bg-purple-700 text-white border-purple-700 shadow-2xs' : 'bg-white text-slate-600 border-slate-300'}`}>
                  Internal Tooling / Team
                </span>
              </label>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              {isInternal
                ? 'Internal accounts are for tracking internal tooling projects and do not require external contact details.'
                : 'External clients represent external enterprise accounts and customers.'}
            </p>
          </div>

          {!isInternal && (
            <>
              <div>
                <label className="label">Industry (Optional)</label>
                <input {...register('industry')} className="input" placeholder="e.g. Healthcare, Technology" />
              </div>
              <div>
                <label className="label">Primary Contact Name (Optional)</label>
                <input {...register('primary_contact_name')} className="input" placeholder="Jane Smith" />
              </div>
              <div>
                <label className="label">Primary Contact Email (Optional)</label>
                <input
                  {...register('primary_contact_email')}
                  type="email"
                  className="input"
                  placeholder="jane@company.com"
                />
                {errors.primary_contact_email && (
                  <p className="text-rose-600 text-xs mt-1">{errors.primary_contact_email.message}</p>
                )}
              </div>
            </>
          )}

          <div className="flex gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary flex-1 justify-center"
              id="submit-client"
            >
              {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              Create Account
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ClientsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [showModal, setShowModal] = useState(false)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'external' | 'internal'>('all')

  const { data: clients = [], isLoading } = useQuery<Client[]>({
    queryKey: ['clients'],
    queryFn: () => clientsApi.list({ page_size: 100 }).then((r) => r.data),
  })

  const canManage = user?.role === 'manager' || user?.role === 'admin'

  const filtered = clients.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.industry && c.industry.toLowerCase().includes(search.toLowerCase()))
    if (!matchesSearch) return false
    if (filterType === 'external') return !c.is_internal
    if (filterType === 'internal') return c.is_internal
    return true
  })

  return (
    <div className="space-y-5 animate-fade-in max-w-5xl mx-auto">
      {showModal && <ClientModal onClose={() => setShowModal(false)} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Clients & Accounts</h1>
          <p className="text-slate-500 text-xs">CRM directory of external customers and internal projects</p>
        </div>
        {canManage && (
          <button onClick={() => setShowModal(true)} className="btn-primary" id="new-client-btn">
            <Plus size={16} /> New Account
          </button>
        )}
      </div>

      <div className="card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9 text-xs"
            placeholder="Search accounts by name or industry..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            id="client-search"
          />
        </div>

        <div className="flex rounded-lg border border-slate-200 overflow-hidden bg-slate-100 p-0.5">
          {[
            { key: 'all', label: 'All' },
            { key: 'external', label: 'External Clients' },
            { key: 'internal', label: 'Internal Tooling' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilterType(key as any)}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                filterType === key ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12">
          <Building2 size={36} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-600 font-medium text-sm">No accounts found.</p>
          {canManage && (
            <button onClick={() => setShowModal(true)} className="btn-secondary text-xs mt-3 mx-auto">
              <Plus size={14} /> Add first account
            </button>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-3.5">
          {filtered.map((client) => (
            <div
              key={client.id}
              onClick={() => navigate(`/clients/${client.id}`)}
              className="card cursor-pointer hover:border-navy-900/30 transition-all duration-150 group"
              id={`client-${client.id}`}
            >
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  client.is_internal ? 'bg-purple-50 border border-purple-200 text-purple-700' : 'bg-slate-100 border border-slate-200 text-slate-700'
                }`}>
                  <Building2 size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-900 group-hover:text-navy-900 transition-colors text-sm truncate">
                      {client.name}
                    </p>
                    {client.is_internal ? (
                      <span className="badge-internal">Internal</span>
                    ) : client.industry ? (
                      <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {client.industry}
                      </span>
                    ) : null}
                  </div>

                  {!client.is_internal && (client.primary_contact_name || client.primary_contact_email) && (
                    <p className="text-xs text-slate-500 mt-1 truncate">
                      Contact: {client.primary_contact_name || client.primary_contact_email}
                    </p>
                  )}
                </div>
                <ChevronRight size={16} className="text-slate-400 group-hover:text-slate-600 transition-colors flex-shrink-0" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
