export function SkeletonRow({ cols = 5 }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-4 py-3.5">
          <div className="h-4 w-full max-w-[160px] animate-pulse rounded bg-slate-100" />
        </td>
      ))}
    </tr>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="h-3.5 w-24 animate-pulse rounded bg-slate-100" />
      <div className="mt-3 h-8 w-20 animate-pulse rounded bg-slate-100" />
      <div className="mt-2 h-3 w-32 animate-pulse rounded bg-slate-100" />
    </div>
  );
}

export function SkeletonBlock({ height = 'h-60' }) {
  return <div className={`${height} w-full animate-pulse rounded-xl bg-slate-100`} />;
}
