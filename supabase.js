import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Storage bucket created by supabase/schema.sql
export const BUCKET = 'media'

// null when the env vars are missing, so the public page still renders defaults
// and /admin can show a helpful message instead of crashing.
export const supabase = url && key ? createClient(url, key) : null
