import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authApi } from '../api/endpoints'
import { setAccessToken } from '../api/axios'
import type { User } from '../types'

interface AuthContextType {
  user: User | null
  accessToken: string | null
  login: (email: string, password: string) => Promise<User | null>
  logout: () => Promise<void>
  loading: boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [accessToken, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchMe = useCallback(async () => {
    try {
      const res = await authApi.me()
      setUser(res.data)
      return res.data
    } catch {
      setUser(null)
      setToken(null)
      setAccessToken(null)
      return null
    }
  }, [])

  // On mount: try to refresh (will use HTTP-only cookie)
  useEffect(() => {
    const bootstrap = async () => {
      try {
        const res = await authApi.refresh()
        const token = res.data.access_token
        setToken(token)
        setAccessToken(token)
        await fetchMe()
      } catch {
        setUser(null)
      } finally {
        setLoading(false)
      }
    }
    bootstrap()
  }, [fetchMe])

  const login = async (email: string, password: string): Promise<User | null> => {
    const res = await authApi.login(email, password)
    const token = res.data.access_token
    setToken(token)
    setAccessToken(token)
    try {
      const meRes = await authApi.me()
      setUser(meRes.data)
      return meRes.data
    } catch {
      return null
    }
  }

  const logout = async () => {
    try {
      await authApi.logout()
    } finally {
      setToken(null)
      setAccessToken(null)
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, accessToken, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
