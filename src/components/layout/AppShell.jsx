import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatShortDate } from '../../utils/date';
import BrandLogo from '../common/BrandLogo';
import SetupBanner from '../common/SetupBanner';

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/employees': 'Employees',
  '/attendance': 'Attendance',
  '/leave': 'Leave Management',
  '/schedules': 'Work Schedules',
  '/reports': 'Reports & Analytics',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
};

export default function AppShell({ children, pageTitle, searchValue, onSearchChange }) {
  const { user, profile, companySettings, isAdmin, timezone, unreadCount, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('d365_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const menuRef = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('d365_sidebar_collapsed', collapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const companyName = companySettings?.company_name || 'Employee Portal';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';

  const currentTitle = pageTitle || ROUTE_TITLES[location.pathname] || 'Dashboard';

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/employees', label: 'Employees', icon: Users, show: isAdmin },
    { to: '/attendance', label: 'Attendance', icon: Clock, show: true },
    { to: '/leave', label: 'Leave Management', icon: CalendarDays, show: true },
    { to: '/schedules', label: 'Work Schedules', icon: CalendarClock, show: isAdmin },
    { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, show: isAdmin },
  ].filter((item) => item.show);

  const secondaryItems = [
    { to: '/notifications', label: 'Notifications', icon: Bell, count: unreadCount },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const handleLogout = async () => {
    setMenuOpen(false);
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

  const renderNavItem = (item) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        title={collapsed ? item.label : undefined}
        onClick={() => setDrawerOpen(false)}
        className={({ isActive }) =>
          `group flex items-center rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
            collapsed ? 'justify-center px-2.5 py-2.5' : 'gap-2.5 px-3 py-2'
          } ${
            isActive
              ? 'bg-orange-500/15 text-orange-400 ring-1 ring-inset ring-orange-500/25'
              : 'text-zinc-400 hover:bg-white/[0.05] hover:text-white'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-orange-400' : 'text-zinc-500 group-hover:text-zinc-200'}`} />
            {!collapsed && <span className="truncate">{item.label}</span>}
            {!collapsed && item.count > 0 && (
              <span className="ml-auto rounded-md bg-orange-500 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-zinc-950 tabular-nums">
                {item.count > 99 ? '99+' : item.count}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen bg-[#060606] text-zinc-100 flex [color-scheme:dark]">
      {/* Mobile overlay */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-[2px] lg:hidden no-print"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Obsidian collapsible sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`no-print fixed inset-y-0 left-0 z-50 flex flex-col border-r border-white/[0.08] bg-[#0E0E10] transition-all duration-200 ease-out ${
          collapsed ? 'w-[72px]' : 'w-[256px]'
        } ${drawerOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className={`flex h-16 shrink-0 items-center border-b border-white/[0.08] ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
          <Link to="/dashboard" className="min-w-0" onClick={() => setDrawerOpen(false)}>
            <BrandLogo compact={collapsed} name={companyName} logoUrl={companySettings?.company_logo_url} />
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="hidden lg:inline-flex rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-white transition-colors"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden lg:flex justify-center pt-3">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-white transition-colors"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[11px] font-medium text-zinc-500">Workspace</p>
            )}
            {navItems.map(renderNavItem)}
          </div>

          <div className="space-y-1 border-t border-white/[0.08] pt-4">
            {!collapsed && (
              <p className="px-3 pb-1 text-[11px] font-medium text-zinc-500">Account</p>
            )}
            {secondaryItems.map(renderNavItem)}
          </div>
        </nav>

        {/* Bottom user profile card */}
        <div className="border-t border-white/[0.08] p-3">
          <div className={`flex items-center rounded-xl bg-[#08080A] border border-white/[0.08] ${collapsed ? 'justify-center p-2' : 'gap-2.5 p-2.5'}`}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-xs font-semibold text-zinc-950 overflow-hidden">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={displayName} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              ) : initials}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-white">{displayName}</p>
                <p className="truncate text-[11px] text-zinc-400">{isAdmin ? 'Administrator' : 'Employee'}</p>
              </div>
            )}
            {!collapsed && (
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-red-400 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main viewport */}
      <div className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ease-out ${collapsed ? 'lg:ml-[72px]' : 'lg:ml-[256px]'}`}>
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0E0E10]/90 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#08080A] text-zinc-300 hover:bg-white/[0.06] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <span className="hidden sm:inline truncate">{companyName}</span>
                <span className="hidden sm:inline">/</span>
                <span className="font-medium text-zinc-100 truncate">{currentTitle}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="relative hidden md:flex items-center w-60 lg:w-72">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-500" />
              <input
                type="search"
                value={activeSearch}
                onChange={handleSearch}
                onKeyDown={handleSearchSubmit}
                placeholder={isAdmin ? 'Search employees...' : 'Search attendance...'}
                aria-label="Search"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#08080A] pl-9 pr-3 text-[13px] text-white placeholder:text-zinc-500 outline-none transition-all focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <span className="hidden xl:inline-flex text-xs font-medium text-zinc-400 whitespace-nowrap tabular-nums">
              {formatShortDate(new Date(), timezone)}
            </span>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#08080A] text-zinc-400 hover:bg-white/[0.06] hover:text-white transition-colors"
            >
              <Bell className="h-[17px] w-[17px]" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-bold text-zinc-950 tabular-nums">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#08080A] py-1 pl-1 pr-2.5 text-left hover:bg-white/[0.06] transition-colors"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-[11px] font-semibold text-zinc-950 overflow-hidden">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt={displayName} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  ) : initials}
                </div>
                <span className="hidden sm:inline max-w-[110px] truncate text-[13px] font-medium text-zinc-200">
                  {displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="animate-fade-up absolute right-0 mt-2 w-56 rounded-xl border border-white/10 bg-[#121215] p-1.5 shadow-2xl shadow-black/60"
                >
                  <div className="px-3 py-2 border-b border-white/[0.08] mb-1">
                    <p className="truncate text-sm font-semibold text-white">{displayName}</p>
                    <p className="truncate text-xs text-zinc-400">{user?.email}</p>
                  </div>
                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-zinc-200 hover:bg-white/[0.06]"
                  >
                    <User className="h-4 w-4 text-zinc-500" />
                    Profile & Settings
                  </Link>
                  <Link
                    to="/notifications"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-zinc-200 hover:bg-white/[0.06]"
                  >
                    <Bell className="h-4 w-4 text-zinc-500" />
                    Notifications
                    {unreadCount > 0 && (
                      <span className="ml-auto text-xs font-semibold text-orange-400 tabular-nums">{unreadCount}</span>
                    )}
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-lg border-t border-white/[0.08] px-3 pt-2.5 pb-2 text-[13px] font-medium text-red-400 hover:bg-red-500/10"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 animate-fade-up">
          <SetupBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
