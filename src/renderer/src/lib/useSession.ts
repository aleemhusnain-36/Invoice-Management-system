import { useCallback, useEffect, useState } from 'react'

export const IM_SESSION_TOKEN_KEY = 'im_session_token'

export function useSession() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(IM_SESSION_TOKEN_KEY))
  const [user, setUser] = useState<{ id: number; username: string; role: string } | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const t = localStorage.getItem(IM_SESSION_TOKEN_KEY)
    if (!t) {
      setUser(null)
      setLoading(false)
      return
    }
    const r = await window.api.auth.session(t)
    if (r.ok && r.user) {
      setUser(r.user)
      setToken(t)
    } else {
      localStorage.removeItem(IM_SESSION_TOKEN_KEY)
      setToken(null)
      setUser(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const login = async (username: string, password: string) => {
    const r = await window.api.auth.login(username, password)
    if (r.ok && r.token) {
      localStorage.setItem(IM_SESSION_TOKEN_KEY, r.token)
      setToken(r.token)
      setUser(r.user!)
      return { ok: true as const }
    }
    return { ok: false as const, error: r.error || 'Login failed' }
  }

  const logout = async () => {
    const t = localStorage.getItem(IM_SESSION_TOKEN_KEY)
    if (t) await window.api.auth.logout(t)
    localStorage.removeItem(IM_SESSION_TOKEN_KEY)
    setToken(null)
    setUser(null)
  }

  return { token, user, loading, login, logout, refreshSession: refresh }
}

export function getToken(): string | null {
  return localStorage.getItem(IM_SESSION_TOKEN_KEY)
}
