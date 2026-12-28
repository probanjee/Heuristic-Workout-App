-- KINETIQ integrity, revocation, idempotency, and hot-path indexes migration.
-- Apply against Neon PostgreSQL after backing up existing data (and verifying no orphan rows).

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "sessionVersion" integer NOT NULL DEFAULT 0;

ALTER TABLE "workout_sets"
  ADD COLUMN IF NOT EXISTS "clientEventId" varchar(128);

CREATE UNIQUE INDEX IF NOT EXISTS "users_email_lower_idx"
  ON "users" (lower("email"))
  WHERE "email" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "workout_sets_clientEventId_unique"
  ON "workout_sets" ("clientEventId");

CREATE INDEX IF NOT EXISTS "auth_challenges_identifier_purpose_idx"
  ON "auth_challenges" ("identifier", "purpose");

CREATE INDEX IF NOT EXISTS "daily_workouts_user_date_idx"
  ON "daily_workouts" ("userId", "workoutDate");

CREATE INDEX IF NOT EXISTS "workout_exercises_workout_idx"
  ON "workout_exercises" ("workoutId");

CREATE INDEX IF NOT EXISTS "workout_sets_exercise_idx"
  ON "workout_sets" ("workoutExerciseId");

CREATE INDEX IF NOT EXISTS "coach_messages_user_created_idx"
  ON "coach_messages" ("userId", "createdAt");

-- Clean orphan rows safely before adding NOT VALID / validated foreign keys.
DELETE FROM "user_profiles" WHERE "userId" NOT IN (SELECT "id" FROM "users");
DELETE FROM "auth_challenges" WHERE "userId" IS NOT NULL AND "userId" NOT IN (SELECT "id" FROM "users");
DELETE FROM "daily_workouts" WHERE "userId" NOT IN (SELECT "id" FROM "users");
DELETE FROM "workout_exercises" WHERE "workoutId" NOT IN (SELECT "id" FROM "daily_workouts");
DELETE FROM "workout_sets" WHERE "workoutExerciseId" NOT IN (SELECT "id" FROM "workout_exercises");
DELETE FROM "workout_feedback" WHERE "workoutId" NOT IN (SELECT "id" FROM "daily_workouts");
DELETE FROM "coach_messages" WHERE "userId" NOT IN (SELECT "id" FROM "users");

DO $$ BEGIN
  ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_userId_users_id_fk"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "auth_challenges" ADD CONSTRAINT "auth_challenges_userId_users_id_fk"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "daily_workouts" ADD CONSTRAINT "daily_workouts_userId_users_id_fk"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_workoutId_daily_workouts_id_fk"
    FOREIGN KEY ("workoutId") REFERENCES "daily_workouts"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_exerciseId_exercises_id_fk"
    FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE restrict;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "workout_sets" ADD CONSTRAINT "workout_sets_workoutExerciseId_workout_exercises_id_fk"
    FOREIGN KEY ("workoutExerciseId") REFERENCES "workout_exercises"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "workout_feedback" ADD CONSTRAINT "workout_feedback_workoutId_daily_workouts_id_fk"
    FOREIGN KEY ("workoutId") REFERENCES "daily_workouts"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "coach_messages" ADD CONSTRAINT "coach_messages_userId_users_id_fk"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE cascade;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
