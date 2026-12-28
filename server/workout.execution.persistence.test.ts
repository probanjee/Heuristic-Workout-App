import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL("../drizzle/0000_worthless_groot.sql", import.meta.url),
  "utf8"
);

describe("workout execution persistence contract", () => {
  it("contains non-destructive PostgreSQL tables for set logs, feedback, and coach history", () => {
    expect(migration).toMatch(/CREATE TABLE "workout_sets"/i);
    expect(migration).toMatch(/CREATE TABLE "workout_feedback"/i);
    expect(migration).toMatch(/CREATE TABLE "coach_messages"/i);
    expect(migration).toMatch(/workoutExerciseId/i);
    expect(migration).toMatch(/actualReps/i);
    expect(migration).toMatch(/loadKg/i);
    expect(migration).toMatch(/perceivedExertion/i);
    expect(migration).toMatch(/completedAt/i);
    expect(migration).toMatch(/workoutId/i);
    expect(migration).not.toMatch(/DROP TABLE/i);
  });

  it("keeps execution records attached to workout-owned entities", () => {
    expect(migration).toMatch(/"workoutId" integer NOT NULL/);
    expect(migration).toMatch(/"workoutExerciseId" integer NOT NULL/);
    expect(migration).toMatch(/workout_feedback_workoutId_unique/);
    expect(migration).toMatch(/daily_workouts/i);
    expect(migration).toMatch(/workout_exercises/i);
  });
});
