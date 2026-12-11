import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Tenant = {
  id: string
  user_id: string
  business_name: string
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

export function useTenant() {
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [emitter, setEmitter] = useState<Emitter | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data: auth } = await supabase.auth.getUser()
      const user = auth.user
      if (!user) {
        setUserId(null)
        setTenant(null)
        setEmitter(null)
        return
      }
      setUserId(user.id)

      const { data: t, error: tErr } = await supabase
        .from('tenants')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()
      if (tErr) throw tErr
      setTenant(t)

      if (t) {
        const { data: e } = await supabase
          .from('emitters')
          .select('*')
          .eq('tenant_id', t.id)
          .maybeSingle()
        setEmitter(e)
      } else {
        setEmitter(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      refresh()
    })
    return () => sub.subscription.unsubscribe()
  }, [refresh])

  return { loading, userId, tenant, emitter, error, refresh, needsOnboarding: Boolean(userId && (!tenant || !emitter)) }
}
