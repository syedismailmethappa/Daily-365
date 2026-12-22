import { createClient } from '@supabase/supabase-js';

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const rawSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

const isPlaceholderUrl = !rawSupabaseUrl
  || rawSupabaseUrl.includes('your-project-ref')
  || !/^https?:\/\//i.test(rawSupabaseUrl);
const isPlaceholderKey = !rawSupabaseAnonKey
  || rawSupabaseAnonKey.includes('your-public-anon');

const supabaseUrl = isPlaceholderUrl ? '' : rawSupabaseUrl;
const supabaseAnonKey = isPlaceholderKey ? '' : rawSupabaseAnonKey;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let rememberSession = true;

const authStorage = {
  async getItem(key) {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
  },
  async setItem(key, value) {
    if (typeof window === 'undefined') return;
    const target = rememberSession ? window.localStorage : window.sessionStorage;
    const other = rememberSession ? window.sessionStorage : window.localStorage;
    target.setItem(key, value);
    other.removeItem(key);
  },
  async removeItem(key) {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

export function setRememberSession(remember) {
  rememberSession = remember;
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
