import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../store/AuthContext'
import { NotificationBell } from '../features/notifications/NotificationBell'
import {
  LayoutDashboard, Activity, CheckSquare, Users, Building2,
  BarChart2, LogOut, Menu, Shield, Search
} from 'lucide-react'

// Standard menu for Employee and Manager
const standardNavItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/activities', icon: Activity, label: 'Activities' },
  { to: '/tasks', icon: CheckSquare, label: 'Tasks' },
  { to: '/clients', icon: Building2, label: 'Clients' },
]

// Admin-only menu (Section 8: Restricted strictly to Reports, Users, Teams)
const adminNavItems = [
  { to: '/reports', icon: BarChart2, label: 'Reports' },
  { to: '/admin/users', icon: Users, label: 'Users' },
  { to: '/admin/teams', icon: Shield, label: 'Teams' },
]

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const handleLogout = async () => {
    setProfileOpen(false)
    await logout()
    navigate('/login')
  }

  const roleLabel = user?.role === 'admin' ? 'Administrator' : user?.role === 'manager' ? 'Manager' : 'Employee'
  const isAdmin = user?.role === 'admin'
  const isManager = user?.role === 'manager'
  const userInitials = user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'U'


  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-navy-900 text-slate-200">
      {/* NEO Brand Header */}
      <div className="px-5 py-4 border-b border-navy-800 flex items-center gap-3">
        <img src="/neo-icon.png" alt="NEO" className="w-8 h-8 rounded-lg object-contain flex-shrink-0" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-bold text-sm text-white tracking-tight">
            <span>NEO</span>
            <span className="text-slate-400 font-normal text-xs">/</span>
            <span className="text-slate-300 font-medium text-xs truncate">Activity Tracker</span>
          </div>
          <p className="text-[10px] text-slate-400 truncate">by NovintiX</p>
        </div>
      </div>


      {/* Nav Items */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {isAdmin ? (
          // Admin View: Strictly Reports, Users, Teams
          <>
            <div className="px-3 pb-1 pt-1">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Administration</p>
            </div>
            {adminNavItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={17} />
                <span>{label}</span>
              </NavLink>
            ))}
          </>
        ) : (
          // Manager & Employee View
          <>
            <div className="px-3 pb-1 pt-1">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Workspace</p>
            </div>
            {standardNavItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={17} />
                <span>{label}</span>
              </NavLink>
            ))}

            {isManager && (
              <>
                <div className="px-3 pt-5 pb-1">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Management</p>
                </div>
                <NavLink
                  to="/reports"
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <BarChart2 size={17} />
                  <span>Team Reports</span>
                </NavLink>
              </>
            )}
          </>
        )}
      </nav>

      {/* User info at bottom of sidebar */}
      <div className="p-3 border-t border-navy-800 bg-navy-950/50">
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg">
          <div className="w-8 h-8 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
            {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-white truncate">{user?.name}</p>
            <p className="text-[11px] text-slate-400">{roleLabel}</p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-white/5 rounded transition-colors"
            title="Logout"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F6F8]">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-60 bg-navy-900 border-r border-navy-800 flex-shrink-0 shadow-lg">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-60 bg-navy-900 border-r border-navy-800 z-50 animate-slide-in">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main container */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Simplified Top Navigation Bar */}
        <header className="h-14 flex items-center justify-between px-5 bg-navy-900 border-b border-navy-800 text-white flex-shrink-0 shadow-sm relative z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
              title="Toggle Menu"
            >
              <Menu size={18} />
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-semibold text-slate-400">Workspace</span>
              <span className="text-slate-600">/</span>
              <span className="font-bold text-white tracking-wide">Activity Tracker</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />

            {/* Functional Profile Dropdown Menu */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="w-8 h-8 rounded-full bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs flex items-center justify-center shadow ring-2 ring-navy-700 hover:ring-brand-400 transition-all focus:outline-none"
                title="Profile & Settings"
                id="user-profile-menu-btn"
              >
                {userInitials}
              </button>

              {profileOpen && (
                <>
                  {/* Backdrop overlay to close dropdown */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileOpen(false)}
                  />

                  {/* Dropdown Menu Card */}
                  <div className="absolute right-0 mt-2 w-64 bg-navy-900 border border-navy-700 rounded-xl shadow-2xl z-50 overflow-hidden text-slate-200 animate-fade-in">
                    {/* User Info Header */}
                    <div className="p-4 border-b border-navy-800 bg-navy-950/60">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-brand-600 text-white font-bold text-sm flex items-center justify-center flex-shrink-0 shadow-inner">
                          {userInitials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-white truncate">{user?.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-brand-500/20 text-brand-300 px-2 py-0.5 rounded border border-brand-500/30">
                          {roleLabel}
                        </span>
                        {user?.team?.name && (
                          <span className="text-[10px] text-slate-400 truncate">
                            {user.team.name}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="p-2 space-y-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors text-left"
                        id="profile-logout-btn"
                      >
                        <LogOut size={15} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>


        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
