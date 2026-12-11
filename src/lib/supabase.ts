import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anon) {
  console.warn('Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY')
}

/** Cliente tipado en runtime; el schema vive en supabase/schema.sql */
export const supabase = createClient(url ?? '', anon ?? '')

export function isSupabaseConfigured() {
  return Boolean(url && anon)
}
