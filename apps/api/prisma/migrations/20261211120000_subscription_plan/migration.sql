-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "plan" TEXT;

-- Plans bought before there were several were all on the single early price.
UPDATE "subscriptions" SET "plan" = 'early' WHERE "stripe_subscription_id" IS NOT NULL;
