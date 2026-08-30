import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '../../store/AuthContext'
import { Eye, EyeOff, Loader2, ShieldCheck, UserCheck, Users, ChevronDown, Sparkles, KeyRound } from 'lucide-react'
import toast from 'react-hot-toast'

const schema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
})

type FormData = z.infer<typeof schema>

const DEMO_USERS = [
  {
    roleGroup: 'Admin',
    icon: ShieldCheck,
    badgeColor: 'text-purple-700 bg-purple-100/80',
    users: [
      { name: 'System Administrator', email: 'admin@activitytracker.com', pass: 'Admin@123', label: 'Full System Access' }
    ]
  },
  {
    roleGroup: 'Managers',
    icon: UserCheck,
    badgeColor: 'text-amber-700 bg-amber-100/80',
    users: [
      { name: 'Alice Smith', email: 'alice@activitytracker.com', pass: 'Manager@123', label: 'Sales East Manager' },
      { name: 'Bob Johnson', email: 'bob@activitytracker.com', pass: 'Manager@123', label: 'Sales West Manager' },
    ]
  },
  {
    roleGroup: 'Employees',
    icon: Users,
    badgeColor: 'text-emerald-700 bg-emerald-100/80',
    users: [
      { name: 'Carol Williams', email: 'carol@activitytracker.com', pass: 'Employee@123', label: 'Sales East Employee' },
      { name: 'Dave Brown', email: 'dave@activitytracker.com', pass: 'Employee@123', label: 'Sales West Employee' },
    ]
  }
]

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [showDemo, setShowDemo] = useState(false)

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: 'admin@activitytracker.com',
      password: 'Admin@123',
    },
  })

  const onSubmit = async (data: FormData) => {
    try {
      const user = await login(data.email, data.password)
      if (user?.role === 'admin') {
        navigate('/reports')
      } else {
        navigate('/dashboard')
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Login failed')
    }
  }

  const fillDemo = (email: string, pass: string) => {
    setValue('email', email, { shouldValidate: true })
    setValue('password', pass, { shouldValidate: true })
    toast.success('Demo credentials loaded', { icon: '🔑', id: 'demo-fill-toast' })
  }

  return (
    <div className="min-h-screen bg-navy-900 text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-x-hidden select-none">
      {/* Background radial glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-40">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-brand-600/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-sky-600/20 rounded-full blur-3xl" />
      </div>

      {/* Main Container */}
      <div className="w-full max-w-md z-10 animate-fade-in my-6">
        
        {/* Brand Header — High Contrast & Clear Color Distinction */}
        <div className="text-center mb-8 flex flex-col items-center">
          <div className="flex items-center gap-3 mb-2">
            <img 
              src="/neo-icon.png" 
              alt="NEO Icon" 
              className="w-12 h-12 rounded-xl object-contain shadow-lg border border-white/10" 
            />
            <div className="text-left">
              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="text-3xl font-black text-white tracking-tight">NEO</span>
                <span className="text-sm font-medium text-slate-300">by NovintiX</span>
              </div>
              <p className="text-[11px] font-bold text-brand-400 uppercase tracking-wider mt-1">
                Activity Tracker Module
              </p>
            </div>
          </div>
        </div>


        {/* Section 3: Primary Sign-In Card */}
        <div className="bg-white text-slate-800 rounded-2xl p-7 sm:p-9 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] border border-slate-100 relative">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-slate-900 tracking-tight">Sign In</h3>
            <p className="text-xs text-slate-500 mt-0.5">Enter your operational account credentials</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" id="login-form">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...register('email')}
                className={`w-full bg-slate-50 border text-slate-900 text-xs rounded-xl px-3.5 py-2.5 outline-none transition-all placeholder-slate-400 focus:bg-white focus:ring-2 ${
                  errors.email ? 'border-rose-400 focus:ring-rose-500/20' : 'border-slate-200 focus:border-brand-500 focus:ring-brand-500/20'
                }`}
                placeholder="name@novintix.com"
              />
              {errors.email && <p className="text-rose-600 text-[11px] mt-1 font-medium">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...register('password')}
                  className={`w-full bg-slate-50 border text-slate-900 text-xs rounded-xl px-3.5 py-2.5 pr-10 outline-none transition-all placeholder-slate-400 focus:bg-white focus:ring-2 ${
                    errors.password ? 'border-rose-400 focus:ring-rose-500/20' : 'border-slate-200 focus:border-brand-500 focus:ring-brand-500/20'
                  }`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-1"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {errors.password && <p className="text-rose-600 text-[11px] mt-1 font-medium">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              id="login-submit"
              disabled={isSubmitting}
              className="w-full bg-navy-900 hover:bg-navy-950 text-white text-xs font-semibold py-3 px-4 rounded-xl shadow-md transition-all duration-200 flex items-center justify-center gap-2 mt-2 disabled:opacity-70"
            >
              {isSubmitting ? <Loader2 size={15} className="animate-spin text-white" /> : <KeyRound size={15} className="text-brand-400" />}
              <span>{isSubmitting ? 'Authenticating...' : 'Sign In to Workspace'}</span>
            </button>
          </form>

          {/* Section 4: Secondary, Lightweight Demo Quick-Select Panel */}
          <div className="mt-6 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowDemo(!showDemo)}
              className="w-full flex items-center justify-between py-1 text-slate-500 hover:text-slate-800 transition-colors group"
            >
              <div className="flex items-center gap-1.5">
                <Sparkles size={13} className="text-brand-500" />
                <span className="text-xs font-medium text-slate-600 group-hover:text-slate-900">
                  Demo Accounts
                </span>
                <span className="text-[9px] font-bold tracking-wider uppercase bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">
                  For Testing
                </span>
              </div>
              <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${showDemo ? 'rotate-180' : ''}`} />
            </button>

            {showDemo && (
              <div className="mt-3 pt-3 border-t border-slate-100/80 space-y-3 animate-fade-in">
                {DEMO_USERS.map((group) => {
                  const GroupIcon = group.icon
                  return (
                    <div key={group.roleGroup} className="space-y-1">
                      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <GroupIcon size={11} />
                        <span>{group.roleGroup}</span>
                      </div>

                      <div className="space-y-1">
                        {group.users.map((u) => (
                          <div
                            key={u.email}
                            onClick={() => fillDemo(u.email, u.pass)}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100/90 border border-slate-200/60 cursor-pointer transition-all group"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="text-xs font-semibold text-slate-800 group-hover:text-navy-900 truncate">
                                {u.name}
                              </p>
                              <p className="text-[10px] text-slate-500 truncate">{u.label}</p>
                            </div>
                            <span className="text-[10px] font-medium text-brand-600 group-hover:text-brand-700 bg-brand-50 group-hover:bg-brand-100/80 px-2 py-0.5 rounded border border-brand-200/60 flex-shrink-0 transition-colors">
                              Use
                            </span>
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

        {/* Footer info */}
        <p className="text-center text-[11px] text-slate-500 mt-6">
          NEO Platform &copy; NovintiX Inc. All rights reserved.
        </p>
      </div>
    </div>
  )
}
