import { supabase } from '../lib/supabase';

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  return supabase;
}

/**
 * Safely invokes the authenticated `send-email` Edge Function (Brevo runs server-side only).
 * Never blocks core workflows if Edge Functions or Brevo secrets are not deployed yet.
 */
export async function triggerEmail(template, payload = {}) {
  try {
    const client = requireClient();
    const { data, error } = await client.functions.invoke('send-email', {
      body: { template, ...payload },
    });
    if (error) {
      return { sent: false, error: error.message };
    }
    return { sent: true, data };
  } catch (error) {
    return { sent: false, error: error?.message || 'Email function unavailable.' };
  }
}
