import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress as ProgressBar } from "@/components/ui/progress";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePreviewMode } from "@/contexts/PreviewContext";
import { isValidPassword, PASSWORD_POLICY_MESSAGE } from "@/lib/authValidation";
import {
  DEMO_ACTIVITY,
  DEMO_CATALOG,
  DEMO_EXERCISE_MIX,
  DEMO_HISTORY,
  DEMO_PROFILE,
  DEMO_RECOMMENDATION,
  getDemoProgressSummary,
} from "@/lib/demoWorkspace";
import { trpc } from "@/lib/trpc";
import { formatReasonDescription, formatReasonLabel } from "@/lib/trainingCopy";
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  ChevronRight,
  Clock3,
  Dumbbell,
  Flame,
  Gauge,
  Layers3,
  Loader2,
  LockKeyhole,
  LogOut,
  MessageSquareText,
  Search,
  Settings2,
  ShieldCheck,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";

function ModuleHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="border-b border-border pb-5">
      <Button
        asChild
        variant="ghost"
        className="mb-3 gap-2 px-0 text-secondary-foreground hover:bg-transparent hover:text-foreground"
      >
        <Link href="/">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Dashboard
        </Link>
      </Button>
      <p className="font-mono text-xs text-muted-foreground">{eyebrow}</p>
      <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {title}
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm leading-6 text-secondary-foreground">
        {description}
      </p>
    </header>
  );
}

function Surface({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <Card className={`rounded-[22px] p-0 ${className}`}>{children}</Card>;
}

export function Exercises() {
  const { isPreviewMode } = usePreviewMode();
  const query = trpc.exercises.catalog.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const rawCatalog = isPreviewMode ? DEMO_CATALOG : (query.data ?? []);
  const exercises = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rawCatalog.filter(exercise => {
      const matchesFilter =
        filter === "all" || exercise.primaryMuscle === filter;
      const haystack =
        `${exercise.name} ${exercise.primaryMuscle} ${exercise.equipment} ${exercise.movementPattern}`.toLowerCase();
      return matchesFilter && (!term || haystack.includes(term));
    });
  }, [filter, rawCatalog, search]);
  const muscles = Array.from(
    new Set(rawCatalog.map(exercise => exercise.primaryMuscle))
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Movement catalog"
        title="Exercises"
        description="System-verified movements used by the recommendation planner, with loading guidance and form instructions"
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.5}
          />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search name, muscle, equipment"
            className="h-10 w-full rounded-full border border-border bg-card pr-4 pl-10 text-sm text-foreground shadow-[0_1px_2px_rgba(17,17,19,0.04)] outline-none placeholder:text-muted-foreground focus:border-primary"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["all", ...muscles].map(value => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? "ink" : "outline"}
              onClick={() => setFilter(value)}
              className="rounded-full capitalize"
            >
              {value === "all" ? "All movements" : value}
            </Button>
          ))}
        </div>
      </div>
      {!isPreviewMode && query.isLoading && (
        <p className="text-sm text-secondary-foreground">
          Loading verified movements…
        </p>
      )}
      {!isPreviewMode && query.isError && (
        <Surface className="border-destructive/30">
          <CardContent className="p-6 text-sm text-destructive">
            Could not load the exercise catalog right now.
          </CardContent>
        </Surface>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {exercises.map(exercise => (
          <Surface key={exercise.id}>
            <CardHeader className="p-5 pb-3">
              <div className="flex items-start justify-between gap-3">
                <CardTitle className="text-base font-semibold text-foreground">
                  {exercise.name}
                </CardTitle>
                <Badge variant="secondary" className="capitalize">
                  {exercise.difficulty}
                </Badge>
              </div>
              <p className="font-mono text-xs text-muted-foreground capitalize">
                {exercise.primaryMuscle} ·{" "}
                {exercise.movementPattern.replaceAll("_", " ")}
              </p>
            </CardHeader>
            <CardContent className="space-y-4 px-5 pb-5">
              <p className="text-sm leading-6 text-secondary-foreground">
                {exercise.instructions}
              </p>
              <div className="grid grid-cols-3 gap-3 border-t border-border pt-4 text-xs">
                <div>
                  <p className="text-muted-foreground">Equipment</p>
                  <p className="mt-1 font-medium text-foreground capitalize">
                    {exercise.equipment.replaceAll("_", " ")}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Sets × reps</p>
                  <p className="mt-1 font-mono font-medium text-foreground tabular-nums">
                    {exercise.defaultSets} × {exercise.defaultReps}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Rest</p>
                  <p className="mt-1 font-mono font-medium text-foreground tabular-nums">
                    {exercise.restSeconds}s
                  </p>
                </div>
              </div>
            </CardContent>
          </Surface>
        ))}
      </div>
      {(!isPreviewMode ? !query.isLoading && !query.isError : true) &&
        exercises.length === 0 && (
          <Surface>
            <CardContent className="p-8 text-center text-sm text-secondary-foreground">
              No verified movements match this filter.
            </CardContent>
          </Surface>
        )}
    </div>
  );
}

