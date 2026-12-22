export default function BrandLogo({ compact = false, light = false, name = 'Employee Portal', logoUrl = '' }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl overflow-hidden ${
          light
            ? 'bg-orange-500/20 ring-1 ring-orange-400/35 text-orange-400'
            : 'bg-orange-500 text-zinc-950 shadow-sm shadow-orange-500/25'
        }`}
      >
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="17" rx="4" stroke="currentColor" strokeWidth="2" />
            <path d="M8 2.5V5.5M16 2.5V5.5M3 9.5H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M8.5 14.5L11 17L16 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      {!compact && (
        <span
          className={`truncate font-[var(--font-display)] text-[16px] font-bold tracking-tight whitespace-nowrap ${
            light ? 'text-white' : 'text-white'
          }`}
        >
          {name}
        </span>
      )}
    </div>
  );
}
