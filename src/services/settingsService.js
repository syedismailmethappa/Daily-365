import { supabase } from '../lib/supabase';

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  return supabase;
}

export async function fetchWorkSchedules() {
  const client = requireClient();
  const { data, error } = await client
    .from('work_schedules')
    .select('*, department:departments(id, name)')
    .order('is_default', { ascending: false })
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function saveWorkSchedule(payload) {
  const client = requireClient();
  const record = {
    name: payload.name.trim(),
    start_time: payload.start_time,
    end_time: payload.end_time,
    is_overnight: Boolean(payload.is_overnight),
    break_duration_minutes: Number(payload.break_duration_minutes || 0),
    weekly_working_days: payload.weekly_working_days || [1, 2, 3, 4, 5, 6],
    grace_period_minutes: Number(payload.grace_period_minutes || 0),
    late_threshold_minutes: Number(payload.late_threshold_minutes || 0),
    half_day_threshold_minutes: Number(payload.half_day_threshold_minutes || 240),
    department_id: payload.department_id || null,
    is_default: Boolean(payload.is_default),
  };

  if (payload.id) {
    const { data, error } = await client.from('work_schedules').update(record).eq('id', payload.id).select('*').single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await client.from('work_schedules').insert(record).select('*').single();
  if (error) throw error;
  return data;
}

export async function deleteWorkSchedule(id) {
  const client = requireClient();
  const { error } = await client.from('work_schedules').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchHolidays(year) {
  const client = requireClient();
  let query = client.from('holidays').select('*').order('holiday_date', { ascending: true });
  if (year) {
    query = query.gte('holiday_date', `${year}-01-01`).lte('holiday_date', `${year}-12-31`);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function saveHoliday(payload) {
  const client = requireClient();
  const record = {
    name: payload.name.trim(),
    holiday_date: payload.holiday_date,
    holiday_type: payload.holiday_type || 'public',
    description: payload.description?.trim() || '',
  };
  if (payload.id) {
    const { data, error } = await client.from('holidays').update(record).eq('id', payload.id).select('*').single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await client.from('holidays').insert(record).select('*').single();
  if (error) throw error;
  return data;
}

export async function deleteHoliday(id) {
  const client = requireClient();
  const { error } = await client.from('holidays').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchCompanySettings() {
  const client = requireClient();
  const { data, error } = await client.from('company_settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateCompanySettings(updates, userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('company_settings')
    .update({ ...updates, updated_by: userId || null })
    .eq('id', 1)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function fetchNotifications(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('recipient_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(id) {
  const client = requireClient();
  const { error } = await client.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId) {
  const client = requireClient();
  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('recipient_id', userId)
    .eq('is_read', false);
  if (error) throw error;
}

export async function deleteNotification(id) {
  const client = requireClient();
  const { error } = await client.from('notifications').delete().eq('id', id);
  if (error) throw error;
}
