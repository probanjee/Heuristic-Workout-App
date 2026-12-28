CREATE TABLE "auth_challenges" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer,
	"identifier" varchar(320) NOT NULL,
	"channel" text NOT NULL,
	"purpose" text NOT NULL,
	"challengeHash" varchar(128) NOT NULL,
	"expiresAt" timestamp NOT NULL,
	"attemptCount" integer DEFAULT 0 NOT NULL,
	"sentAt" timestamp DEFAULT now() NOT NULL,
	"consumedAt" timestamp
);
--> statement-breakpoint
CREATE TABLE "coach_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"focusExerciseSlug" varchar(96),
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_workouts" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"workoutDate" varchar(10) NOT NULL,
	"title" varchar(160) NOT NULL,
	"goal" varchar(64) NOT NULL,
	"durationMinutes" integer NOT NULL,
	"reasonCodes" text NOT NULL,
	"status" text DEFAULT 'planned' NOT NULL,
	"startedAt" timestamp,
	"completedAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(96) NOT NULL,
	"name" varchar(160) NOT NULL,
	"primaryMuscle" varchar(64) NOT NULL,
	"secondaryMuscles" text,
	"equipment" varchar(64) NOT NULL,
	"difficulty" text NOT NULL,
	"movementPattern" varchar(64) NOT NULL,
	"instructions" text NOT NULL,
	"defaultSets" integer NOT NULL,
	"defaultReps" varchar(32) NOT NULL,
	"restSeconds" integer NOT NULL,
	"alternativeSlugs" text,
	"isSystemVerified" integer DEFAULT 1 NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exercises_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"avatarUrl" text,
	"avatarKey" varchar(255),
	"onboardingStep" integer DEFAULT 0 NOT NULL,
	"onboardingCompleted" integer DEFAULT 0 NOT NULL,
	"age" integer,
	"birthDate" timestamp,
	"gender" varchar(32),
	"heightCm" integer,
	"weightKg" integer,
	"fitnessLevel" varchar(32),
	"primaryGoal" varchar(64),
	"secondaryGoal" varchar(64),
	"workoutDaysPerWeek" integer,
	"workoutDurationMinutes" integer,
	"preferredWorkoutTime" varchar(16),
	"reminderEnabled" integer DEFAULT 0 NOT NULL,
	"environment" varchar(32),
	"equipment" text,
	"exerciseExclusions" text,
	"sleepQuality" integer,
	"fatigueLevel" integer,
	"recoveryFeeling" varchar(32),
	"quotePreference" varchar(32),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_profiles_userId_unique" UNIQUE("userId")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"openId" varchar(64) NOT NULL,
	"name" text,
	"email" varchar(320),
	"loginMethod" varchar(64),
	"passwordHash" text,
	"emailVerifiedAt" timestamp,
	"phoneNumber" varchar(24),
	"phoneVerifiedAt" timestamp,
	"role" text DEFAULT 'user' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"lastSignedIn" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_openId_unique" UNIQUE("openId"),
	CONSTRAINT "users_phoneNumber_unique" UNIQUE("phoneNumber")
);
--> statement-breakpoint
CREATE TABLE "workout_exercises" (
	"id" serial PRIMARY KEY NOT NULL,
	"workoutId" integer NOT NULL,
	"exerciseId" integer NOT NULL,
	"position" integer NOT NULL,
	"sets" integer NOT NULL,
	"reps" varchar(32) NOT NULL,
	"restSeconds" integer NOT NULL,
	"completedAt" timestamp
);
--> statement-breakpoint
CREATE TABLE "workout_feedback" (
	"id" serial PRIMARY KEY NOT NULL,
	"workoutId" integer NOT NULL,
	"energy" integer,
	"difficulty" integer,
	"notes" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "workout_feedback_workoutId_unique" UNIQUE("workoutId")
);
--> statement-breakpoint
CREATE TABLE "workout_sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"workoutExerciseId" integer NOT NULL,
	"setNumber" integer NOT NULL,
	"targetReps" varchar(32) NOT NULL,
	"actualReps" integer,
	"loadKg" integer,
	"perceivedExertion" integer,
	"completedAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
