-- When the invited person turned the invitation down from its link (QA 49).
ALTER TABLE "workspace_invitations" ADD COLUMN "declined_at" TIMESTAMPTZ(6);
