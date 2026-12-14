import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type Tenant = {
  id: string
  user_id: string
  business_name: string
  slug?: string
  afip_environment: 'dev' | 'prod'
  subscription_plan: string
  subscription_status: string
  created_at: string
}

type Emitter = {
  id: string
  tenant_id: string
  cuit: string
  legal_name: string
  trade_name: string | null
  iva_condition: string
  address: string | null
  punto_venta: number
  iibb: string | null
  start_date: string | null
  created_at: string
}

type TenantContextValue = {
  loading: boolean
  userId: string | null
  tenant: Tenant | null
  emitter: Emitter | null
  error: string | null
  needsOnboarding: boolean
  refresh: (opts?: { quiet?: boolean }) => Promise<void>
}

const TenantContext = createContext<TenantContextValue | null>(null)

async function loadTenantState() {
  if (!isSupabaseConfigured()) {
    return { userId: null as string | null, tenant: null as Tenant | null, emitter: null as Emitter | null }
  }

  const { data: auth } = await supabase.auth.getUser()
  const user = auth.user
  if (!user) {
    return { userId: null, tenant: null, emitter: null }
  }

  const { data: t, error: tErr } = await supabase
    .from('tenants')
    .select(
      'id, user_id, business_name, slug, afip_environment, subscription_plan, subscription_status, created_at',
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (tErr) throw tErr

  const tenant = t
    ? {
        ...t,
        afip_environment: (t.afip_environment as 'dev' | 'prod' | null) ?? 'dev',
      }
    : null

  let emitter: Emitter | null = null
  if (tenant) {
    const { data: e } = await supabase.from('emitters').select('*').eq('tenant_id', tenant.id).maybeSingle()
    emitter = e
  }

  return { userId: user.id, tenant, emitter }
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [emitter, setEmitter] = useState<Emitter | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [bootstrapped, setBootstrapped] = useState(false)

  const applyState = useCallback(
    (state: Awaited<ReturnType<typeof loadTenantState>>) => {
      setUserId(state.userId)
      setTenant(state.tenant)
      setEmitter(state.emitter)
    },
    [],
  )

  const refresh = useCallback(async (opts?: { quiet?: boolean }) => {
    if (!opts?.quiet) setLoading(true)
    setError(null)
    try {
      const state = await loadTenantState()
      applyState(state)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
      setBootstrapped(true)
    }
  }, [applyState])

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      setLoading(true)
      try {
        const state = await loadTenantState()
        if (!cancelled) applyState(state)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) {
          setLoading(false)
          setBootstrapped(true)
        }
      }
    })()

    if (!isSupabaseConfigured()) return () => {
      cancelled = true
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      // INITIAL_SESSION ya lo cubre el bootstrap; evitar segundo "Cargando…"
      if (event === 'INITIAL_SESSION') return
      if (event === 'TOKEN_REFRESHED') return
      // Al recuperar el foco, Supabase a menudo re-emite SIGNED_IN: no flash de loading.
      if (event === 'SIGNED_OUT') {
        setUserId(null)
        setTenant(null)
        setEmitter(null)
        setLoading(false)
        setBootstrapped(true)
        return
      }
      void refresh({ quiet: true })
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [applyState, refresh])

  const value = useMemo<TenantContextValue>(
    () => ({
      loading: loading || !bootstrapped,
      userId,
      tenant,
      emitter,
      error,
      needsOnboarding: Boolean(userId && (!tenant || !emitter)),
      refresh: (opts) => refresh({ quiet: opts?.quiet === true }),
    }),
    [loading, bootstrapped, userId, tenant, emitter, error, refresh],
  )

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
}

export function useTenant() {
  const ctx = useContext(TenantContext)
  if (!ctx) {
    throw new Error('useTenant debe usarse dentro de TenantProvider')
  }
  return ctx
}
