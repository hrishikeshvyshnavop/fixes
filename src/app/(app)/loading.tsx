// Shown inside the app shell the moment a sidebar link is clicked, while the next page loads.
// The sidebar stays put; only the main panel shows this placeholder.
export default function Loading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-busy="true" aria-label="Loading">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
        <div className="h-4 w-4 animate-pulse rounded bg-muted" />
        <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
      </header>
      <div className="divide-y divide-border/60">
        {[72, 58, 66, 44, 61, 50, 69].map((w, i) => (
          <div key={i} className="flex h-12 items-center gap-3 px-4">
            <div className="h-[18px] w-[18px] shrink-0 animate-pulse rounded-md bg-muted" />
            <div className="h-3 animate-pulse rounded bg-muted" style={{ width: `${w}%`, animationDelay: `${i * 60}ms` }} />
          </div>
        ))}
      </div>
    </div>
  );
}
