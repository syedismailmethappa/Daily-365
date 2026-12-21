import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { sendBrevoEmail } from '../_shared/brevo.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const appUrl = Deno.env.get('APP_URL')?.trim() || '';

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Server environment is missing Supabase credentials.' }, 500);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Missing Authorization header.' }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData?.user) {
    return jsonResponse({ error: 'Unauthorized request.' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const { data: callerProfile } = await adminClient
    .from('profiles')
    .select('id, role, employment_status')
    .eq('id', userData.user.id)
    .single();

  if (!callerProfile || callerProfile.role !== 'admin' || callerProfile.employment_status !== 'active') {
    return jsonResponse({ error: 'Forbidden: only active administrators can invite employees.' }, 403);
  }

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const fullName = typeof body?.full_name === 'string' ? body.full_name.trim() : '';
  const employeeId = typeof body?.employee_id === 'string' && body.employee_id.trim() ? body.employee_id.trim() : null;
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
  const designation = typeof body?.designation === 'string' ? body.designation.trim() : '';
  const departmentId = body?.department_id || null;
  const workScheduleId = body?.work_schedule_id || null;
  const joiningDate = typeof body?.joining_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.joining_date)
    ? body.joining_date
    : new Date().toISOString().slice(0, 10);
  const role = body?.role === 'admin' ? 'admin' : 'employee';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: 'Enter a valid employee email address.' }, 400);
  }
  if (fullName.length < 2) {
    return jsonResponse({ error: 'Enter the employee full name.' }, 400);
  }

  const redirectTo = appUrl ? `${appUrl.replace(/\/$/, '')}/reset-password` : undefined;
  const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo,
  });

  if (inviteError || !inviteData?.user) {
    return jsonResponse({ error: inviteError?.message || 'Unable to invite employee.' }, 400);
  }

  const newUserId = inviteData.user.id;
  const { error: profileError } = await adminClient
    .from('profiles')
    .upsert({
      id: newUserId,
      email,
      full_name: fullName,
      employee_id: employeeId,
      phone,
      designation,
      department_id: departmentId,
      work_schedule_id: workScheduleId,
      joining_date: joiningDate,
      role,
      employment_status: 'invited',
    }, { onConflict: 'id' });

  if (profileError) {
    return jsonResponse({ error: profileError.message }, 400);
  }

  await adminClient.from('audit_logs').insert({
    actor_id: callerProfile.id,
    action: 'employee_invited',
    entity_type: 'profiles',
    entity_id: newUserId,
    details: { email, full_name: fullName, employee_id: employeeId, role },
  });

  // Optionally send branded Brevo welcome/invite email (non-blocking if Brevo secrets aren't set yet)
  let emailResult = null;
  try {
    const { data: settings } = await adminClient
      .from('company_settings')
      .select('company_name, email_notifications_enabled')
      .eq('id', 1)
      .maybeSingle();

    if (settings?.email_notifications_enabled !== false) {
      emailResult = await sendBrevoEmail({
        toEmail: email,
        toName: fullName,
        template: 'employee_invite',
        data: {
          employeeName: fullName,
          email,
          designation,
          companyName: settings?.company_name || 'Daily 365',
        },
      });
    }
  } catch (err) {
    emailResult = { sent: false, error: err instanceof Error ? err.message : 'Email notification failed.' };
  }

  return jsonResponse({ ok: true, userId: newUserId, emailResult });
});
