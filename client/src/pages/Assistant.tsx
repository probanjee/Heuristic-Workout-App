import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { ArrowLeft, Clock3, Dumbbell } from "lucide-react";
import { AIChatBox, type Message } from "@/components/AIChatBox";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePreviewMode } from "@/contexts/PreviewContext";
import {
  buildDemoCoachReply,
  DEMO_PROFILE,
  DEMO_WORKOUT_PLAN,
} from "@/lib/demoWorkspace";
import { trpc } from "@/lib/trpc";
import { formatReasonLabel } from "@/lib/trainingCopy";

const THREAD_STORAGE_KEY = "heuristic-coach-thread-v1";

export default function Assistant() {
  const { isPreviewMode } = usePreviewMode();
  const search = useSearch();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const initialExercise = params.get("exercise") ?? undefined;
  const initialPrompt = params.get("q") ?? undefined;

  const [focusExerciseSlug, setFocusExerciseSlug] = useState<string | undefined>(
    initialExercise
  );
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = window.sessionStorage.getItem(THREAD_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const workout = trpc.workout.today.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const profile = trpc.profile.get.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const savedHistory = trpc.assistant.history.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const clearThread = trpc.assistant.clear.useMutation();
  const plan = isPreviewMode ? DEMO_WORKOUT_PLAN : workout.data;
  const activeProfile = isPreviewMode ? DEMO_PROFILE : profile.data;
  const isReady = plan?.status === "ready";
  const seededPromptSentRef = useRef(false);
  const hydratedFromDbRef = useRef(false);

  useEffect(() => {
    if (
      !isPreviewMode &&
      !hydratedFromDbRef.current &&
      savedHistory.data &&
      savedHistory.data.length > 0 &&
      messages.length === 0
    ) {
      hydratedFromDbRef.current = true;
      setMessages(
        savedHistory.data.map(item => ({
          role: item.role,
          content: item.content,
        }))
      );
    }
  }, [isPreviewMode, messages.length, savedHistory.data]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        THREAD_STORAGE_KEY,
        JSON.stringify(messages.slice(-20))
      );
    } catch {
      // sessionStorage unavailable
    }
  }, [messages]);

  const ask = trpc.assistant.ask.useMutation({
    onSuccess: answer =>
      setMessages(current => [
        ...current,
        { role: "assistant", content: answer },
      ]),
    onError: error =>
      setMessages(current => [
        ...current,
        {
          role: "assistant",
          content:
            error.message ||
            "I could not prepare an answer right now. Try again shortly.",
        },
      ]),
  });

  const send = (content: string, overrideExerciseSlug?: string) => {
    const history = messages
      .filter(
        (item): item is { role: "user" | "assistant"; content: string } =>
          item.role === "user" || item.role === "assistant"
      )
      .slice(-10);

    setMessages(current => [...current, { role: "user", content }]);
    if (isPreviewMode) {
      const reply = buildDemoCoachReply(
        content,
        overrideExerciseSlug ?? focusExerciseSlug
      );
      setMessages(current => [...current, { role: "assistant", content: reply }]);
      return;
    }

    ask.mutate({
      question: content,
      history,
      focusExerciseSlug: overrideExerciseSlug ?? focusExerciseSlug,
    });
  };

  useEffect(() => {
    if (initialExercise) {
      setFocusExerciseSlug(initialExercise);
    }
  }, [initialExercise]);

  useEffect(() => {
    if (
      initialPrompt &&
      !seededPromptSentRef.current &&
      !ask.isPending &&
      workout.isFetched
    ) {
      seededPromptSentRef.current = true;
      send(initialPrompt, initialExercise);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt, initialExercise, workout.isFetched]);

  const activeExercise = useMemo(
    () =>
      isReady
        ? plan.exercises.find(item => item.slug === focusExerciseSlug)
        : undefined,
    [focusExerciseSlug, isReady, plan]
  );

  const suggestedPrompts = useMemo(() => {
    if (activeExercise) {
      return [
        `Give me form cues for ${activeExercise.name}`,
        `What tempo and rest should I use on ${activeExercise.name}?`,
        `How should I modify ${activeExercise.name} if a joint feels tight?`,
        "Why was this exercise included in today's session?",
      ];
    }
    return [
      "Why was today's workout structured this way?",
      "Give me setup cues for the first exercise",
      "How should I pace rest intervals with my recovery signal?",
      "What should I watch for if energy drops mid-session?",
    ];
  }, [activeExercise]);

  const contextSlot = (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="font-mono text-muted-foreground">Context:</span>
      {isReady ? (
        <>
          <span className="font-medium text-foreground">{plan.title}</span>
          <span className="text-muted-foreground">·</span>
          <span className="font-mono text-secondary-foreground tabular-nums">
            {plan.durationMinutes}m
          </span>
          {activeExercise ? (
            <>
              <span className="text-muted-foreground">·</span>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono font-medium text-primary">
                Focus: {activeExercise.name}
              </span>
            </>
          ) : null}
        </>
      ) : (
        <span className="text-secondary-foreground">
          No active workout profile yet
        </span>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          asChild
          variant="ghost"
          className="gap-2 px-0 text-secondary-foreground"
        >
          <Link href="/">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Dashboard
          </Link>
        </Button>
        {isReady && (
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link href="/workout">Open today’s workout</Link>
          </Button>
        )}
      </div>

      <header className="border-b border-border pb-5">
        <p className="font-mono text-xs text-muted-foreground">
          Training companion
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Session Coach
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-secondary-foreground">
          Ask for movement cues, pacing advice, or plain-language explanations
          of today’s plan. The server planner stays the source of truth for
          exercise selection.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <Card className="rounded-[22px] p-0">
            <CardContent className="space-y-4 p-5">
              <div>
                <p className="font-mono text-xs text-muted-foreground">
                  Active session
                </p>
                {isReady ? (
                  <>
                    <h2 className="mt-1.5 text-base font-semibold text-foreground">
                      {plan.title}
                    </h2>
                    <div className="mt-2.5 flex flex-wrap gap-3 font-mono text-xs text-secondary-foreground tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock3
                          className="h-3.5 w-3.5 text-muted-foreground"
                          strokeWidth={1.5}
                        />
                        {plan.durationMinutes}m
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Dumbbell
                          className="h-3.5 w-3.5 text-muted-foreground"
                          strokeWidth={1.5}
                        />
                        {plan.exercises.length} exercises
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="mt-2 space-y-3">
                    <p className="text-xs leading-5 text-secondary-foreground">
                      Complete onboarding to ground Coach responses in your
                      daily session.
                    </p>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="w-full rounded-full"
                    >
                      <Link href="/onboarding">Complete profile</Link>
                    </Button>
                  </div>
                )}
              </div>

              {isReady && (
                <>
                  <div className="border-t border-border pt-4">
                    <p className="font-mono text-xs text-muted-foreground">
                      Focus movement
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5 lg:flex-col">
                      {plan.exercises.map(exercise => {
                        const selected = focusExerciseSlug === exercise.slug;
                        return (
                          <button
                            key={exercise.slug}
                            type="button"
                            onClick={() =>
                              setFocusExerciseSlug(current =>
                                current === exercise.slug
                                  ? undefined
                                  : exercise.slug
                              )
                            }
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                              selected
                                ? "border-primary/40 bg-primary/10 font-medium text-foreground"
                                : "border-border bg-background text-secondary-foreground hover:bg-secondary hover:text-foreground"
                            }`}
                          >
                            <span className="truncate">{exercise.name}</span>
                            <span className="ml-2 shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                              {exercise.sets}×
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-border pt-4">
                    <p className="font-mono text-xs text-muted-foreground">
                      Signals active
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {plan.reasonCodes.map(code => (
                        <span
                          key={code}
                          className="rounded-full border border-border bg-background px-2.5 py-0.5 font-mono text-[11px] text-secondary-foreground"
                        >
                          {formatReasonLabel(code)}
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeProfile && (
                <div className="border-t border-border pt-4 font-mono text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Fatigue</span>
                    <span className="text-foreground tabular-nums">
                      {activeProfile.fatigueLevel ?? "—"}/5
                    </span>
                  </div>
                  <div className="mt-1.5 flex justify-between">
                    <span>Sleep</span>
                    <span className="text-foreground tabular-nums">
                      {activeProfile.sleepQuality ?? "—"}/5
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>

        <AIChatBox
          messages={messages}
          onSendMessage={content => send(content)}
          onClear={() => {
            setMessages([]);
            clearThread.mutate();
          }}
          isLoading={ask.isPending}
          height="560px"
          contextSlot={contextSlot}
          suggestedPrompts={suggestedPrompts}
        />
      </div>
    </div>
  );
}
