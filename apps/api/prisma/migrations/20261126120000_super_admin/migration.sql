-- ReplyPilot's own staff. Set with pnpm super-admin, or by hand in SQL.
ALTER TABLE "users" ADD COLUMN "is_super_admin" BOOLEAN NOT NULL DEFAULT false;
