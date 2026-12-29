-- AlterTable
ALTER TABLE "locations" ADD COLUMN     "last_checked_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "replies" ADD COLUMN     "google_listed_at" TIMESTAMPTZ(6),
ADD COLUMN     "google_text" TEXT,
ADD COLUMN     "google_updated_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "reviews" ADD COLUMN     "edited_at" TIMESTAMPTZ(6),
ADD COLUMN     "reply_deleted_at" TIMESTAMPTZ(6);
