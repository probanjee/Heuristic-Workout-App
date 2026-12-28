import { Link } from "wouter";
import { WorkoutVisuals } from "@/pages/PlatformModules";
import { ArrowLeft, Flame, Gauge, Timer, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePreviewMode } from "@/contexts/PreviewContext";
import { trpc } from "@/lib/trpc";
import { useMemo, useState } from "react";

export default function Progress() {
  const { isPreviewMode, openAuthModal } = usePreviewMode();
  const [range, setRange] = useState(30);
  const summaryInput = useMemo(() => ({ days: range }), [range]);
  const summary = trpc.progress.summary.useQuery(summaryInput, {
    enabled: !isPreviewMode,
  });
  const data = isPreviewMode ? undefined : summary.data;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <Button
        asChild
        variant="ghost"
        className="gap-2 px-0 text-secondary-foreground"
      >
        <Link href="/">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Dashboard
        </Link>
      </Button>
      <header className="border-b border-border pb-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs text-muted-foreground">
              Performance signals
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Progress analytics
            </h1>
            <p className="mt-1.5 text-sm text-secondary-foreground">
              Completed sessions, training minutes, and movement distribution
            </p>
          </div>
          <div
            className="inline-flex gap-1 rounded-full border border-border bg-card p-1 shadow-[0_1px_2px_rgba(17,17,19,0.04)]"
            role="group"
            aria-label="Chart date range"
          >
            {[7, 30, 90, 180].map(days => (
              <Button
                key={days}
                size="sm"
                variant={range === days ? "ink" : "ghost"}
                onClick={() => setRange(days)}
                className={`h-8 rounded-full px-3 font-mono text-xs ${
                  range === days ? "" : "text-muted-foreground"
                }`}
              >
                {days}d
              </Button>
            ))}
          </div>
        </div>
      </header>
      {isPreviewMode && (
        <Card className="rounded-2xl p-0">
          <CardContent className="space-y-4 p-8 text-center">
            <p className="text-sm text-secondary-foreground">
              Sign in to view your real workout progress, streaks, and volume
              analytics.
            </p>
            <Button
              type="button"
              onClick={openAuthModal}
              className="rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754]"
            >
              Sign in
            </Button>
          </CardContent>
        </Card>
      )}
      {!isPreviewMode && summary.isLoading && (
        <p className="text-sm text-secondary-foreground">
          Calculating your baseline…
        </p>
      )}
      {summary.isError && (
        <Card className="rounded-2xl border-destructive/30 p-0">
          <CardContent className="p-6 text-sm text-destructive">
            We could not load your progress yet. Refresh after signing in to
            continue.
          </CardContent>
        </Card>
      )}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Metric
              label="Completed"
              value={`${data.completedSessions}`}
              detail={`${data.completionRate}% completion`}
              icon={Trophy}
            />
            <Metric
              label="Training time"
              value={`${data.totalMinutes}m`}
              detail="completed minutes"
              icon={Timer}
            />
            <Metric
              label="Current streak"
              value={`${data.currentStreak}d`}
              detail="consecutive days"
              icon={Flame}
            />
            <Metric
              label="Avg difficulty"
              value={
                data.averageDifficulty === null
                  ? "—"
                  : `${data.averageDifficulty}/5`
              }
              detail={`energy ${data.averageEnergy ?? "—"}/5`}
              icon={Gauge}
            />
          </div>
          <WorkoutVisuals days={range} />
        </>
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Trophy;
}) {
  return (
    <Card className="rounded-[22px] p-0">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">{label}</p>
          <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
        </div>
        <p className="mt-3 font-mono text-2xl font-semibold text-foreground tabular-nums sm:text-3xl">
          {value}
        </p>
        <p className="mt-1 text-xs text-secondary-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}