export function Recommendations() {
  const { isPreviewMode } = usePreviewMode();
  const query = trpc.recommendation.today.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const recommendation = isPreviewMode ? DEMO_RECOMMENDATION : query.data;
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Adaptive planner"
        title="Recommendations"
        description="Deterministic workout rules remain server-owned; inspect the signals behind today's session or ask Coach to explain them"
      />
      {!isPreviewMode && query.isLoading ? (
        <Surface>
          <CardContent className="p-8 text-sm text-secondary-foreground">
            Evaluating your training signals…
          </CardContent>
        </Surface>
      ) : !isPreviewMode && query.isError ? (
        <Surface className="border-destructive/30">
          <CardContent className="p-8 text-sm text-destructive">
            Could not load recommendations right now. Please refresh after
            signing in.
          </CardContent>
        </Surface>
      ) : recommendation?.status === "ready" ? (
        <>
          <Surface>
            <CardContent className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Badge className="border border-[#4cc38a]/30 bg-[#4cc38a]/15 text-[#4cc38a] hover:bg-[#4cc38a]/15">
                  Ready for today
                </Badge>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="gap-2 rounded-full"
                >
                  <Link href="/assistant?q=Why%20was%20this%20workout%20selected%3F">
                    <MessageSquareText
                      className="h-3.5 w-3.5"
                      strokeWidth={1.5}
                    />{" "}
                    Ask Coach about this plan
                  </Link>
                </Button>
              </div>
              <h2 className="mt-5 max-w-2xl text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {recommendation.title}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-secondary-foreground">
                {recommendation.summary}
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <Metric
                  label="Duration"
                  value={`${recommendation.durationMinutes}m`}
                  icon={Clock3}
                />
                <Metric
                  label="Exercises"
                  value={`${recommendation.exerciseCount}`}
                  icon={Dumbbell}
                />
                <Metric
                  label="Goal fit"
                  value={recommendation.goalFit}
                  icon={Target}
                />
              </div>
            </CardContent>
          </Surface>
          <Surface>
            <CardHeader className="p-6 pb-4">
              <CardTitle className="text-lg text-foreground">
                Decision signals
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 px-6 pb-6 sm:grid-cols-2">
              {recommendation.reasons.map(reason => (
                <div
                  key={reason}
                  className="flex items-start gap-3 rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Check className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {formatReasonLabel(reason)}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-secondary-foreground">
                      {formatReasonDescription(reason)}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Surface>
        </>
      ) : (
        <Surface>
          <CardContent className="p-8">
            <p className="font-semibold text-foreground">
              Complete your profile to unlock recommendations
            </p>
            <p className="mt-2 text-sm text-secondary-foreground">
              Missing:{" "}
              {recommendation?.missingFields?.join(", ") ?? "profile data"}.
            </p>
            <Button asChild size="lg" className="mt-5 gap-2 rounded-full">
              <Link href="/onboarding">
                Continue onboarding{" "}
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </Button>
          </CardContent>
        </Surface>
      )}
    </div>
  );
}

export function Consistency() {
  const { isPreviewMode } = usePreviewMode();
  const query = trpc.progress.summary.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const data = isPreviewMode ? getDemoProgressSummary() : query.data;
  const showLoading = !isPreviewMode && query.isLoading;
  const showError = !isPreviewMode && query.error;
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Habit tracking"
        title="Your rhythm"
        description="Consistency is measured strictly from completed sessions rather than planned intentions"
      />
      {showLoading && (
        <Surface>
          <CardContent className="p-8 text-sm text-secondary-foreground">
            Loading consistency data…
          </CardContent>
        </Surface>
      )}
      {showError && (
        <Surface>
          <CardContent className="p-8 text-sm text-secondary-foreground">
            Consistency data is temporarily unavailable. Return to the dashboard
            and try again.
          </CardContent>
        </Surface>
      )}
      {!showLoading && !showError && !data && (
        <Surface>
          <CardContent className="p-8 text-sm text-secondary-foreground">
            Complete onboarding and a workout to start building your consistency
            record.
          </CardContent>
        </Surface>
      )}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric
              label="Current streak"
              value={`${data.currentStreak} days`}
              icon={Flame}
            />
            <Metric
              label="Completion rate"
              value={`${data.completionRate}%`}
              icon={TrendingUp}
            />
            <Metric
              label="Sessions"
              value={`${data.completedSessions}`}
              icon={Check}
            />
          </div>
          <Surface>
            <CardHeader className="p-6 pb-4">
              <CardTitle className="text-lg text-foreground">
                Seven-day attendance
              </CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <div className="grid grid-cols-7 gap-2 sm:gap-3">
                {data.trend.map(day => (
                  <div
                    key={day.date}
                    className={`rounded-2xl border p-2.5 text-center sm:p-3 ${
                      day.completed
                        ? "border-[#b4f135]/40 bg-[#b4f135] text-[#0b0c0e]"
                        : "border-border bg-background text-foreground"
                    }`}
                  >
                    <div
                      className={`mx-auto flex h-5 w-5 items-center justify-center rounded-full ${
                        day.completed
                          ? "bg-[#0b0c0e] text-[#b4f135]"
                          : "border border-border bg-card"
                      }`}
                    >
                      {day.completed ? (
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      ) : null}
                    </div>
                    <p className="mt-2.5 font-mono text-[11px] font-medium tabular-nums">
                      {day.date.slice(5)}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        day.completed
                          ? "font-medium text-[#0b0c0e]/85"
                          : "text-muted-foreground"
                      }`}
                    >
                      {day.completed ? "Done" : "Rest"}
                    </p>
                  </div>
                ))}
              </div>
              <ProgressBar value={data.completionRate} className="mt-6 h-2" />
            </CardContent>
          </Surface>
        </>
      )}
    </div>
  );
}

export function Notifications() {
  const { isPreviewMode } = usePreviewMode();
  const [sandboxReminderEnabled, setSandboxReminderEnabled] = useState(
    Boolean(DEMO_PROFILE.reminderEnabled)
  );
  const profile = trpc.profile.get.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const activity = trpc.notifications.activity.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const save = trpc.reminders.preferences.useMutation({
    onSuccess: () => {
      profile.refetch();
      toast.success("Notification preference saved.");
    },
    onError: error => {
      toast.error(
        error?.message ?? "Could not update notification preferences."
      );
    },
  });
  const activeProfile = isPreviewMode ? DEMO_PROFILE : profile.data;
  const activeActivity = isPreviewMode ? DEMO_ACTIVITY : activity.data;
  const enabled = isPreviewMode
    ? sandboxReminderEnabled
    : Boolean(activeProfile?.reminderEnabled);
  const preferred = activeProfile?.preferredWorkoutTime ?? "07:00";
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Schedule reminders"
        title="Notifications"
        description="Manage preferred workout reminder times and review recent training activity"
      />
      {!isPreviewMode && (profile.isError || activity.isError) && (
        <Surface className="border-destructive/30">
          <CardContent className="p-5 text-sm text-destructive">
            Could not load reminder settings or recent activity. Check your
            connection and refresh.
          </CardContent>
        </Surface>
      )}
      <Surface>
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-foreground">
                <Bell className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">
                  Workout reminders
                </h2>
                <p className="text-sm text-secondary-foreground">
                  {enabled
                    ? `Preferred time ${preferred}`
                    : "Reminders are currently off"}
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-xl text-sm leading-6 text-secondary-foreground">
              Your preference is saved to your profile. Scheduled delivery is
              activated separately in your production deployment configuration.
            </p>
          </div>
          <Button
            disabled={save.isPending}
            size="lg"
            variant={enabled ? "outline" : "default"}
            className="rounded-full"
            onClick={() => {
              if (isPreviewMode) {
                setSandboxReminderEnabled(current => {
                  const next = !current;
                  toast.info(
                    `Sandbox reminder preference set to ${next ? "on" : "off"}.`
                  );
                  return next;
                });
                return;
              }
              save.mutate({
                enabled: !enabled,
                preferredWorkoutTime: preferred,
              });
            }}
          >
            {enabled ? "Turn off" : "Turn on"}
          </Button>
        </CardContent>
      </Surface>
      <Surface>
        <CardHeader className="p-6 pb-4">
          <CardTitle className="text-lg text-foreground">
            Recent activity
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 px-6 pb-6">
          {activeActivity?.events.length ? (
            activeActivity.events.map(event => (
              <div
                key={event.id}
                className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {event.label}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground tabular-nums">
                    {event.date}
                  </p>
                </div>
                <Badge variant="outline" className="capitalize">
                  {event.status.replace("_", " ")}
                </Badge>
              </div>
            ))
          ) : (
            <p className="text-sm text-secondary-foreground">
              No notification activity yet. Workout activity will appear once
              sessions are recorded.
            </p>
          )}
        </CardContent>
      </Surface>
    </div>
  );
}

export function Profile() {
  const { logout } = useAuth();
  const { isPreviewMode, openAuthModal } = usePreviewMode();
  const profile = trpc.profile.get.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const user = trpc.auth.me.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const utils = trpc.useUtils();
  const identity = trpc.profile.updateIdentity.useMutation();
  const saveProfile = trpc.profile.save.useMutation();
  const uploadAvatar = trpc.profile.uploadAvatar.useMutation();
  const changePassword = trpc.auth.changePassword.useMutation();
  const deleteAccountMutation = (
    trpc.profile as any
  ).deleteAccount?.useMutation?.() ?? {
    mutateAsync: async () => {},
    isPending: false,
  };
  const data = profile.data;
  const displayData = isPreviewMode ? DEMO_PROFILE : profile.data;
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [quotePreference, setQuotePreference] = useState("balanced");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const isUpdatingPassword = changePassword.isPending;

  useEffect(() => {
    setName(isPreviewMode ? "Sandbox Athlete" : (user.data?.name ?? ""));
    setAge(displayData?.age?.toString() ?? "");
    setHeightCm(displayData?.heightCm?.toString() ?? "");
    setWeightKg(displayData?.weightKg?.toString() ?? "");
    setQuotePreference(displayData?.quotePreference ?? "balanced");
  }, [
    isPreviewMode,
    user.data?.name,
    displayData?.age,
    displayData?.heightCm,
    displayData?.weightKg,
    displayData?.quotePreference,
  ]);

  const save = async () => {
    if (isPreviewMode) {
      toast.info(
        "Interactive UI preview mode active. Sign in to save profile changes to PostgreSQL."
      );
      return;
    }
    await identity.mutateAsync({ name });
    await saveProfile.mutateAsync({
      onboardingStep: data?.onboardingStep ?? 0,
      onboardingCompleted: Boolean(data?.onboardingCompleted),
      age: age ? Number(age) : null,
      heightCm: heightCm ? Number(heightCm) : null,
      weightKg: weightKg ? Number(weightKg) : null,
      gender: data?.gender ?? null,
      fitnessLevel: data?.fitnessLevel ?? null,
      primaryGoal: data?.primaryGoal ?? null,
      secondaryGoal: data?.secondaryGoal ?? null,
      workoutDaysPerWeek: data?.workoutDaysPerWeek ?? null,
      workoutDurationMinutes: data?.workoutDurationMinutes ?? null,
      preferredWorkoutTime: data?.preferredWorkoutTime ?? null,
      environment: data?.environment ?? null,
      equipment: data?.equipment ?? null,
      exerciseExclusions: data?.exerciseExclusions ?? null,
      sleepQuality: data?.sleepQuality ?? null,
      fatigueLevel: data?.fatigueLevel ?? null,
      recoveryFeeling: data?.recoveryFeeling ?? null,
      quotePreference: quotePreference as
        | "balanced"
        | "focus"
        | "recovery"
        | "encouragement",
    });
    await Promise.all([
      utils.auth.me.invalidate(),
      utils.profile.get.invalidate(),
    ]);
    toast.success("Profile updated.");
  };

  const updatePassword = async () => {
    if (!isValidPassword(newPassword)) {
      toast.error(PASSWORD_POLICY_MESSAGE);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    try {
      await changePassword.mutateAsync({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update password."
      );
    }
  };

  const handleAvatar = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Use a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Choose an image smaller than 5 MB.");
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image"));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error("Could not decode image"));
        image.onload = () => {
          const size = 512;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const context = canvas.getContext("2d");
          if (!context) {
            reject(new Error("Image processing is unavailable"));
            return;
          }
          const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
          const sourceX = (image.naturalWidth - cropSize) / 2;
          const sourceY = (image.naturalHeight - cropSize) / 2;
          context.drawImage(
            image,
            sourceX,
            sourceY,
            cropSize,
            cropSize,
            0,
            0,
            size,
            size
          );
          const optimized = canvas.toDataURL("image/webp", 0.78);
          const optimizedBytes = Math.ceil(
            (optimized.length - optimized.indexOf(",") - 1) * 0.75
          );
          if (optimizedBytes > 1.5 * 1024 * 1024) {
            resolve(canvas.toDataURL("image/webp", 0.62));
          } else {
            resolve(optimized);
          }
        };
        image.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
    await uploadAvatar.mutateAsync({
      fileName: `${file.name.replace(/\.[^/.]+$/, "")}.webp`,
      contentType: "image/webp",
      dataUrl,
    });
    await utils.profile.get.invalidate();
    toast.success("Profile photo updated.");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Athlete account"
        title="Profile"
        description="Identity, body metrics, and training profile configuration"
      />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Surface>
          <CardHeader className="p-6 pb-4">
            <div className="flex items-center gap-4">
              <label className="group relative cursor-pointer">
                <Avatar className="h-16 w-16 border border-border">
                  <AvatarImage
                    src={data?.avatarUrl ?? undefined}
                    alt={`${name || "Athlete"} profile photo`}
                  />
                  <AvatarFallback className="bg-secondary text-lg font-semibold text-foreground">
                    {(name || "A").slice(0, 1).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                  {uploadAvatar.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <Camera className="h-4 w-4 text-white" strokeWidth={1.5} />
                  )}
                </span>
                <input
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={event => {
                    const file = event.target.files?.[0];
                    if (file) void handleAvatar(file);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
              <div>
                <CardTitle className="text-lg font-semibold text-foreground">
                  {name || "Athlete"}
                </CardTitle>
                <p className="mt-1 text-xs text-secondary-foreground">
                  Tap the photo to upload a profile image
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <ProfileInput label="Full name" value={name} onChange={setName} />
              <ProfileInput
                label="Email"
                value={user.data?.email ?? "Not provided"}
                onChange={() => undefined}
                disabled
              />
              <ProfileInput
                label="Age"
                value={age}
                onChange={setAge}
                type="number"
              />
              <ProfileInput
                label="Height (cm)"
                value={heightCm}
                onChange={setHeightCm}
                type="number"
              />
              <ProfileInput
                label="Body weight (kg)"
                value={weightKg}
                onChange={setWeightKg}
                type="number"
              />
            </div>
            <label className="block text-xs font-medium text-secondary-foreground">
              Training cue style
              <select
                value={quotePreference}
                onChange={event => setQuotePreference(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
              >
                <option value="balanced">Balanced</option>
                <option value="focus">Focused</option>
                <option value="recovery">Recovery-minded</option>
                <option value="encouragement">Encouraging</option>
              </select>
            </label>
            <div className="rounded-xl border border-border bg-background p-4">
              <div className="mb-3 flex items-center gap-2">
                <LockKeyhole
                  className="h-4 w-4 text-muted-foreground"
                  strokeWidth={1.5}
                />
                <p className="text-sm font-semibold text-foreground">
                  Password
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <ProfileInput
                  label="Current"
                  value={currentPassword}
                  onChange={setCurrentPassword}
                  type="password"
                />
                <ProfileInput
                  label="New"
                  value={newPassword}
                  onChange={setNewPassword}
                  type="password"
                />
                <ProfileInput
                  label="Confirm"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  type="password"
                />
              </div>
              <p className="mt-2.5 text-[11px] text-secondary-foreground">
                Use 8+ chars with 1 uppercase, 1 lowercase, 1 number, and 1
                special character.
              </p>
              <Button
                onClick={() => void updatePassword()}
                disabled={
                  isUpdatingPassword ||
                  !currentPassword ||
                  !newPassword ||
                  !confirmPassword
                }
                variant="outline"
                size="sm"
                className="mt-4 rounded-full"
              >
                {isUpdatingPassword ? (
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                ) : null}
                Change password
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                onClick={() => void save()}
                disabled={identity.isPending || saveProfile.isPending}
                size="lg"
                className="w-full rounded-full sm:w-auto"
              >
                {identity.isPending || saveProfile.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Save profile
              </Button>
              {isPreviewMode ? (
                <Button
                  type="button"
                  size="lg"
                  onClick={openAuthModal}
                  className="w-full rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754] sm:w-auto"
                >
                  Sign in / Create account
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => void logout()}
                    className="w-full rounded-full border-[#e5484d]/35 bg-[#e5484d]/10 text-[#f87171] hover:bg-[#e5484d]/20 sm:w-auto"
                  >
                    <LogOut className="mr-2 h-4 w-4" strokeWidth={1.5} />
                    Sign out
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={deleteAccountMutation.isPending}
                    onClick={async () => {
                      if (
                        !window.confirm(
                          "Permanently delete your KINETIQ account and all saved workout history?"
                        )
                      ) {
                        return;
                      }
                      await deleteAccountMutation.mutateAsync();
                      await utils.auth.me.invalidate();
                      toast.success("Account deleted.");
                    }}
                    className="w-full rounded-full border-[#e5484d]/25 text-[#f87171]/80 hover:bg-[#e5484d]/10 hover:text-[#f87171] sm:w-auto"
                  >
                    Delete account
                  </Button>
                </>
              )}
            </div>
            <div className="space-y-3 border-t border-border pt-4">
              <ProfileRow
                label="Primary goal"
                value={
                  displayData?.primaryGoal?.replaceAll("_", " ") ?? "Not set"
                }
              />
              <ProfileRow
                label="Experience"
                value={displayData?.fitnessLevel ?? "Not set"}
              />
              <ProfileRow
                label="Environment"
                value={displayData?.environment ?? "Not set"}
              />
            </div>
          </CardContent>
        </Surface>
        <Surface>
          <CardContent className="flex h-full flex-col justify-between p-6">
            <div>
              <ShieldCheck
                className="h-5 w-5 text-muted-foreground"
                strokeWidth={1.5}
              />
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                Profile completeness
              </h2>
              <p className="mt-2 text-sm leading-6 text-secondary-foreground">
                {displayData?.onboardingCompleted
                  ? "Your profile is complete and actively shaping daily workout recommendations."
                  : "Finish onboarding to unlock a daily plan shaped around your equipment and recovery."}
              </p>
            </div>
            <Button
              asChild
              variant="ink"
              size="lg"
              className="mt-8 w-full gap-2 rounded-full"
            >
              <Link href="/onboarding">
                {displayData?.onboardingCompleted
                  ? "Review onboarding"
                  : "Complete profile"}
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </Button>
          </CardContent>
        </Surface>
      </div>
    </div>
  );
}

type WearableProviderId = "apple_health" | "google_health_connect" | "garmin";

export function Settings() {
  const { isPreviewMode } = usePreviewMode();
  const utils = trpc.useUtils();
  const user = trpc.auth.me.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const profile = trpc.profile.get.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const importRecovery = trpc.wearables.importRecovery.useMutation({
    onSuccess: async res => {
      await Promise.all([
        utils.profile.get.invalidate(),
        utils.recommendation.today.invalidate(),
        utils.workout.today.invalidate(),
      ]);
      toast.success(
        `Synced recovery calibration (Sleep ${res.sleepQuality}/5 · Fatigue ${res.fatigueLevel}/5).`
      );
    },
    onError: error => {
      toast.error(error?.message ?? "Wearable sync failed.");
    },
  });

  const [provider, setProvider] = useState<WearableProviderId>("apple_health");
  const [sleepHours, setSleepHours] = useState("7.2");
  const [hrvMs, setHrvMs] = useState("64");
  const [restingHrBpm, setRestingHrBpm] = useState("56");
  const [readinessScore, setReadinessScore] = useState("78");
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const syncWearableSnapshot = () => {
    if (isPreviewMode) {
      toast.info(
        "Sandbox preview: Sign in to save Apple Health / Health Connect / Garmin recovery to Postgres."
      );
      return;
    }
    importRecovery.mutate({
      provider,
      sleepHours: sleepHours ? Number(sleepHours) : undefined,
      hrvMs: hrvMs ? Number(hrvMs) : undefined,
      restingHrBpm: restingHrBpm ? Number(restingHrBpm) : undefined,
      readinessScore: readinessScore ? Number(readinessScore) : undefined,
    });
  };

  const handleWearableExportFile = async (
    targetProvider: WearableProviderId,
    file: File
  ) => {
    setProvider(targetProvider);
    const text = await file.text();
    let nextReadiness = Number(readinessScore) || 75;
    let nextSleep = Number(sleepHours) || 7.2;
    let nextHrv = Number(hrvMs) || 64;
    let nextRhr = Number(restingHrBpm) || 56;

    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        if (typeof parsed.sleepHours === "number")
          nextSleep = parsed.sleepHours;
        if (typeof parsed.hrvMs === "number")
          nextHrv = Math.round(parsed.hrvMs);
        if (typeof parsed.restingHeartRate === "number")
          nextRhr = Math.round(parsed.restingHeartRate);
        if (typeof parsed.readinessScore === "number")
          nextReadiness = Math.round(parsed.readinessScore);
      } else {
        const rhrMatch = text.match(/RestingHeartRate[^0-9]*([0-9]{2,3})/i);
        const hrvMatch = text.match(/HeartRateVariability[^0-9]*([0-9]{2,3})/i);
        if (rhrMatch) nextRhr = Number(rhrMatch[1]);
        if (hrvMatch) nextHrv = Number(hrvMatch[1]);
      }
    } catch {
      // Keep editable fields when export schema varies
    }

    setSleepHours(String(nextSleep));
    setHrvMs(String(nextHrv));
    setRestingHrBpm(String(nextRhr));
    setReadinessScore(String(nextReadiness));

    if (!isPreviewMode) {
      importRecovery.mutate({
        provider: targetProvider,
        sleepHours: nextSleep,
        hrvMs: nextHrv,
        restingHrBpm: nextRhr,
        readinessScore: nextReadiness,
      });
    } else {
      toast.info(`Parsed ${file.name} in sandbox mode.`);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <ModuleHeader
        eyebrow="Platform controls"
        title="Settings"
        description="Account authentication, wearable recovery sync, offline PWA installation, and privacy overview"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SettingCard
          icon={LockKeyhole}
          title="Authentication"
          detail={`Signed in with ${user.data?.loginMethod ?? (isPreviewMode ? "sandbox preview" : "managed session")}`}
        />
        <SettingCard
          icon={Settings2}
          title="Adaptive behavior"
          detail={`Recovery signal: ${profile.data?.recoveryFeeling ?? (isPreviewMode ? "steady" : "not configured")}`}
        />
        <SettingCard
          icon={Bell}
          title="Scheduled reminders"
          detail="Reminder dispatch runs only when production scheduler credentials are configured"
        />
        <SettingCard
          icon={ShieldCheck}
          title="Privacy"
          detail="Workout records and session feedback remain scoped to your authenticated user"
        />
      </div>

      {/* Wearable & Health Sync Card */}
      <Surface>
        <CardHeader className="p-6 pb-3">
          <CardTitle className="text-lg text-foreground">
            Wearable & health readiness sync
          </CardTitle>
          <p className="mt-1 text-sm text-secondary-foreground">
            Import sleep, HRV, resting heart rate, or readiness exports from
            Apple Health, Google Health Connect, or Garmin Connect to calibrate
            your daily volume automatically.
          </p>
        </CardHeader>
        <CardContent className="space-y-5 px-6 pb-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                {
                  id: "apple_health",
                  name: "Apple Health",
                  hint: "Import export.xml or enter metrics",
                  accept: ".xml,.json",
                },
                {
                  id: "google_health_connect",
                  name: "Health Connect",
                  hint: "Import Android JSON snapshot",
                  accept: ".json",
                },
                {
                  id: "garmin",
                  name: "Garmin Connect",
                  hint: "Import Garmin CSV / JSON export",
                  accept: ".csv,.json",
                },
              ] as const
            ).map(item => {
              const selected = provider === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setProvider(item.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
                    selected
                      ? "border-[#b4f135]/55 bg-[#b4f135]/5"
                      : "border-border bg-card hover:bg-background/60"
                  }`}
                >
                  <p className="text-sm font-semibold text-foreground">
                    {item.name}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.hint}
                  </p>
                  <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-foreground hover:bg-secondary">
                    <span>Upload export</span>
                    <input
                      type="file"
                      accept={item.accept}
                      className="sr-only"
                      onChange={event => {
                        const file = event.target.files?.[0];
                        if (file) {
                          void handleWearableExportFile(item.id, file);
                        }
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <ProfileInput
              label="Sleep (hours)"
              value={sleepHours}
              onChange={setSleepHours}
              type="number"
            />
            <ProfileInput
              label="HRV (ms)"
              value={hrvMs}
              onChange={setHrvMs}
              type="number"
            />
            <ProfileInput
              label="Resting HR (bpm)"
              value={restingHrBpm}
              onChange={setRestingHrBpm}
              type="number"
            />
            <ProfileInput
              label="Readiness (1–100)"
              value={readinessScore}
              onChange={setReadinessScore}
              type="number"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              disabled={importRecovery.isPending}
              onClick={syncWearableSnapshot}
              className="rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754]"
            >
              {importRecovery.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Calibrate training from health metrics
            </Button>
            {installPrompt ? (
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  installPrompt.prompt();
                  await installPrompt.userChoice;
                  setInstallPrompt(null);
                }}
                className="rounded-full"
              >
                Install KINETIQ PWA
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">
                PWA offline cache active — use browser Install / Add to Home
                Screen on Android or iPhone.
              </span>
            )}
          </div>
        </CardContent>
      </Surface>
    </div>
  );
}

export function WorkoutVisuals({ days = 30 }: { days?: number }) {
  const { isPreviewMode } = usePreviewMode();
  const rangeInput = useMemo(() => ({ days }), [days]);
  const progress = trpc.progress.summary.useQuery(rangeInput, {
    enabled: !isPreviewMode,
  });
  const history = trpc.history.list.useQuery(rangeInput, {
    enabled: !isPreviewMode,
  });
  const mix = trpc.analytics.exerciseMix.useQuery(rangeInput, {
    enabled: !isPreviewMode,
  });
  const activeProgress = isPreviewMode
    ? getDemoProgressSummary()
    : progress.data;
  const rows = isPreviewMode ? DEMO_HISTORY : (history.data ?? []);
  const mixRows = isPreviewMode ? DEMO_EXERCISE_MIX : (mix.data ?? []);
  const volume = rows.reduce((sum, row) => sum + (row.setCount ?? 0), 0);
  const maxSets = Math.max(1, ...mixRows.slice(0, 5).map(item => item.sets));
  const chartData = rows
    .slice(0, 7)
    .reverse()
    .map(row => ({
      id: row.id,
      date: row.workoutDate.slice(5),
      fullDate: row.workoutDate,
      durationMinutes: row.durationMinutes,
    }));

  return (
    <Surface>
      <CardHeader className="p-6 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold text-foreground">
              Session duration & movement distribution
            </CardTitle>
            <p className="mt-1 text-sm text-secondary-foreground">
              Recent completed session durations paired with logged set totals
            </p>
          </div>
          <Gauge className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
        </div>
      </CardHeader>
      <CardContent className="space-y-6 px-6 pb-6">
        <div className="grid gap-6 lg:grid-cols-[1.5fr_0.8fr]">
          <div>
            <p className="mb-3 font-mono text-xs text-muted-foreground">
              Session duration (min)
            </p>
            {chartData.length > 0 ? (
              <div
                className="h-64 w-full rounded-2xl border border-border bg-background p-4"
                role="img"
                aria-label={`Session duration chart across ${chartData.length} recent sessions`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid
                      vertical={false}
                      stroke="rgba(255,255,255,0.08)"
                    />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#a1a1aa", fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={32}
                      tick={{ fill: "#a1a1aa", fontSize: 11 }}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.04)" }}
                      contentStyle={{
                        backgroundColor: "#17191e",
                        borderColor: "rgba(255,255,255,0.12)",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "#f4f4f5",
                      }}
                      formatter={(value: number) => [
                        `${value} min`,
                        "Duration",
                      ]}
                    />
                    <Bar
                      dataKey="durationMinutes"
                      fill="#b4f135"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div
                className="flex h-64 items-center justify-center rounded-2xl border border-border bg-background px-6 text-center text-sm text-secondary-foreground"
                role="img"
                aria-label="No session duration entries yet"
              >
                Complete a session to plot duration across recent workouts
              </div>
            )}
          </div>
          <div className="space-y-3">
            <p className="font-mono text-xs text-muted-foreground">Totals</p>
            <MiniStat icon={Layers3} label="Logged sets" value={`${volume}`} />
            <MiniStat
              icon={Timer}
              label="Training minutes"
              value={`${activeProgress?.totalMinutes ?? 0}m`}
            />
            <MiniStat
              icon={Flame}
              label="Active streak"
              value={`${activeProgress?.currentStreak ?? 0}d`}
            />
          </div>
        </div>

        <div className="border-t border-border pt-6">
          <p className="mb-3 font-mono text-xs text-muted-foreground">
            Exercise mix
          </p>
          <div className="space-y-3">
            {mixRows.slice(0, 5).map(item => (
              <div key={item.name} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-foreground">
                    {item.name}
                  </span>
                  <span className="font-mono text-secondary-foreground tabular-nums">
                    {item.sets} logged sets
                  </span>
                </div>
                <div className="h-2 rounded-full bg-secondary">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{
                      width: `${Math.max(8, (item.sets / maxSets) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
            {!mixRows.length && (
              <p className="text-sm text-secondary-foreground">
                Complete a workout to populate exercise mix.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Surface>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Clock3;
}) {
  return (
    <div className="rounded-2xl border border-border bg-background p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold text-foreground tabular-nums">
        {value}
      </p>
    </div>
  );
}

function MiniStat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Layers3;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-border bg-background p-4">
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
        <span className="text-sm text-secondary-foreground">{label}</span>
      </div>
      <strong className="font-mono font-semibold text-foreground tabular-nums">
        {value}
      </strong>
    </div>
  );
}

function ProfileInput({
  label,
  value,
  onChange,
  type = "text",
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <label className="block space-y-1.5 text-xs font-medium text-secondary-foreground">
      <span>{label}</span>
      <Input
        value={value}
        type={type}
        disabled={disabled}
        onChange={event => onChange(event.target.value)}
        className="h-10 rounded-xl border-border bg-background text-foreground"
      />
    </label>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border pb-2.5 last:border-0 last:pb-0">
      <span className="text-sm text-secondary-foreground">{label}</span>
      <span className="text-right text-sm font-medium text-foreground capitalize">
        {value}
      </span>
    </div>
  );
}

function SettingCard({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof LockKeyhole;
  title: string;
  detail: string;
}) {
  return (
    <Surface>
      <CardContent className="p-6">
        <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
        <h2 className="mt-4 font-semibold text-foreground">{title}</h2>
        <p className="mt-1.5 text-sm leading-6 text-secondary-foreground">
          {detail}
        </p>
      </CardContent>
    </Surface>
  );
}
