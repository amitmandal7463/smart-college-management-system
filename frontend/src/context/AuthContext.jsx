import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../api/axios'
import AuthContext from './authContext'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => window.localStorage.getItem('token'))
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(window.localStorage.getItem('token')))
  const [authError, setAuthError] = useState('')

  const logout = useCallback(() => {
    window.localStorage.removeItem('token')
    setToken(null)
    setUser(null)
    setIsLoading(false)
    setAuthError('')
  }, [])

  const updateUser = useCallback((updates) => {
    setUser((currentUser) => currentUser ? { ...currentUser, ...updates } : currentUser)
  }, [])

  useEffect(() => {
    let active = true
    const handleUnauthorized = () => {
      window.localStorage.removeItem('token')
      if (active) {
        setToken(null)
        setUser(null)
        setIsLoading(false)
      }
    }

    window.addEventListener('auth:unauthorized', handleUnauthorized)

    if (!token) {
      return () => {
        active = false
        window.removeEventListener('auth:unauthorized', handleUnauthorized)
      }
    }

    api
      .get('/auth/me')
      .then(({ data }) => {
        if (active) {
          setUser(data.user)
          setAuthError('')
        }
      })
      .catch((error) => {
        if (active && error.response?.status !== 401) {
          setAuthError('Unable to verify your session. Check your connection and try again.')
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
      window.removeEventListener('auth:unauthorized', handleUnauthorized)
    }
  }, [token])

  const login = useCallback(async (credentials) => {
    setAuthError('')
    const { data } = await api.post('/auth/login', credentials)
    window.localStorage.setItem('token', data.token)
    setToken(data.token)
    setUser(data.user)
    setIsLoading(false)
    return data.user
  }, [])

  const value = useMemo(
    () => ({ token, user, isLoading, authError, login, logout, updateUser }),
    [token, user, isLoading, authError, login, logout, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
