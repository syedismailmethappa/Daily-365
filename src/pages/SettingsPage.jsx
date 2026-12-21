import { useEffect, useState } from 'react';
import { Lock, Save, Shield, User } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import { useAuth } from '../context/AuthContext';
import { updateOwnProfile } from '../services/employeeService';
import { updateCompanySettings } from '../services/settingsService';
import { TIMEZONES, WEEKDAYS } from '../utils/constants';
import { getPasswordError } from '../lib/validation';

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

  const [tab, setTab] = useState('profile');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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
    company_name: 'Daily 365',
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
        company_name: companySettings.company_name || 'Daily 365',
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
    setSuccess('');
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
      setSuccess('Profile and notification preferences updated.');
    } catch (err) {
      setError(err?.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    const pwdError = getPasswordError(passwordForm.password);
    if (pwdError) {
      setError(pwdError);
      return;
    }
    if (passwordForm.password !== passwordForm.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updatePassword(passwordForm.password);
      setPasswordForm({ password: '', confirmPassword: '' });
      setSuccess('Your password has been updated securely.');
    } catch (err) {
      setError(err?.message || 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompany = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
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
      setSuccess('Company settings saved.');
    } catch (err) {
      setError(err?.message || 'Unable to save company settings.');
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

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your profile, password, notification preferences, and company policies</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
          Profile & Preferences
        </button>
        <button type="button" className={`tab-btn ${tab === 'security' ? 'active' : ''}`} onClick={() => setTab('security')}>
          Change Password
        </button>
        {isAdmin && (
          <button type="button" className={`tab-btn ${tab === 'company' ? 'active' : ''}`} onClick={() => setTab('company')}>
            Company Policies
          </button>
        )}
      </div>

      {tab === 'profile' && (
        <section className="card" style={{ maxWidth: 720 }}>
          <div className="card-header">
            <h2 className="card-title"><User size={16} style={{ verticalAlign: -3, marginRight: 6 }} />Personal Information</h2>
          </div>
          <form className="form-grid" onSubmit={handleSaveProfile}>
            <div className="form-group">
              <label>Full name</label>
              <input className="input" required value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Phone number</label>
              <input className="input" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Email address (read-only)</label>
              <input className="input" value={user?.email || ''} disabled />
            </div>
            <div className="form-group">
              <label>Employee ID (assigned by admin)</label>
              <input className="input mono" value={profile?.employee_id || 'Not assigned'} disabled />
            </div>
            <div className="form-group full">
              <label>Profile picture URL (https://)</label>
              <input className="input" placeholder="https://..." value={profileForm.avatar_url} onChange={(e) => setProfileForm({ ...profileForm, avatar_url: e.target.value })} />
            </div>
            <div className="form-group full" style={{ marginTop: 6 }}>
              <label>Notification Preferences</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label className="checkbox-row">
                  <input type="checkbox" checked={profileForm.email_leave} onChange={(e) => setProfileForm({ ...profileForm, email_leave: e.target.checked })} />
                  Email alerts for leave submissions and decisions
                </label>
                <label className="checkbox-row">
                  <input type="checkbox" checked={profileForm.email_attendance} onChange={(e) => setProfileForm({ ...profileForm, email_attendance: e.target.checked })} />
                  Email alerts for attendance reminders
                </label>
                <label className="checkbox-row">
                  <input type="checkbox" checked={profileForm.in_app} onChange={(e) => setProfileForm({ ...profileForm, in_app: e.target.checked })} />
                  In-app notifications
                </label>
              </div>
            </div>
            <div className="form-group full">
              <button type="submit" className="btn btn-primary" style={{ width: 'fit-content' }} disabled={saving || !configured || schemaMissing}>
                <Save size={15} /> {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'security' && (
        <section className="card" style={{ maxWidth: 520 }}>
          <div className="card-header">
            <h2 className="card-title"><Lock size={16} style={{ verticalAlign: -3, marginRight: 6 }} />Change Password</h2>
          </div>
          <form className="form-grid" onSubmit={handlePasswordChange}>
            <div className="form-group full">
              <label>New password</label>
              <input type="password" className="input" required autoComplete="new-password" value={passwordForm.password} onChange={(e) => setPasswordForm({ ...passwordForm, password: e.target.value })} />
              <span className="meta-inline">At least 8 characters with uppercase, lowercase, number, and symbol.</span>
            </div>
            <div className="form-group full">
              <label>Confirm new password</label>
              <input type="password" className="input" required autoComplete="new-password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} />
            </div>
            <div className="form-group full">
              <button type="submit" className="btn btn-primary" style={{ width: 'fit-content' }} disabled={saving || !configured}>
                <Save size={15} /> {saving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'company' && isAdmin && (
        <section className="card" style={{ maxWidth: 780 }}>
          <div className="card-header">
            <h2 className="card-title"><Shield size={16} style={{ verticalAlign: -3, marginRight: 6 }} />Company & Policy Settings</h2>
          </div>
          <form className="form-grid" onSubmit={handleSaveCompany}>
            <div className="form-group">
              <label>Company name</label>
              <input className="input" required value={companyForm.company_name} onChange={(e) => setCompanyForm({ ...companyForm, company_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Company timezone</label>
              <select className="select" value={companyForm.timezone} onChange={(e) => setCompanyForm({ ...companyForm, timezone: e.target.value })}>
                {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
            <div className="form-group full">
              <label>Company logo URL (https://)</label>
              <input className="input" placeholder="https://..." value={companyForm.company_logo_url} onChange={(e) => setCompanyForm({ ...companyForm, company_logo_url: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Default work start</label>
              <input type="time" className="input" value={companyForm.default_work_start} onChange={(e) => setCompanyForm({ ...companyForm, default_work_start: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Default work end</label>
              <input type="time" className="input" value={companyForm.default_work_end} onChange={(e) => setCompanyForm({ ...companyForm, default_work_end: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Default unpaid break (minutes)</label>
              <input type="number" min="0" max="240" className="input" value={companyForm.default_break_minutes} onChange={(e) => setCompanyForm({ ...companyForm, default_break_minutes: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Grace period (minutes)</label>
              <input type="number" min="0" max="120" className="input" value={companyForm.grace_period_minutes} onChange={(e) => setCompanyForm({ ...companyForm, grace_period_minutes: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Late threshold (minutes)</label>
              <input type="number" min="0" max="240" className="input" value={companyForm.late_threshold_minutes} onChange={(e) => setCompanyForm({ ...companyForm, late_threshold_minutes: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Half-day threshold (minutes)</label>
              <input type="number" min="60" max="720" className="input" value={companyForm.half_day_threshold_minutes} onChange={(e) => setCompanyForm({ ...companyForm, half_day_threshold_minutes: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Annual Casual Leave Quota</label>
              <input type="number" min="0" className="input" value={companyForm.casual_leave_quota} onChange={(e) => setCompanyForm({ ...companyForm, casual_leave_quota: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Annual Sick Leave Quota</label>
              <input type="number" min="0" className="input" value={companyForm.sick_leave_quota} onChange={(e) => setCompanyForm({ ...companyForm, sick_leave_quota: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Annual Personal Leave Quota</label>
              <input type="number" min="0" className="input" value={companyForm.personal_leave_quota} onChange={(e) => setCompanyForm({ ...companyForm, personal_leave_quota: e.target.value })} />
            </div>
            <div className="form-group full">
              <label>Weekly holidays (weekly offs)</label>
              <div className="weekday-picker">
                {WEEKDAYS.map((day) => {
                  const active = companyForm.weekly_off_days.includes(day.iso);
                  return (
                    <button key={day.iso} type="button" className={`weekday-chip ${active ? 'active' : ''}`} onClick={() => toggleWeeklyOff(day.iso)}>
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="form-group full" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label className="checkbox-row">
                <input type="checkbox" checked={companyForm.email_notifications_enabled} onChange={(e) => setCompanyForm({ ...companyForm, email_notifications_enabled: e.target.checked })} />
                Enable Brevo transactional email notifications (invitations & leave updates)
              </label>
              <label className="checkbox-row">
                <input type="checkbox" checked={companyForm.attendance_notifications_enabled} onChange={(e) => setCompanyForm({ ...companyForm, attendance_notifications_enabled: e.target.checked })} />
                Enable optional attendance reminder emails
              </label>
            </div>
            <div className="form-group full">
              <button type="submit" className="btn btn-primary" style={{ width: 'fit-content' }} disabled={saving || !configured || schemaMissing}>
                <Save size={15} /> {saving ? 'Saving...' : 'Save Company Policies'}
              </button>
            </div>
          </form>
        </section>
      )}
    </AppShell>
  );
}
