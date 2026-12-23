-- Daily totals of how the site is used. Counts only: nothing about who was counted.
CREATE TABLE "daily_usage" (
    "day" DATE NOT NULL,
    "event" TEXT NOT NULL,
    "track_id" TEXT NOT NULL DEFAULT '',
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "daily_usage_pkey" PRIMARY KEY ("day", "event", "track_id")
);
