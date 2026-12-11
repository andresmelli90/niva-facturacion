import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export function isSupabaseConfigured() {
  return Boolean(url && anon)
}

if (!isSupabaseConfigured()) {
  console.warn(
    'Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Revisá .env.local y reiniciá `npm run dev`.',
  )
}

/** Solo se crea si hay URL+key; si no, las pantallas usan isSupabaseConfigured(). */
export const supabase: SupabaseClient = isSupabaseConfigured()
  ? createClient(url!, anon!)
  : (null as unknown as SupabaseClient)
