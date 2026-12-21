import { supabase } from '../lib/supabase';

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  return supabase;
}

export async function fetchEmployees() {
  const client = requireClient();
  const { data, error } = await client
    .from('profiles')
    .select('*, department:departments(id, name), schedule:work_schedules(id, name, start_time, end_time, break_duration_minutes, is_overnight)')
    .order('full_name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function updateEmployee(id, updates) {
  const client = requireClient();
  const { data, error } = await client
    .from('profiles')
    .update(updates)
    .eq('id', id)
    .select('*, department:departments(id, name), schedule:work_schedules(id, name, start_time, end_time)')
    .single();
  if (error) throw error;
  return data;
}

export async function updateOwnProfile(id, updates) {
  const client = requireClient();
  const allowed = {};
  if ('full_name' in updates) allowed.full_name = updates.full_name.trim();
  if ('phone' in updates) allowed.phone = updates.phone.trim();
  if ('avatar_url' in updates) allowed.avatar_url = updates.avatar_url.trim();
  if ('notification_preferences' in updates) allowed.notification_preferences = updates.notification_preferences;

  const { data, error } = await client
    .from('profiles')
    .update(allowed)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function inviteEmployee(payload) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('invite-employee', {
    body: payload,
  });
  if (error) {
    throw new Error(error.message || 'Unable to invoke invite-employee Edge Function. Make sure Edge Functions are deployed.');
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

export async function fetchDepartments() {
  const client = requireClient();
  const { data, error } = await client
    .from('departments')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createDepartment(payload) {
  const client = requireClient();
  const { data, error } = await client
    .from('departments')
    .insert({
      name: payload.name.trim(),
      description: payload.description?.trim() || '',
      head_name: payload.head_name?.trim() || '',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateDepartment(id, payload) {
  const client = requireClient();
  const { data, error } = await client
    .from('departments')
    .update({
      name: payload.name.trim(),
      description: payload.description?.trim() || '',
      head_name: payload.head_name?.trim() || '',
    })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteDepartment(id) {
  const client = requireClient();
  const { error } = await client.from('departments').delete().eq('id', id);
  if (error) throw error;
}
