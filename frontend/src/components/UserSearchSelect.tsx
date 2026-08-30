import { useState, useRef, useEffect } from 'react'
import type { User } from '../types'
import { Search, X, Check, User as UserIcon } from 'lucide-react'

interface UserSearchSelectProps {
  users: User[]
  selectedIds: string[]
  onChange: (selectedIds: string[]) => void
  placeholder?: string
  multiple?: boolean
  label?: string
  disabled?: boolean
  id?: string
}

export function UserSearchSelect({
  users,
  selectedIds,
  onChange,
  placeholder = 'Type to search employees...',
  multiple = true,
  label,
  disabled = false,
  id,
}: UserSearchSelectProps) {
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectedUsers = users.filter((u) => selectedIds.includes(u.id))
  
  const filteredUsers = users.filter((u) => {
    const q = query.toLowerCase().trim()
    if (!q) return true
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    )
  })

  const handleSelect = (user: User) => {
    if (multiple) {
      if (selectedIds.includes(user.id)) {
        onChange(selectedIds.filter((id) => id !== user.id))
      } else {
        onChange([...selectedIds, user.id])
      }
    } else {
      onChange([user.id])
      setIsOpen(false)
    }
    setQuery('')
  }

  const handleRemove = (userId: string) => {
    onChange(selectedIds.filter((id) => id !== userId))
  }

  return (
    <div className="space-y-1.5" ref={containerRef} id={id}>
      {label && <label className="label">{label}</label>}

      {/* Selected Chips */}
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-1.5">
          {selectedUsers.map((user) => (
            <span
              key={user.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 border border-slate-300 text-slate-800 shadow-2xs group"
            >
              <span className="w-4 h-4 rounded-full bg-navy-900 text-white flex items-center justify-center text-[9px] font-bold">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[140px] truncate">{user.name}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(user.id)}
                  className="text-slate-400 hover:text-rose-600 rounded-full p-0.5 transition-colors"
                >
                  <X size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {/* Input container */}
      <div className="relative">
        <div className="relative flex items-center">
          <Search size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
          <input
            type="text"
            className="input pl-9 text-sm"
            placeholder={selectedUsers.length > 0 && !multiple ? selectedUsers[0].name : placeholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setIsOpen(true)
            }}
            onFocus={() => setIsOpen(true)}
            disabled={disabled}
          />
        </div>

        {/* Dropdown menu */}
        {isOpen && !disabled && (
          <div className="absolute z-50 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg py-1 divide-y divide-slate-100">
            {filteredUsers.length === 0 ? (
              <div className="px-4 py-3 text-xs text-slate-500 text-center">
                No matching employees found
              </div>
            ) : (
              filteredUsers.map((user) => {
                const isSelected = selectedIds.includes(user.id)
                return (
                  <div
                    key={user.id}
                    onClick={() => handleSelect(user)}
                    className={`flex items-center justify-between px-3.5 py-2 cursor-pointer transition-colors text-sm hover:bg-slate-50 ${
                      isSelected ? 'bg-amber-50/50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-navy-900 text-white flex items-center justify-center text-xs font-semibold flex-shrink-0">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 text-xs truncate">{user.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                        {user.role}
                      </span>
                      {isSelected && (
                        <Check size={14} className="text-brand-600 flex-shrink-0" />
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    </div>
  )
}
