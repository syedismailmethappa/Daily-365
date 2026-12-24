import defaultEmployeeIcon from '../../assets/images/employee_portal_icon.jpg';

export default function BrandLogo({ compact = false, light = false, name = 'Employee Portal', logoUrl = '' }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl overflow-hidden ${
          light
            ? 'bg-[#0b0b0e] ring-1 ring-orange-400/50 shadow-sm shadow-orange-500/20'
            : 'bg-[#0b0b0e] ring-1 ring-orange-500/45 shadow-sm shadow-orange-500/20'
        }`}
      >
        <img
          src={logoUrl || defaultEmployeeIcon}
          alt={name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-top"
        />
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
