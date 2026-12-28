import { Link } from "wouter";
import { ArrowLeft, CheckCircle2, Clock3, Dumbbell } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePreviewMode } from "@/contexts/PreviewContext";
import { trpc } from "@/lib/trpc";
import { formatGoalLabel } from "@/lib/trainingCopy";

export default function History() {
  const { isPreviewMode, openAuthModal } = usePreviewMode();
  const history = trpc.history.list.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const rows = isPreviewMode ? undefined : history.data;
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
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
        <p className="font-mono text-xs text-muted-foreground">Training log</p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Workout history
        </h1>
        <p className="mt-1.5 text-sm text-secondary-foreground">
          Completed sessions and feedback stored in your training record
        </p>
      </header>
      {!isPreviewMode && history.isLoading && (
        <p className="text-sm text-secondary-foreground">
          Loading training history…
        </p>
      )}
      {!isPreviewMode && history.isError && (
        <Card className="rounded-[22px] border-destructive/30 p-0">
          <CardContent className="p-6 text-sm text-destructive">
            Could not load training history right now. Verify your connection or
            session and try again.
          </CardContent>
        </Card>
      )}
      {isPreviewMode && (
        <Card className="rounded-[22px] p-0">
          <CardContent className="space-y-4 p-8 text-center">
            <p className="text-sm text-secondary-foreground">
              Sign in to view your completed workouts and training feedback.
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
      {!isPreviewMode && !history.isLoading && !history.isError &&
        rows?.length === 0 && (
          <Card className="rounded-[22px] p-0">
            <CardContent className="p-8 text-center text-sm text-secondary-foreground">
              Your completed sessions will appear here after your first logged
              workout.
            </CardContent>
          </Card>
        )}
      <div className="space-y-3">
        {rows?.map(item => (
          <Card key={item.id} className="rounded-[22px] p-0">
            <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 p-5 pb-3 sm:p-6 sm:pb-3">
              <div>
                <p className="font-mono text-xs text-muted-foreground tabular-nums">
                  {item.workoutDate} · {formatGoalLabel(item.goal)}
                </p>
                <CardTitle className="mt-1.5 text-lg text-foreground">
                  {item.title}
                </CardTitle>
              </div>
              <Badge
                variant="outline"
                className={
                  item.status === "completed"
                    ? "border-[#4cc38a]/30 bg-[#4cc38a]/15 text-[#4cc38a]"
                    : "text-secondary-foreground"
                }
              >
                {item.status.replace("_", " ")}
              </Badge>
            </CardHeader>
            <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
              <div className="flex flex-wrap gap-5 font-mono text-xs text-secondary-foreground tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Clock3
                    className="h-3.5 w-3.5 text-muted-foreground"
                    strokeWidth={1.5}
                  />
                  {item.durationMinutes} min
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Dumbbell
                    className="h-3.5 w-3.5 text-muted-foreground"
                    strokeWidth={1.5}
                  />
                  {item.setCount} sets logged
                </span>
                {item.completedAt && (
                  <span className="inline-flex items-center gap-1.5 text-[#4cc38a]">
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Completed
                  </span>
                )}
              </div>
              {(item.energy || item.difficulty || item.notes) && (
                <p className="mt-4 border-t border-border pt-4 text-sm text-secondary-foreground">
                  Feedback: energy{" "}
                  <span className="font-mono font-medium text-foreground">
                    {item.energy ?? "—"}/5
                  </span>
                  , difficulty{" "}
                  <span className="font-mono font-medium text-foreground">
                    {item.difficulty ?? "—"}/5
                  </span>
                  {item.notes ? ` · ${item.notes}` : ""}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
