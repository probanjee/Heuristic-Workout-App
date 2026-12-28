import { Button } from "@/components/ui/button";
import { ArrowLeft, Compass } from "lucide-react";
import { useLocation, useRoute } from "wouter";

const labels: Record<string, string> = {
  workout: "Today's workout",
  progress: "Progress analytics",
  history: "Workout history",
  exercises: "Exercise library",
  recommendations: "Recommendations",
  consistency: "Consistency",
  notifications: "Notifications",
  profile: "Fitness profile",
  settings: "Settings",
};

export default function FeaturePlaceholder() {
  const [, params] = useRoute("/:feature");
  const [, setLocation] = useLocation();
  const key = params?.feature || "module";
  const label = labels[key] || "Module";

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-4 py-12">
      <div className="w-full rounded-[22px] border border-border bg-card p-8 text-center shadow-[0_1px_2px_rgba(17,17,19,0.04)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground">
          <Compass className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <p className="mt-5 font-mono text-xs text-muted-foreground">
          Reserved route
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          {label}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-secondary-foreground">
          This section is scheduled for an upcoming server-backed increment.
        </p>
        <div className="mt-6 flex justify-center">
          <Button
            onClick={() => setLocation("/")}
            size="lg"
            className="gap-2 rounded-full"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} /> Back to
            dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}
