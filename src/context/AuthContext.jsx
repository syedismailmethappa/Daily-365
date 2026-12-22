import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured, setRememberSession, supabase } from '../lib/supabase';

const AuthContext = createContext(null);
const configurationMessage = 'Authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.';

function requireSupabase() {
  if (!supabase) throw new Error(configurationMessage);
  return supabase;
}

function getRedirectUrl(path) {
  const basePath = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  return new URL(`${basePath}${path}`, window.location.origin).toString();
}

function readRecoveryFromLocation() {
  if (typeof window === 'undefined') return false;
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  return hash.get('type') === 'recovery'
    || search.get('type') === 'recovery'
    || (window.location.pathname.endsWith('/reset-password') && search.has('code'));
}

// Capture before Supabase detectSessionInUrl clears the hash fragment.
const initialRecoveryFromUrl = readRecoveryFromLocation();

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [companySettings, setCompanySettings] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [profileLoading, setProfileLoading] = useState(false);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [initializationError, setInitializationError] = useState('');
  const [recoverySession, setRecoverySession] = useState(initialRecoveryFromUrl);
  const recoveryActiveRef = useRef(initialRecoveryFromUrl);

  const loadProfileData = useCallback(async (userId) => {
    if (!supabase || !userId) {
      setProfile(null);
      setUnreadCount(0);
      return null;
    }
    setProfileLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*, department:departments(id, name), schedule:work_schedules(id, name, start_time, end_time, break_duration_minutes, weekly_working_days, grace_period_minutes, late_threshold_minutes, half_day_threshold_minutes, is_overnight)')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        // Fallback to legacy schema (before Daily 365 migration is run)
        const fallback = await supabase
          .from('profiles')
          .select('id, full_name, created_at')
          .eq('id', userId)
          .maybeSingle();
        if (!fallback.error) {
          setSchemaMissing(true);
          setProfile(fallback.data ? { ...fallback.data, role: 'employee', employment_status: 'active' } : null);
          return fallback.data;
        }
        return null;
      }

      setSchemaMissing(false);
      setProfile(data);

      const { data: settings } = await supabase
        .from('company_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (settings) setCompanySettings(settings);

      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .eq('is_read', false);
      setUnreadCount(count || 0);

      return data;
    } catch {
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!supabase || !session?.user?.id) {
      setUnreadCount(0);
      return;
    }
    const { count } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', session.user.id)
      .eq('is_read', false);
    setUnreadCount(count || 0);
  }, [session?.user?.id]);

  const refreshCompanySettings = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from('company_settings').select('*').eq('id', 1).maybeSingle();
    if (data) setCompanySettings(data);
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setLoading(false);
      const urlIsRecovery = readRecoveryFromLocation();
      if (event === 'PASSWORD_RECOVERY' || urlIsRecovery) {
        recoveryActiveRef.current = true;
        setRecoverySession(true);
      } else if (event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        recoveryActiveRef.current = false;
        setRecoverySession(false);
      } else if (event === 'SIGNED_IN' && !recoveryActiveRef.current) {
        setRecoverySession(false);
      }
      if (!nextSession?.user) {
        setProfile(null);
        setUnreadCount(0);
      }
    });

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setInitializationError(error.message);
        } else {
          setSession(data.session);
          if (readRecoveryFromLocation()) {
            recoveryActiveRef.current = true;
            setRecoverySession(true);
          }
        }
        setLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        setInitializationError(error.message || 'Unable to restore your session.');
        setLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      loadProfileData(session.user.id);
    }
  }, [session?.user?.id, loadProfileData]);

  const role = profile?.role === 'admin' ? 'admin' : 'employee';
  const isAdmin = role === 'admin' && profile?.employment_status === 'active';
  const timezone = companySettings?.timezone || 'Asia/Kolkata';

  const value = useMemo(() => ({
    user: session?.user ?? null,
    session,
    profile,
    companySettings,
    role,
    isAdmin,
    timezone,
    unreadCount,
    schemaMissing,
    loading: loading || (Boolean(session?.user) && profileLoading && !profile),
    configured: isSupabaseConfigured,
    initializationError,
    recoverySession,
    clearRecoverySession: () => {
      recoveryActiveRef.current = false;
      setRecoverySession(false);
    },
    refreshProfile: () => loadProfileData(session?.user?.id),
    refreshUnreadCount,
    refreshCompanySettings,
    async signUp({ name, email, password, companyName }) {
      const client = requireSupabase();
      const metadata = { full_name: name.trim() };
      if (companyName && companyName.trim()) {
        metadata.company_name = companyName.trim();
      }
      const { data, error } = await client.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: metadata,
          emailRedirectTo: getRedirectUrl('login?verified=1'),
        },
      });
      if (error) throw error;
      return data;
    },
    async signIn({ email, password, remember }) {
      const client = requireSupabase();
      setRememberSession(remember);
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      return data;
    },
    async resendSignupVerification(email) {
      const client = requireSupabase();
      const { error } = await client.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: getRedirectUrl('login?verified=1') },
      });
      if (error) throw error;
    },
    async signOut() {
      const client = requireSupabase();
      const { error } = await client.auth.signOut();
      if (error) throw error;
      setProfile(null);
      setUnreadCount(0);
    },
    async sendPasswordReset(email) {
      const client = requireSupabase();
      const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: getRedirectUrl('reset-password'),
      });
      if (error) throw error;
    },
    async updatePassword(password) {
      const client = requireSupabase();
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
    },
    async getProfile(userId) {
      const client = requireSupabase();
      return client.from('profiles').select('full_name').eq('id', userId).maybeSingle();
    },
  }), [
    session,
    profile,
    companySettings,
    role,
    isAdmin,
    timezone,
    unreadCount,
    schemaMissing,
    loading,
    profileLoading,
    initializationError,
    recoverySession,
    loadProfileData,
    refreshUnreadCount,
    refreshCompanySettings,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
