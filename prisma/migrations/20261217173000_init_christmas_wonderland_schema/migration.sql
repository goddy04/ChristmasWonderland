-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "game_status" AS ENUM ('SETUP', 'REGISTRATION_OPEN', 'ASSIGNMENTS_GENERATED', 'CONTRIBUTIONS_IN_PROGRESS', 'READY_FOR_REVEAL', 'REVEAL_AVAILABLE', 'RESET');

-- CreateTable
CREATE TABLE "games" (
    "id" UUID NOT NULL,
    "participant_limit" INTEGER,
    "reveal_at" TIMESTAMPTZ(6),
    "admin_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "status" "game_status" NOT NULL DEFAULT 'SETUP',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "reset_at" TIMESTAMPTZ(6),

    CONSTRAINT "games_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participants" (
    "id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "display_name" VARCHAR(60) NOT NULL,
    "normalized_name" VARCHAR(60) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "santa_participant_id" UUID NOT NULL,
    "child_participant_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ornament_designs" (
    "id" VARCHAR(64) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "asset_path" VARCHAR(255) NOT NULL,
    "thumbnail_path" VARCHAR(255) NOT NULL,
    "description" VARCHAR(240) NOT NULL,
    "material_config" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ornament_designs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contributions" (
    "id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "message_content" TEXT NOT NULL,
    "alias" VARCHAR(60) NOT NULL,
    "ornament_design_id" VARCHAR(64),
    "tree_slot_index" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "submitted_at" TIMESTAMPTZ(6),

    CONSTRAINT "contributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "administrators" (
    "id" UUID NOT NULL,
    "username" VARCHAR(64) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "administrators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_sessions" (
    "id" UUID NOT NULL,
    "administrator_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_participants_game_id" ON "participants"("game_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_participants_game_normalized_name" ON "participants"("game_id", "normalized_name");

-- CreateIndex
CREATE UNIQUE INDEX "uq_participants_game_id" ON "participants"("game_id", "id");

-- CreateIndex
CREATE INDEX "idx_assignments_game_id" ON "assignments"("game_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_assignments_game_santa" ON "assignments"("game_id", "santa_participant_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_assignments_game_child" ON "assignments"("game_id", "child_participant_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_assignments_game_pair" ON "assignments"("game_id", "santa_participant_id", "child_participant_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_assignments_game_id" ON "assignments"("game_id", "id");

-- CreateIndex
CREATE INDEX "idx_ornament_designs_active_order" ON "ornament_designs"("active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "uq_contributions_assignment_id" ON "contributions"("assignment_id");

-- CreateIndex
CREATE INDEX "idx_contributions_game_submitted" ON "contributions"("game_id", "submitted_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_contributions_game_assignment" ON "contributions"("game_id", "assignment_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_administrators_username" ON "administrators"("username");

-- CreateIndex
CREATE UNIQUE INDEX "uq_admin_sessions_token_hash" ON "admin_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "idx_admin_sessions_admin_id" ON "admin_sessions"("administrator_id");

-- CreateIndex
CREATE INDEX "idx_admin_sessions_expires_at" ON "admin_sessions"("expires_at");

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_game_id_santa_participant_id_fkey" FOREIGN KEY ("game_id", "santa_participant_id") REFERENCES "participants"("game_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_game_id_child_participant_id_fkey" FOREIGN KEY ("game_id", "child_participant_id") REFERENCES "participants"("game_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_game_id_assignment_id_fkey" FOREIGN KEY ("game_id", "assignment_id") REFERENCES "assignments"("game_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_ornament_design_id_fkey" FOREIGN KEY ("ornament_design_id") REFERENCES "ornament_designs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_administrator_id_fkey" FOREIGN KEY ("administrator_id") REFERENCES "administrators"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- =============================================================================
-- Custom PostgreSQL Defense-in-Depth Constraints & Partial Unique Indexes
-- (Per DATABASE_DESIGN.md Sections 4.1 - 4.4)
-- =============================================================================

-- Enforce at most ONE active (non-RESET) game at any instant
CREATE UNIQUE INDEX "uq_games_single_active"
  ON "games" ((true))
  WHERE "status" <> 'RESET'::"game_status";

-- Enforce configurable participant count operational bounds (3..100)
ALTER TABLE "games"
  ADD CONSTRAINT "chk_games_participant_limit_range"
  CHECK ("participant_limit" IS NULL OR ("participant_limit" >= 3 AND "participant_limit" <= 100));

-- Enforce participant_limit & reveal_at are non-null once leaving SETUP (unless RESET)
ALTER TABLE "games"
  ADD CONSTRAINT "chk_games_configured_when_active"
  CHECK (
    "status" IN ('SETUP'::"game_status", 'RESET'::"game_status")
    OR ("participant_limit" IS NOT NULL AND "reveal_at" IS NOT NULL)
  );

-- Enforce reset_at consistency with RESET status
ALTER TABLE "games"
  ADD CONSTRAINT "chk_games_reset_timestamp"
  CHECK (
    ("status" = 'RESET'::"game_status" AND "reset_at" IS NOT NULL)
    OR ("status" <> 'RESET'::"game_status" AND "reset_at" IS NULL)
  );

-- Enforce non-empty participant names
ALTER TABLE "participants"
  ADD CONSTRAINT "chk_participants_non_empty"
  CHECK (length(btrim("display_name")) >= 1 AND length(btrim("normalized_name")) >= 1);

-- Enforce non-self-assignment invariant directly in PostgreSQL
ALTER TABLE "assignments"
  ADD CONSTRAINT "chk_assignments_no_self"
  CHECK ("santa_participant_id" <> "child_participant_id");

-- Enforce message & alias non-empty length bounds
ALTER TABLE "contributions"
  ADD CONSTRAINT "chk_contributions_message_len"
  CHECK (length(btrim("message_content")) >= 1 AND length("message_content") <= 2000);

ALTER TABLE "contributions"
  ADD CONSTRAINT "chk_contributions_alias_len"
  CHECK (length(btrim("alias")) >= 1 AND length("alias") <= 60);

-- Enforce ornament_design_id and tree_slot_index are required before submission
ALTER TABLE "contributions"
  ADD CONSTRAINT "chk_contributions_submitted_complete"
  CHECK (
    "submitted_at" IS NULL
    OR ("ornament_design_id" IS NOT NULL AND "tree_slot_index" IS NOT NULL)
  );

-- Enforce non-negative 3D tree slot index
ALTER TABLE "contributions"
  ADD CONSTRAINT "chk_contributions_slot_non_negative"
  CHECK ("tree_slot_index" IS NULL OR "tree_slot_index" >= 0);

-- Enforce unique 3D branch slot per game for submitted ornaments
CREATE UNIQUE INDEX "uq_contributions_game_slot"
  ON "contributions" ("game_id", "tree_slot_index")
  WHERE "tree_slot_index" IS NOT NULL;
