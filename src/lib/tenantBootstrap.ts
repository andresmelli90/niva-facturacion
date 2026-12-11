import { supabase } from './supabase'

export function slugifyBusinessName(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

/** Creates a shared Niva tenant (same table as Turnos) with unique slug. */
export async function ensureOwnedTenant(userId: string, businessName: string) {
  const { data: existing, error: existingErr } = await supabase
    .from('tenants')
    .select('id, business_name, afip_environment, subscription_plan, subscription_status, slug, user_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (existingErr) throw existingErr
  if (existing) return existing

  const cleanName = businessName.trim() || 'Mi negocio'
  const baseSlug = slugifyBusinessName(cleanName) || 'mi-comercio'

  for (let attempt = 0; attempt < 5; attempt++) {
    const uniqueSlug = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`
    const { data, error } = await supabase
      .from('tenants')
      .insert({
        user_id: userId,
        business_name: cleanName,
        slug: uniqueSlug,
        allow_station_choice: true,
        subscription_plan: 'trial',
        subscription_status: 'active',
        afip_environment: 'dev',
      })
      .select('id, business_name, afip_environment, subscription_plan, subscription_status, slug, user_id, created_at')
      .single()

    if (!error) return data
    if (error.code !== '23505') throw error
  }

  throw new Error('No se pudo crear el comercio. Probá con otro nombre.')
}
