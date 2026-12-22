import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Save, Shield, User } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { updateOwnProfile } from '../services/employeeService';
import { updateCompanySettings } from '../services/settingsService';
import { TIMEZONES, WEEKDAYS } from '../utils/constants';
import { getPasswordError } from '../lib/validation';

const inputCls =
  'w-full rounded-lg border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 disabled:cursor-not-allowed disabled:bg-white/[0.04] disabled:text-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-semibold text-zinc-300';

export default function SettingsPage() {
  const {
    user,
    profile,
    companySettings,
    isAdmin,
    configured,
    schemaMissing,
    refreshProfile,
    refreshCompanySettings,
    updatePassword,
  } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = useState('profile');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const [profileForm, setProfileForm] = useState({
    full_name: '',
    phone: '',
    avatar_url: '',
    email_leave: true,
    email_attendance: false,
    in_app: true,
  });

  const [passwordForm, setPasswordForm] = useState({
    password: '',
    confirmPassword: '',
  });

  const [companyForm, setCompanyForm] = useState({
    company_name: 'Employee Portal',
    company_logo_url: '',
    timezone: 'Asia/Kolkata',
    default_work_start: '09:30',
    default_work_end: '18:30',
    default_break_minutes: 60,
    weekly_off_days: [7],
    grace_period_minutes: 10,
    late_threshold_minutes: 15,
    half_day_threshold_minutes: 240,
    casual_leave_quota: 12,
    sick_leave_quota: 12,
    personal_leave_quota: 6,
    email_notifications_enabled: true,
    attendance_notifications_enabled: false,
  });

  useEffect(() => {
    if (profile) {
      setProfileForm({
        full_name: profile.full_name || '',
        phone: profile.phone || '',
        avatar_url: profile.avatar_url || '',
        email_leave: profile.notification_preferences?.email_leave ?? true,
        email_attendance: profile.notification_preferences?.email_attendance ?? false,
        in_app: profile.notification_preferences?.in_app ?? true,
      });
    }
  }, [profile]);

  useEffect(() => {
    if (companySettings) {
      setCompanyForm({
        company_name: companySettings.company_name || 'Employee Portal',
        company_logo_url: companySettings.company_logo_url || '',
        timezone: companySettings.timezone || 'Asia/Kolkata',
        default_work_start: (companySettings.default_work_start || '09:30').slice(0, 5),
        default_work_end: (companySettings.default_work_end || '18:30').slice(0, 5),
        default_break_minutes: companySettings.default_break_minutes ?? 60,
        weekly_off_days: companySettings.weekly_off_days || [7],
        grace_period_minutes: companySettings.grace_period_minutes ?? 10,
        late_threshold_minutes: companySettings.late_threshold_minutes ?? 15,
        half_day_threshold_minutes: companySettings.half_day_threshold_minutes ?? 240,
        casual_leave_quota: companySettings.casual_leave_quota ?? 12,
        sick_leave_quota: companySettings.sick_leave_quota ?? 12,
        personal_leave_quota: companySettings.personal_leave_quota ?? 6,
        email_notifications_enabled: companySettings.email_notifications_enabled ?? true,
        attendance_notifications_enabled: companySettings.attendance_notifications_enabled ?? false,
      });
    }
  }, [companySettings]);

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (profileForm.avatar_url && !/^https?:\/\//i.test(profileForm.avatar_url.trim())) {
        throw new Error('Avatar URL must start with http:// or https://.');
      }
      await updateOwnProfile(user.id, {
        full_name: profileForm.full_name,
        phone: profileForm.phone,
        avatar_url: profileForm.avatar_url,
        notification_preferences: {
          email_leave: profileForm.email_leave,
          email_attendance: profileForm.email_attendance,
          in_app: profileForm.in_app,
        },
      });
      await refreshProfile();
      toast.success('Profile and notification preferences updated.');
    } catch (err) {
      const msg = err?.message || 'Unable to update profile.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    const pwdError = getPasswordError(passwordForm.password);
    if (pwdError) {
      setError(pwdError);
      toast.error(pwdError);
      return;
    }
    if (passwordForm.password !== passwordForm.confirmPassword) {
      const msg = 'Passwords do not match.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await updatePassword(passwordForm.password);
      setPasswordForm({ password: '', confirmPassword: '' });
      toast.success('Your password has been updated securely.');
    } catch (err) {
      const msg = err?.message || 'Unable to update password.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompany = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (companyForm.company_logo_url && !/^https?:\/\//i.test(companyForm.company_logo_url.trim())) {
        throw new Error('Company logo URL must start with http:// or https://.');
      }
      await updateCompanySettings(
        {
          ...companyForm,
          default_break_minutes: Number(companyForm.default_break_minutes),
          grace_period_minutes: Number(companyForm.grace_period_minutes),
          late_threshold_minutes: Number(companyForm.late_threshold_minutes),
          half_day_threshold_minutes: Number(companyForm.half_day_threshold_minutes),
          casual_leave_quota: Number(companyForm.casual_leave_quota),
          sick_leave_quota: Number(companyForm.sick_leave_quota),
          personal_leave_quota: Number(companyForm.personal_leave_quota),
        },
        user.id,
      );
      await refreshCompanySettings();
      toast.success('Company settings saved.');
    } catch (err) {
      const msg = err?.message || 'Unable to save company settings.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const toggleWeeklyOff = (iso) => {
    const exists = companyForm.weekly_off_days.includes(iso);
    const next = exists
      ? companyForm.weekly_off_days.filter((d) => d !== iso)
      : [...companyForm.weekly_off_days, iso].sort((a, b) => a - b);
    setCompanyForm({ ...companyForm, weekly_off_days: next });
  };

  const tabs = [
    { id: 'profile', label: 'Profile & Preferences', icon: User },
    { id: 'security', label: 'Change Password', icon: Lock },
    ...(isAdmin ? [{ id: 'company', label: 'Company Policies', icon: Shield }] : []),
  ];

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage your profile, password, notification preferences, and company policies.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 max-w-3xl rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      <div className="mb-6 overflow-x-auto pb-1">
        <div className="inline-flex min-w-max rounded-xl border border-white/[0.08] bg-[#08080A] p-1">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-medium transition-all ${
                  active
                    ? 'bg-[#18181D] text-white ring-1 ring-white/10'
                    : 'text-zinc-400 hover:text-white'
                }`}
                onClick={() => {
                  setTab(item.id);
                  setError('');
                }}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'profile' && (
        <section className="max-w-3xl rounded-xl border border-white/[0.08] bg-[#0E0E10]">
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-6 py-4">
            <User className="h-4 w-4 text-orange-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Personal Information</h2>
              <p className="text-xs text-zinc-400">Update how your profile appears across Employee Portal.</p>
            </div>
          </div>
          <form className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2" onSubmit={handleSaveProfile}>
            <div>
              <label htmlFor="prof-name" className={labelCls}>Full name</label>
              <input
                id="prof-name"
                className={inputCls}
                required
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className={labelCls}>Phone number</label>
              <input
                id="prof-phone"
                className={inputCls}
                placeholder="+91 ..."
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="prof-email" className={labelCls}>Email address (read-only)</label>
              <input id="prof-email" className={inputCls} value={user?.email || ''} disabled />
            </div>
            <div>
              <label htmlFor="prof-emp-id" className={labelCls}>Employee ID (assigned by admin)</label>
              <input
                id="prof-emp-id"
                className={`${inputCls} font-mono`}
                value={profile?.employee_id || 'Not assigned'}
                disabled
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="prof-avatar" className={labelCls}>Profile picture URL (https://)</label>
              <input
                id="prof-avatar"
                className={inputCls}
                placeholder="https://..."
                value={profileForm.avatar_url}
                onChange={(e) => setProfileForm({ ...profileForm, avatar_url: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2 pt-2">
              <span className={labelCls}>Notification Preferences</span>
              <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#08080A] p-4">
                <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-white/20 accent-orange-500"
                    checked={profileForm.email_leave}
                    onChange={(e) => setProfileForm({ ...profileForm, email_leave: e.target.checked })}
                  />
                  Email alerts for leave submissions and decisions
                </label>
                <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-white/20 accent-orange-500"
                    checked={profileForm.email_attendance}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, email_attendance: e.target.checked })
                    }
                  />
                  Email alerts for attendance reminders
                </label>
                <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-white/20 accent-orange-500"
                    checked={profileForm.in_app}
                    onChange={(e) => setProfileForm({ ...profileForm, in_app: e.target.checked })}
                  />
                  In-app notifications
                </label>
              </div>
            </div>

            <div className="sm:col-span-2 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={saving || !configured || schemaMissing}
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'security' && (
        <section className="max-w-lg rounded-xl border border-white/[0.08] bg-[#0E0E10]">
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-6 py-4">
            <Lock className="h-4 w-4 text-orange-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Change Password</h2>
              <p className="text-xs text-zinc-400">Choose a strong password to keep your account protected.</p>
            </div>
          </div>
          <form className="space-y-4 p-6" onSubmit={handlePasswordChange}>
            <div>
              <label htmlFor="sec-pwd" className={labelCls}>New password</label>
              <div className="relative">
                <input
                  id="sec-pwd"
                  type={showNewPwd ? 'text' : 'password'}
                  className={`${inputCls} pr-10`}
                  required
                  autoComplete="new-password"
                  value={passwordForm.password}
                  onChange={(e) => setPasswordForm({ ...passwordForm, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-500 hover:text-zinc-200"
                  aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                >
                  {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-zinc-500">
                At least 8 characters with uppercase, lowercase, number, and symbol.
              </p>
            </div>

            <div>
              <label htmlFor="sec-confirm" className={labelCls}>Confirm new password</label>
              <div className="relative">
                <input
                  id="sec-confirm"
                  type={showConfirmPwd ? 'text' : 'password'}
                  className={`${inputCls} pr-10`}
                  required
                  autoComplete="new-password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                  }
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPwd((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-500 hover:text-zinc-200"
                  aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={saving || !configured}
              >
                <Save className="h-4 w-4" />
                {saving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'company' && isAdmin && (
        <section className="max-w-3xl rounded-xl border border-white/[0.08] bg-[#0E0E10]">
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-6 py-4">
            <Shield className="h-4 w-4 text-orange-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Company &amp; Policy Settings</h2>
              <p className="text-xs text-zinc-400">Organization defaults for shifts, leave quotas, and email delivery.</p>
            </div>
          </div>
          <form className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2" onSubmit={handleSaveCompany}>
            <div>
              <label htmlFor="co-name" className={labelCls}>Company name</label>
              <input
                id="co-name"
                className={inputCls}
                required
                value={companyForm.company_name}
                onChange={(e) => setCompanyForm({ ...companyForm, company_name: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="co-tz" className={labelCls}>Company timezone</label>
              <select
                id="co-tz"
                className={inputCls}
                value={companyForm.timezone}
                onChange={(e) => setCompanyForm({ ...companyForm, timezone: e.target.value })}
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="co-logo" className={labelCls}>Company logo URL (https://)</label>
              <input
                id="co-logo"
                className={inputCls}
                placeholder="https://..."
                value={companyForm.company_logo_url}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, company_logo_url: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="co-start" className={labelCls}>Default work start</label>
              <input
                id="co-start"
                type="time"
                className={`${inputCls} tabular-nums`}
                value={companyForm.default_work_start}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, default_work_start: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="co-end" className={labelCls}>Default work end</label>
              <input
                id="co-end"
                type="time"
                className={`${inputCls} tabular-nums`}
                value={companyForm.default_work_end}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, default_work_end: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="co-break" className={labelCls}>Default unpaid break (minutes)</label>
              <input
                id="co-break"
                type="number"
                min="0"
                max="240"
                className={`${inputCls} tabular-nums`}
                value={companyForm.default_break_minutes}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, default_break_minutes: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="co-grace" className={labelCls}>Grace period (minutes)</label>
              <input
                id="co-grace"
                type="number"
                min="0"
                max="120"
                className={`${inputCls} tabular-nums`}
                value={companyForm.grace_period_minutes}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, grace_period_minutes: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="co-late" className={labelCls}>Late threshold (minutes)</label>
              <input
                id="co-late"
                type="number"
                min="0"
                max="240"
                className={`${inputCls} tabular-nums`}
                value={companyForm.late_threshold_minutes}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, late_threshold_minutes: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="co-half" className={labelCls}>Half-day threshold (minutes)</label>
              <input
                id="co-half"
                type="number"
                min="60"
                max="720"
                className={`${inputCls} tabular-nums`}
                value={companyForm.half_day_threshold_minutes}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, half_day_threshold_minutes: e.target.value })
                }
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
              <div>
                <label htmlFor="co-casual" className={labelCls}>Annual Casual Leave</label>
                <input
                  id="co-casual"
                  type="number"
                  min="0"
                  className={`${inputCls} tabular-nums`}
                  value={companyForm.casual_leave_quota}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, casual_leave_quota: e.target.value })
                  }
                />
              </div>
              <div>
                <label htmlFor="co-sick" className={labelCls}>Annual Sick Leave</label>
                <input
                  id="co-sick"
                  type="number"
                  min="0"
                  className={`${inputCls} tabular-nums`}
                  value={companyForm.sick_leave_quota}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, sick_leave_quota: e.target.value })
                  }
                />
              </div>
              <div>
                <label htmlFor="co-personal" className={labelCls}>Annual Personal Leave</label>
                <input
                  id="co-personal"
                  type="number"
                  min="0"
                  className={`${inputCls} tabular-nums`}
                  value={companyForm.personal_leave_quota}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, personal_leave_quota: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="sm:col-span-2 pt-1">
              <span className={labelCls}>Weekly holidays (weekly offs)</span>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => {
                  const active = companyForm.weekly_off_days.includes(day.iso);
                  return (
                    <button
                      key={day.iso}
                      type="button"
                      onClick={() => toggleWeeklyOff(day.iso)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-orange-500 bg-orange-500 text-zinc-950 shadow-sm'
                          : 'border-white/10 bg-[#08080A] text-zinc-300 hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2 space-y-2.5 rounded-xl border border-white/[0.08] bg-[#08080A] p-4">
              <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-white/20 accent-orange-500"
                  checked={companyForm.email_notifications_enabled}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      email_notifications_enabled: e.target.checked,
                    })
                  }
                />
                Enable Brevo transactional email notifications (invitations &amp; leave updates)
              </label>
              <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-white/20 accent-orange-500"
                  checked={companyForm.attendance_notifications_enabled}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      attendance_notifications_enabled: e.target.checked,
                    })
                  }
                />
                Enable optional attendance reminder emails
              </label>
            </div>

            <div className="sm:col-span-2 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={saving || !configured || schemaMissing}
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Company Policies'}
              </button>
            </div>
          </form>
        </section>
      )}
    </AppShell>
  );
}
