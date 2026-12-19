import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from './errors'
import { isSupabaseConfigured, requireSupabase } from './supabase'

export type HostSession =
  | { status: 'loading' }
  | { status: 'out' }
  | { status: 'denied'; email: string }
  | { status: 'in'; email: string }

async function resolveSession(): Promise<HostSession> {
  const client = requireSupabase()
  const { data } = await client.auth.getSession()
  const user = data.session?.user
  if (!user) return { status: 'out' }

  const email = user.email ?? ''
  const { data: isHost, error } = await client.rpc('is_host')
  if (error) throw error
  return isHost === true ? { status: 'in', email } : { status: 'denied', email }
}

function friendlyAuthError(message: string): string {
  if (/invalid login/i.test(message)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(message)) {
    return 'Este usuário ainda não foi confirmado. No Supabase, crie-o com "Auto Confirm User" marcado.'
  }
  return message
}

export function useHostSession() {
  const [session, setSession] = useState<HostSession>(
    isSupabaseConfigured ? { status: 'loading' } : { status: 'out' },
  )
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setSession(await resolveSession())
      setError(null)
    } catch (err) {
      setSession({ status: 'out' })
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    void reload()
    const { data } = requireSupabase().auth.onAuthStateChange((event) => {
      if (event === 'INITIAL_SESSION') return
      // Não chamar o Supabase direto dentro do callback (evita travar o lock de auth).
      window.setTimeout(() => {
        void reload()
      }, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [reload])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error: signInError } = await requireSupabase().auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (signInError) throw new Error(friendlyAuthError(signInError.message))
  }, [])

  const signOut = useCallback(async () => {
    await requireSupabase().auth.signOut()
  }, [])

  return { session, error, signIn, signOut }
}
