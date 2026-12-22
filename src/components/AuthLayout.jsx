import BrandLogo from './common/BrandLogo';
import AuthScene3D from './auth/AuthScene3D';

export default function AuthLayout({ children, title, subtitle, eyebrow = '' }) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#060606] text-zinc-100 [color-scheme:dark]">
      {/* Full-screen interactive 3D background: employees walking into the office */}
      <div className="fixed inset-0 z-0">
        <AuthScene3D />
        {/* Soft vignette for readability — zero backdrop-filter over WebGL */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060606]/35 via-[#060606]/15 to-[#060606]/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060606]/85 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#060606]/90 to-transparent"
        />
      </div>

      {/* Foreground layout */}
      <div className="relative z-10 flex min-h-screen w-full flex-col justify-between px-4 py-6 sm:px-8 lg:px-14">
        {/* Top bar branding over 3D scene */}
        <header className="flex items-center justify-between">
          <BrandLogo light name="Employee Portal" />
        </header>

        {/* Main stage: left open to admire 3D employees walking into office, right holds dark form card */}
        <main className="my-6 flex flex-1 items-center justify-center lg:justify-end">
          <section
            key={title}
            className="animate-auth-3d w-full max-w-[440px] rounded-2xl border border-white/[0.11] bg-[#0B0B0E]/95 px-6 py-8 shadow-2xl shadow-black/85 sm:px-9 sm:py-10"
          >
            {eyebrow && (
              <p className="mb-2 text-xs font-semibold tracking-wide text-orange-400">{eyebrow}</p>
            )}
            <h1 className="text-[28px] leading-tight font-bold tracking-tight text-white">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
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
