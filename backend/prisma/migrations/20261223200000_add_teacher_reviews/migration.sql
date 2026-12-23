-- Teacher decisions on live questions and lessons, with the wording each one
-- replaced. Adds two tables and two empty lesson columns; no existing row changes.
CREATE TABLE "question_reviews" (
    "id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "reviewer_id" TEXT,
    "reviewer_name" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "note" TEXT,
    "before" TEXT,
    "question_version" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_reviews_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "question_reviews_question_id_created_at_idx"
ON "question_reviews"("question_id", "created_at");

CREATE INDEX "question_reviews_reviewer_id_created_at_idx"
ON "question_reviews"("reviewer_id", "created_at");

ALTER TABLE "question_reviews"
ADD CONSTRAINT "question_reviews_question_id_fkey"
FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "question_reviews"
ADD CONSTRAINT "question_reviews_reviewer_id_fkey"
FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "lessons"
ADD COLUMN "reviewed_by" TEXT,
ADD COLUMN "reviewed_at" TIMESTAMP(3);

CREATE TABLE "lesson_reviews" (
    "id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "reviewer_id" TEXT,
    "reviewer_name" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "note" TEXT,
    "before" TEXT,
    "lesson_version" INTEGER NOT NULL,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_reviews_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "lesson_reviews_lesson_id_created_at_idx"
ON "lesson_reviews"("lesson_id", "created_at");

CREATE INDEX "lesson_reviews_reviewer_id_created_at_idx"
ON "lesson_reviews"("reviewer_id", "created_at");

CREATE INDEX "lesson_reviews_action_resolved_at_idx"
ON "lesson_reviews"("action", "resolved_at");

ALTER TABLE "lesson_reviews"
ADD CONSTRAINT "lesson_reviews_lesson_id_fkey"
FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "lesson_reviews"
ADD CONSTRAINT "lesson_reviews_reviewer_id_fkey"
FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
