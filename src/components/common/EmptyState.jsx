export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-500">
          <Icon className="h-5 w-5" strokeWidth={1.7} />
        </div>
      )}
      <h4 className="text-sm font-semibold text-white">{title}</h4>
      {description && <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-zinc-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
