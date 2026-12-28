-- Replies already on Google are ones we know about, so the owner isn't asked about their own reply
-- the next time they edit it. The next sync corrects any that were changed on Google meanwhile.
UPDATE "replies"
SET "google_text" = "text",
    "google_updated_at" = "posted_at",
    "google_listed_at" = CASE WHEN "state" = 'pending_google' THEN NULL ELSE "posted_at" END,
    "updated_at" = "updated_at"
WHERE "state" IN ('pending_google', 'live', 'rejected') AND "text" <> '';
