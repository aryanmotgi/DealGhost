export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-elev/60 ${className}`}
      aria-hidden
    />
  );
}

export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="relative min-h-screen">
      <div className="absolute inset-0 grid-bg opacity-40" />
      <div className="relative z-10 mx-auto max-w-[1100px] space-y-6 px-6 py-10 lg:px-10">
        <div className="text-[10px] uppercase tracking-[0.22em] text-smoke-faint">
          Loading {label}…
        </div>
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-4 sm:grid-cols-4">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
        <Skeleton className="h-64" />
        <Skeleton className="h-32" />
      </div>
    </div>
  );
}
