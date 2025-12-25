import { createBrowserClient } from '@supabase/ssr'

export const createClient = () => {
  // Prevent runtime error if env vars are missing
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    console.warn('Supabase credentials missing. Client creation skipped.');
    // Return a mock client or throw a clearer error if preferred
    // For now, we allow the app to run but auth calls will fail gracefully
    return createBrowserClient(
      'https://placeholder.supabase.co',
      'placeholder-key'
    )
  }

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
}
