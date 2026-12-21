import { supabase } from '../lib/supabase';

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  return supabase;
}

export async function checkInEmployee(notes = '') {
  const client = requireClient();
  const { data, error } = await client.rpc('employee_check_in', { p_notes: notes });
  if (error) throw error;
  return data;
}

export async function checkOutEmployee(notes = '') {
  const client = requireClient();
  const { data, error } = await client.rpc('employee_check_out', { p_notes: notes });
  if (error) throw error;
  return data;
}

export async function adminUpsertAttendance({ employeeId, workDate, checkInAt, checkOutAt, status, notes }) {
  const client = requireClient();
  const { data, error } = await client.rpc('admin_upsert_attendance', {
    p_employee_id: employeeId,
    p_work_date: workDate,
    p_check_in_at: checkInAt || null,
    p_check_out_at: checkOutAt || null,
    p_status: status,
    p_notes: notes || '',
  });
  if (error) throw error;
  return data;
}

export async function fetchOpenShift(employeeId) {
  const client = requireClient();
  const { data, error } = await client
    .from('attendance')
    .select('*')
    .eq('employee_id', employeeId)
    .not('check_in_at', 'is', null)
    .is('check_out_at', null)
    .order('check_in_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchAttendanceRange({ startDate, endDate, employeeId, status }) {
  const client = requireClient();
  let query = client
    .from('attendance')
    .select('*, profile:profiles!attendance_employee_id_fkey(id, full_name, employee_id, email, designation, department_id, department:departments(id, name))')
    .gte('work_date', startDate)
    .lte('work_date', endDate)
    .order('work_date', { ascending: false })
    .order('check_in_at', { ascending: false });

  if (employeeId) query = query.eq('employee_id', employeeId);
  if (status && status !== 'all') query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchTodayAttendance(dateKey) {
  const client = requireClient();
  const { data, error } = await client
    .from('attendance')
    .select('*, profile:profiles!attendance_employee_id_fkey(id, full_name, employee_id, email, designation, department_id, department:departments(id, name))')
    .eq('work_date', dateKey)
    .order('check_in_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchAuditLogs(limit = 50) {
  const client = requireClient();
  const { data, error } = await client
    .from('audit_logs')
    .select('*, actor:profiles!audit_logs_actor_id_fkey(id, full_name, email)')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}
