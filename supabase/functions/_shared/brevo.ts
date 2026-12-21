// Brevo transactional email helper for Supabase Edge Functions ONLY.
// Reads secrets from Deno.env — never exposed to Vite or browser code.

export type EmailTemplate =
  | 'employee_invite'
  | 'welcome'
  | 'leave_submitted'
  | 'leave_approved'
  | 'leave_rejected'
  | 'attendance_notice';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLayout(title: string, bodyHtml: string, cta?: { label: string; url: string }) {
  const safeUrl = cta?.url && /^https?:\/\//i.test(cta.url) ? escapeHtml(cta.url) : '';
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f4f6fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111827;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="background:#0f2342;padding:20px 28px;color:#ffffff;">
          <div style="font-size:18px;font-weight:700;letter-spacing:-0.02em;">Daily 365</div>
          <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">Every Day Counts.</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#0f172a;">${escapeHtml(title)}</h1>
          <div style="font-size:14px;line-height:1.65;color:#334155;">${bodyHtml}</div>
          ${safeUrl ? `<p style="margin:24px 0 0;"><a href="${safeUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 20px;border-radius:8px;">${escapeHtml(cta?.label ?? 'Open Daily 365')}</a></p>` : ''}
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
          Sent automatically by Daily 365 Employee Attendance Portal.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildEmailContent(template: EmailTemplate, data: Record<string, unknown>, appUrl: string) {
  const safeAppUrl = /^https?:\/\//i.test(appUrl) ? appUrl.replace(/\/$/, '') : '';
  switch (template) {
    case 'employee_invite':
      return {
        subject: `You're invited to Daily 365`,
        html: wrapLayout(
          `Welcome to ${data.companyName || 'Daily 365'}`,
          `<p>Hello ${escapeHtml(data.employeeName || 'Team member')},</p>
           <p>You have been invited to join <strong>${escapeHtml(data.companyName || 'Daily 365')}</strong> as ${escapeHtml(data.designation || 'an employee')}.</p>
           <p>Use your work email (<strong>${escapeHtml(data.email || '')}</strong>) and the invitation link sent to your inbox to set your password and start recording daily attendance.</p>`,
          safeAppUrl ? { label: 'Open Login Page', url: `${safeAppUrl}/login` } : undefined,
        ),
      };
    case 'welcome':
      return {
        subject: `Your Daily 365 account is ready`,
        html: wrapLayout(
          'Your account is active',
          `<p>Hello ${escapeHtml(data.employeeName || 'Team member')},</p>
           <p>Your Daily 365 attendance account is ready. You can check in, check out, view your monthly attendance calendar, and submit leave requests anytime.</p>`,
          safeAppUrl ? { label: 'Go to Dashboard', url: `${safeAppUrl}/dashboard` } : undefined,
        ),
      };
    case 'leave_submitted':
      return {
        subject: `Leave request submitted: ${String(data.employeeName || 'Employee')}`,
        html: wrapLayout(
          'New leave request received',
          `<p><strong>${escapeHtml(data.employeeName || 'An employee')}</strong> has submitted a <strong>${escapeHtml(data.leaveType || 'leave')}</strong> request.</p>
           <p><strong>Dates:</strong> ${escapeHtml(data.startDate)} to ${escapeHtml(data.endDate)} (${escapeHtml(data.days)} day(s))<br/>
           <strong>Reason:</strong> ${escapeHtml(data.reason || '—')}</p>`,
          safeAppUrl ? { label: 'Review Request', url: `${safeAppUrl}/leave` } : undefined,
        ),
      };
    case 'leave_approved':
      return {
        subject: `Your leave request was approved`,
        html: wrapLayout(
          'Leave request approved',
          `<p>Hello ${escapeHtml(data.employeeName || '')},</p>
           <p>Your <strong>${escapeHtml(data.leaveType || 'leave')}</strong> request from <strong>${escapeHtml(data.startDate)}</strong> to <strong>${escapeHtml(data.endDate)}</strong> (${escapeHtml(data.days)} day(s)) has been <strong>approved</strong>.</p>
           ${data.comment ? `<p><strong>Admin comment:</strong> ${escapeHtml(data.comment)}</p>` : ''}`,
          safeAppUrl ? { label: 'View Leave History', url: `${safeAppUrl}/leave` } : undefined,
        ),
      };
    case 'leave_rejected':
      return {
        subject: `Update on your leave request`,
        html: wrapLayout(
          'Leave request declined',
          `<p>Hello ${escapeHtml(data.employeeName || '')},</p>
           <p>Your <strong>${escapeHtml(data.leaveType || 'leave')}</strong> request from <strong>${escapeHtml(data.startDate)}</strong> to <strong>${escapeHtml(data.endDate)}</strong> could not be approved at this time.</p>
           ${data.comment ? `<p><strong>Admin comment:</strong> ${escapeHtml(data.comment)}</p>` : ''}`,
          safeAppUrl ? { label: 'View Leave History', url: `${safeAppUrl}/leave` } : undefined,
        ),
      };
    case 'attendance_notice':
    default:
      return {
        subject: String(data.subject || 'Daily 365 Attendance Notice'),
        html: wrapLayout(
          String(data.heading || 'Attendance Update'),
          `<p>${escapeHtml(data.message || 'There is an update to your attendance record.')}</p>`,
          safeAppUrl ? { label: 'View Attendance', url: `${safeAppUrl}/attendance` } : undefined,
        ),
      };
  }
}

export async function sendBrevoEmail(params: {
  toEmail: string;
  toName?: string;
  template: EmailTemplate;
  data: Record<string, unknown>;
}) {
  const apiKey = Deno.env.get('BREVO_API_KEY')?.trim();
  const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL')?.trim();
  const senderName = Deno.env.get('BREVO_SENDER_NAME')?.trim() || 'Daily 365';
  const appUrl = Deno.env.get('APP_URL')?.trim() || '';

  if (!apiKey || !senderEmail) {
    return { sent: false, skipped: true, reason: 'BREVO_API_KEY or BREVO_SENDER_EMAIL is not configured.' };
  }

  const { subject, html } = buildEmailContent(params.template, params.data, appUrl);

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email: params.toEmail, name: params.toName || params.toEmail }],
      subject,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorText.slice(0, 300)}`);
  }

  const payload = await response.json().catch(() => ({}));
  return { sent: true, messageId: payload?.messageId || null };
}
