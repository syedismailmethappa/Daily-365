import BrandLogo from './common/BrandLogo';
import authArtwork from '../assets/images/auth_indigo_editorial_1797911917682.jpg';

export default function AuthLayout({ children, title, subtitle, eyebrow = '' }) {
  return (
    <div className="min-h-screen w-full bg-[#070912] flex items-center justify-center p-0 sm:p-6 lg:p-10 relative overflow-hidden text-slate-100">
      {/* Subtle ambient dark indigo glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 -left-48 h-[560px] w-[560px] rounded-full bg-indigo-600/[0.14] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -right-48 h-[560px] w-[560px] rounded-full bg-indigo-500/[0.10] blur-[120px]"
      />

      <div className="relative z-10 grid w-full max-w-[1080px] min-h-screen sm:min-h-[660px] grid-cols-1 lg:grid-cols-[46%_54%] bg-[#0E1220] sm:rounded-2xl sm:border sm:border-white/[0.08] sm:shadow-2xl sm:shadow-black/60 overflow-hidden animate-fade-up">
        {/* Left branded artwork column */}
        <aside className="relative hidden lg:flex flex-col justify-between p-10 bg-[#070912] text-white overflow-hidden border-r border-white/[0.06]">
          <img
            src={authArtwork}
            alt="Layered indigo glass architecture representing precision attendance tracking"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#070912]/95 via-indigo-950/45 to-[#070912]/70"
          />

          <div className="relative z-10">
            <BrandLogo light name="Employee Portal" />
          </div>

          <div className="relative z-10 max-w-sm">
            <h2 className="text-[30px] leading-[1.2] font-bold tracking-tight text-white">
              Every day counts across your organization.
            </h2>
            <p className="mt-3.5 text-[14px] leading-relaxed text-indigo-100/75">
              Precision attendance tracking, leave approvals, work schedules, and workforce analytics built for modern teams.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-5">
              <div>
                <div className="font-[var(--font-mono)] text-lg font-semibold text-white tabular-nums">365</div>
                <div className="text-xs text-indigo-100/65">Days tracked</div>
              </div>
              <div>
                <div className="font-[var(--font-mono)] text-lg font-semibold text-white tabular-nums">UTC</div>
                <div className="text-xs text-indigo-100/65">Server time</div>
              </div>
              <div>
                <div className="font-[var(--font-mono)] text-lg font-semibold text-white tabular-nums">RLS</div>
                <div className="text-xs text-indigo-100/65">Role secured</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Right dark form column */}
        <section className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 bg-[#0E1220]">
          <div className="mx-auto w-full max-w-[400px]">
            <div className="mb-8 lg:hidden">
              <BrandLogo light name="Employee Portal" />
            </div>

            {eyebrow && (
              <p className="mb-2 text-xs font-semibold tracking-wide text-indigo-400">{eyebrow}</p>
            )}
            <h1 className="text-[28px] leading-tight font-bold tracking-tight text-white">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {subtitle}
              </p>
            )}

            <div className="mt-7">{children}</div>
          </div>
        </section>
      </div>
    </div>
  );
}
