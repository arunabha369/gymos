import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

const AuthContext = createContext({
  user: null,
  profile: null,
  session: null,
  loading: true,
  signIn: async () => {},
  signOut: async () => {},
  refreshProfile: async () => {},
  requestPasswordReset: async () => ({}),
  updatePassword: async () => ({}),
  recoveryMode: false,
  setRecoveryMode: () => {}
})

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(false)

  useEffect(() => {
    let mounted = true

    async function initializeAuth() {
      try {
        const { data: { session: initialSession } } = await supabase.auth.getSession()

        if (mounted) {
          setSession(initialSession)
          setUser(initialSession?.user ?? null)

          if (initialSession?.user) {
            await fetchProfile(initialSession.user.id)
          } else {
            setProfile(null)
          }
        }
      } catch (error) {
        console.error('[AuthContext] Session init error:', error)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    initializeAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (mounted) {
        setSession(newSession)
        setUser(newSession?.user ?? null)

        if (newSession?.user) {
          // Only fetch profile on explicit sign-in or initial session to prevent upload disruption
          if (event === 'PASSWORD_RECOVERY') {
            setRecoveryMode(true)
          }
          if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') {
            await fetchProfile(newSession.user.id)
          }
        } else {
          setProfile(null)
        }
        setLoading(false)
      }
    })

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, [])

  async function fetchProfile(userId) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error) {
        console.warn('[AuthContext] Profile query warning:', error.message)
      }

      if (data) {
        setProfile(data)
        return
      }

      // No profile row yet: ask the database to create one.
      // The very first account becomes the owner; everyone after waits for approval.
      const { data: created, error: rpcError } = await supabase.rpc('ensure_my_profile')
      const createdRow = Array.isArray(created) ? created[0] : created
      if (!rpcError && createdRow) {
        setProfile(createdRow)
        return
      }

      // Older databases without the roles migration: keep the previous behaviour.
      const authUser = (await supabase.auth.getUser())?.data?.user
      setProfile({
        id: userId,
        full_name: authUser?.user_metadata?.full_name || authUser?.email?.split('@')[0] || 'Staff Member',
        email: authUser?.email || '',
        role: authUser?.user_metadata?.role || 'staff'
      })
    } catch (err) {
      console.error('[AuthContext] Profile fetch error:', err)
    }
  }

  const refreshProfile = async () => {
    if (user?.id) await fetchProfile(user.id)
  }

  const requestPasswordReset = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    })
    return { error }
  }

  const updatePassword = async (password) => {
    const { error } = await supabase.auth.updateUser({ password })
    return { error }
  }

  const signIn = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      return { data, error: null }
    } catch (error) {
      return { data: null, error }
    }
  }

  const signOut = async () => {
    setLoading(true)
    try {
      await supabase.auth.signOut()
      setUser(null)
      setProfile(null)
      setSession(null)
    } catch (error) {
      console.error('[AuthContext] SignOut error:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthContext.Provider value={{ user, profile, session, loading, signIn, login: signIn, signOut, logout: signOut, refreshProfile, requestPasswordReset, updatePassword, recoveryMode, setRecoveryMode }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
