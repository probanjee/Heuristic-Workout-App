import { Skeleton } from "./ui/skeleton";

export function DashboardLayoutSkeleton() {
  return (
    <div className="flex min-h-screen bg-background">
      <div className="hidden w-[248px] space-y-6 border-r border-border bg-sidebar p-4 md:block">
        <div className="flex items-center gap-3 px-2">
          <Skeleton className="h-8 w-8 rounded-lg bg-secondary" />
          <Skeleton className="h-4 w-24 bg-secondary" />
        </div>

        <div className="space-y-1.5 px-2">
          <Skeleton className="h-9 w-full rounded-xl bg-secondary" />
          <Skeleton className="h-9 w-full rounded-xl bg-secondary" />
          <Skeleton className="h-9 w-full rounded-xl bg-secondary" />
          <Skeleton className="h-9 w-full rounded-xl bg-secondary" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-12 w-full rounded-2xl bg-card" />
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-80 rounded-2xl bg-card" />
          <Skeleton className="h-80 rounded-2xl bg-card" />
        </div>
      </div>
    </div>
  );
}
