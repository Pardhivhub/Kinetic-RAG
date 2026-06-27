export function ResultSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      {/* Header skeleton */}
      <div className="h-4 bg-purple-600/20 rounded w-1/3" />

      {/* KPI cards skeleton */}
      <div className="grid grid-cols-2 gap-2">
        <div className="h-16 bg-purple-600/10 rounded border border-border/50" />
        <div className="h-16 bg-purple-600/10 rounded border border-border/50" />
      </div>

      {/* Chart skeleton */}
      <div className="h-48 bg-black/20 rounded border border-border/50" />

      {/* Table skeleton */}
      <div className="space-y-2">
        <div className="h-8 bg-purple-600/10 rounded" />
        <div className="h-6 bg-purple-600/5 rounded" />
        <div className="h-6 bg-purple-600/5 rounded" />
        <div className="h-6 bg-purple-600/5 rounded" />
      </div>
    </div>
  );
}
