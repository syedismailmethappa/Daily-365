import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { type EmailTemplate, sendBrevoEmail } from '../_shared/brevo.ts';

const ALLOWED_TEMPLATES: EmailTemplate[] = [
  'employee_invite',
  'welcome',
  'leave_submitted',
  'leave_approved',
  'leave_rejected',
  'attendance_notice',
];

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
    .select('id, role, full_name, email, employment_status')
    .eq('id', userData.user.id)
    .single();

  if (!callerProfile || callerProfile.employment_status !== 'active') {
    return jsonResponse({ error: 'Account is not active.' }, 403);
  }

  const body = await req.json().catch(() => null);
  const template = body?.template as EmailTemplate;
  const data = (body?.data && typeof body.data === 'object') ? body.data : {};

  if (!ALLOWED_TEMPLATES.includes(template)) {
    return jsonResponse({ error: 'Invalid email template.' }, 400);
  }

  // Employees may ONLY trigger leave_submitted notifications to active admins (prevents open email relay)
  if (callerProfile.role !== 'admin') {
    if (template !== 'leave_submitted') {
      return jsonResponse({ error: 'Forbidden: admin permission required for this email template.' }, 403);
    }

    const { data: admins } = await adminClient
      .from('profiles')
      .select('email, full_name')
      .eq('role', 'admin')
      .eq('employment_status', 'active');

    const results = [];
    for (const admin of admins || []) {
      if (!admin.email) continue;
      results.push(
        await sendBrevoEmail({
          toEmail: admin.email,
          toName: admin.full_name,
          template: 'leave_submitted',
          data: { ...data, employeeName: callerProfile.full_name || callerProfile.email },
        }),
      );
    }
    return jsonResponse({ ok: true, results });
  }

  const toEmail = typeof body?.toEmail === 'string' ? body.toEmail.trim().toLowerCase() : '';
  if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    return jsonResponse({ error: 'A valid recipient email is required.' }, 400);
  }

  try {
    const result = await sendBrevoEmail({
      toEmail,
      toName: typeof body?.toName === 'string' ? body.toName : undefined,
      template,
      data,
    });
    return jsonResponse({ ok: true, ...result });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Email delivery failed.' }, 502);
  }
});
