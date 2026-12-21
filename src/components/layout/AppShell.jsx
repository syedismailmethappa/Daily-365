import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CalendarDays,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatDisplayDate } from '../../utils/date';
import SetupBanner from '../common/SetupBanner';

export default function AppShell({ children, searchValue, onSearchChange }) {
  const { user, profile, companySettings, isAdmin, timezone, unreadCount, signOut } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const companyName = companySettings?.company_name || 'Daily 365';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/employees', label: 'Employees', icon: Users, show: isAdmin },
    { to: '/attendance', label: 'Attendance', icon: Clock, show: true },
    { to: '/leave', label: 'Leave Management', icon: CalendarDays, show: true },
    { to: '/schedules', label: 'Work Schedules', icon: CalendarClock, show: isAdmin },
    { to: '/reports', label: 'Reports', icon: BarChart3, show: isAdmin },
    { to: '/notifications', label: 'Notifications', icon: Bell, show: true, count: unreadCount },
    { to: '/settings', label: 'Settings', icon: Settings, show: true },
  ].filter((item) => item.show);

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      navigate('/login', { replace: true });
    }
  };

  const handleSearch = (event) => {
    const value = event.target.value;
    if (onSearchChange) {
      onSearchChange(value);
    } else {
      setGlobalQuery(value);
    }
  };

  const handleSearchSubmit = (event) => {
    if (event.key === 'Enter' && !onSearchChange && globalQuery.trim()) {
      navigate(isAdmin ? `/employees?q=${encodeURIComponent(globalQuery.trim())}` : `/attendance?q=${encodeURIComponent(globalQuery.trim())}`);
    }
  };

  const activeSearch = onSearchChange ? (searchValue ?? '') : globalQuery;

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${drawerOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-header">
          <Link to="/dashboard" className="sidebar-brand" onClick={() => setDrawerOpen(false)}>
            <div className="sidebar-logo">
              {companySettings?.company_logo_url ? (
                <img
                  src={companySettings.company_logo_url}
                  alt={companyName}
                  referrerPolicy="no-referrer"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 9 }}
                />
              ) : '365'}
            </div>
            <div className="sidebar-brand-text">
              <span className="sidebar-brand-name">{companyName}</span>
              <span className="sidebar-brand-tag">Every Day Counts.</span>
            </div>
          </Link>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Workspace</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.count > 0 && <span className="nav-item-count">{item.count}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="nav-item" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <span className="topbar-date">{formatDisplayDate(new Date(), timezone)}</span>
            <div className="topbar-search">
              <Search size={15} />
              <input
                type="search"
                value={activeSearch}
                onChange={handleSearch}
                onKeyDown={handleSearchSubmit}
                placeholder={isAdmin ? 'Search employees or records...' : 'Search attendance...'}
                aria-label="Search"
              />
            </div>
          </div>

          <div className="topbar-right">
            <Link to="/notifications" className="icon-btn" aria-label="Notifications">
              <Bell size={17} />
              {unreadCount > 0 && <span className="icon-btn-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </Link>
            <Link to="/settings" className="topbar-profile">
              <div className="avatar">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt={displayName} referrerPolicy="no-referrer" />
                ) : initials}
              </div>
              <div className="profile-meta">
                <strong>{displayName}</strong>
                <span>{isAdmin ? 'Administrator' : 'Employee'}</span>
              </div>
            </Link>
          </div>
        </header>

        <main className="page-content">
          <SetupBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
