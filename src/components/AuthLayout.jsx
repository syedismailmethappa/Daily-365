import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Volume2, VolumeX } from 'lucide-react';
import BrandLogo from './common/BrandLogo';
import AuthScene3D from './auth/AuthScene3D';
import { unlockOfficeAudio } from '../utils/officeAudio';

const SOUND_PREF_KEY = 'portal_ambient_sound';

export default function AuthLayout({ children, title, subtitle, eyebrow = '' }) {
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return window.localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!soundEnabled) return undefined;

    unlockOfficeAudio();
    const handleUnlock = () => {
      unlockOfficeAudio();
    };

    window.addEventListener('pointerdown', handleUnlock, { passive: true, once: true });
    window.addEventListener('keydown', handleUnlock, { passive: true, once: true });
    window.addEventListener('touchstart', handleUnlock, { passive: true, once: true });

    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
    };
  }, [soundEnabled]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_PREF_KEY, next ? 'on' : 'off');
      } catch {
        // Ignore storage errors
      }
      if (next) {
        unlockOfficeAudio();
      }
      return next;
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#060606] text-zinc-100 [color-scheme:dark]">
      {/* Full-screen interactive 3D background: employees walking into the office */}
      <div className="fixed inset-0 z-0">
        <AuthScene3D soundEnabled={soundEnabled} />
        {/* Mobile frosted smoked-glass veil vs solid black vignette on laptop/desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 backdrop-blur-[3px] bg-gradient-to-br from-white/[0.08] via-orange-500/[0.06] to-[#060606]/35 md:backdrop-blur-none md:bg-gradient-to-r md:from-[#060606]/35 md:via-[#060606]/15 md:to-[#060606]/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#060606]/35 to-transparent md:h-28 md:from-[#060606]/85"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#060606]/45 to-transparent md:h-40 md:from-[#060606]/90"
        />
      </div>

      {/* Foreground layout */}
      <div className="relative z-10 flex min-h-screen w-full flex-col justify-between px-4 py-6 sm:px-8 lg:px-14">
        {/* Top bar branding over 3D scene */}
        <header className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            aria-label="Back to office entrance"
          >
            <BrandLogo light name="Employee Portal" />
          </Link>

          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute walking sound' : 'Enable walking sound'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-orange-400/50 hover:text-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 cursor-pointer whitespace-nowrap shrink-0"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'Sound on' : 'Sound off'}</span>
          </button>
        </header>

        {/* Main stage: mobile gets frosted glass card; laptop/desktop keeps solid black card */}
        <main className="my-6 flex flex-1 items-center justify-center lg:justify-end">
          <section
            key={title}
            className="animate-auth-3d w-full max-w-[440px] rounded-2xl border border-white/20 bg-white/[0.08] px-6 py-8 shadow-2xl shadow-black/50 backdrop-blur-xl backdrop-saturate-150 ring-1 ring-inset ring-white/15 sm:px-9 sm:py-10 md:border-white/[0.11] md:bg-[#0B0B0E]/95 md:shadow-black/85 md:backdrop-blur-none md:backdrop-saturate-100 md:ring-0"
          >
            {eyebrow && (
              <p className="mb-2 text-xs font-semibold tracking-wide text-orange-400">{eyebrow}</p>
            )}
            <h1 className="text-[28px] leading-tight font-bold tracking-tight text-white">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed text-zinc-200 md:text-zinc-400">
                {subtitle}
              </p>
            )}

            <div className="mt-7">{children}</div>
          </section>
        </main>

        {/* Subtle bottom-left tagline + stats over open 3D plaza */}
        <footer className="hidden lg:flex items-end justify-between gap-6 pb-1">
          <div className="max-w-md">
            <h2 className="text-xl font-bold tracking-tight text-white">
              Every day counts across your organization.
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Precision attendance tracking, leave approvals, work schedules, and workforce analytics.
            </p>
          </div>
          <div className="flex items-center gap-6 text-right">
            <div>
              <div className="font-[var(--font-mono)] text-sm font-semibold text-orange-400 tabular-nums">365</div>
              <div className="text-[11px] text-zinc-400">Days tracked</div>
            </div>
            <div>
              <div className="font-[var(--font-mono)] text-sm font-semibold text-orange-400 tabular-nums">UTC</div>
              <div className="text-[11px] text-zinc-400">Server time</div>
            </div>
            <div>
              <div className="font-[var(--font-mono)] text-sm font-semibold text-orange-400 tabular-nums">RLS</div>
              <div className="text-[11px] text-zinc-400">Role secured</div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
