export type QueuedWorkoutSet = {
  id: string;
  workoutId: number;
  workoutExerciseId: number;
  setNumber: number;
  targetReps: string;
  actualReps: number;
  loadKg?: number;
  perceivedExertion?: number;
  queuedAt: number;
};

const QUEUE_KEY = "heuristic-offline-set-queue-v1";

export function readOfflineSetQueue(): QueuedWorkoutSet[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineSet(
  payload: Omit<QueuedWorkoutSet, "id" | "queuedAt">
): QueuedWorkoutSet[] {
  const queue = readOfflineSetQueue();
  const next: QueuedWorkoutSet[] = [
    ...queue,
    {
      ...payload,
      id: `${payload.workoutId}-${payload.workoutExerciseId}-${payload.setNumber}-${Date.now()}`,
      queuedAt: Date.now(),
    },
  ];
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("heuristic-offline-queue-change"));
  } catch {
    // localStorage unavailable
  }
  return next;
}

export function removeOfflineSetById(id: string): QueuedWorkoutSet[] {
  const next = readOfflineSetQueue().filter(item => item.id !== id);
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("heuristic-offline-queue-change"));
  } catch {
    // localStorage unavailable
  }
  return next;
}
