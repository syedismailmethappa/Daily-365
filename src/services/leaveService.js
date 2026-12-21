import { supabase } from '../lib/supabase';
import { triggerEmail } from './emailService';

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  return supabase;
}

export async function fetchLeaveRequests({ employeeId, status } = {}) {
  const client = requireClient();
  let query = client
    .from('leave_requests')
    .select('*, profile:profiles!leave_requests_employee_id_fkey(id, full_name, employee_id, email, department_id, department:departments(id, name)), reviewer:profiles!leave_requests_reviewed_by_fkey(id, full_name)')
    .order('created_at', { ascending: false });

  if (employeeId) query = query.eq('employee_id', employeeId);
  if (status && status !== 'all') query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function submitLeaveRequest({ leaveType, startDate, endDate, reason }) {
  const client = requireClient();
  const { data, error } = await client.rpc('submit_leave_request', {
    p_leave_type: leaveType,
    p_start_date: startDate,
    p_end_date: endDate,
    p_reason: reason.trim(),
  });
  if (error) throw error;

  // Dispatch Brevo notification asynchronously via server-side Edge Function
  triggerEmail('leave_submitted', {
    data: {
      leaveType,
      startDate,
      endDate,
      days: data?.number_of_days,
      reason: reason.trim(),
    },
  }).catch(() => {});

  return data;
}

export async function reviewLeaveRequest({ leaveRequest, decision, comment }) {
  const client = requireClient();
  const { data, error } = await client.rpc('review_leave_request', {
    p_leave_id: leaveRequest.id,
    p_decision: decision,
    p_comment: comment?.trim() || '',
  });
  if (error) throw error;

  const recipientEmail = leaveRequest.profile?.email;
  if (recipientEmail) {
    triggerEmail(decision === 'approved' ? 'leave_approved' : 'leave_rejected', {
      toEmail: recipientEmail,
      toName: leaveRequest.profile?.full_name || recipientEmail,
      data: {
        employeeName: leaveRequest.profile?.full_name || recipientEmail,
        leaveType: leaveRequest.leave_type,
        startDate: leaveRequest.start_date,
        endDate: leaveRequest.end_date,
        days: leaveRequest.number_of_days,
        comment: comment?.trim() || '',
      },
    }).catch(() => {});
  }

  return data;
}
