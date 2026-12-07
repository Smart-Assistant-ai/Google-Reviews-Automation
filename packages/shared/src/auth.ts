import { z } from 'zod';
import { emailSchema, nameText, passwordSchema } from './common';
import { memberRoleSchema } from './permissions';
import { WORKSPACE_NAME_MAX } from './workspaces';

const nameSchema = nameText(WORKSPACE_NAME_MAX, 'Your name');

export const signupBody = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema.optional(),
  // Becomes the workspace's name.
  businessName: nameText(WORKSPACE_NAME_MAX, 'The business name').optional(),
  inviteToken: z.string().min(1).optional(),
});

export const loginBody = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(1000),
});

export const verifyEmailBody = z.object({ token: z.string().min(1) });

// A confirmation email can be sent again a minute after the last one, and five times an hour.
export const VERIFY_RESEND_SECONDS = 60;
export const VERIFY_RESENDS_PER_HOUR = 5;
// Sent, and how many seconds until another may be asked for.
export const resendVerificationResponse = z.object({
  ok: z.literal(true),
  retryAfter: z.number().int().nonnegative(),
});
export const forgotPasswordBody = z.object({ email: emailSchema });
export const resetPasswordBody = z.object({ token: z.string().min(1), password: passwordSchema });
// Asks whether a reset link still works, without using it up, so the page can say so on opening.
export const checkResetLinkBody = z.object({ token: z.string().min(1) });
export const changePasswordBody = z.object({
  currentPassword: z.string().max(1000).optional(),
  newPassword: passwordSchema,
});
export const updateProfileBody = z.object({ name: nameSchema });
export const deleteAccountBody = z.object({ password: z.string().max(1000).optional() });

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  emailVerified: z.boolean(),
  hasPassword: z.boolean(),
  hasGoogle: z.boolean(),
  // Present only for ReplyPilot's own staff. Everyone else's answer doesn't mention it at all.
  superAdmin: z.literal(true).optional(),
});
export type User = z.infer<typeof userSchema>;

export const workspaceSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: memberRoleSchema,
  scopeAllLocations: z.boolean(),
});
export type WorkspaceSummary = z.infer<typeof workspaceSummarySchema>;

export const meResponse = z.object({
  user: userSchema,
  workspaces: z.array(workspaceSummarySchema),
});
export type Me = z.infer<typeof meResponse>;

// The workspace someone most recently lost through someone else, for the page they land on with
// none left: removed by its owner or an admin, or the whole workspace deleted. Leaving, or deleting
// it yourself, isn't news, so it isn't counted.
export const lostWorkspaceResponse = z.object({
  lost: z
    .object({
      name: z.string(),
      at: z.string(),
      reason: z.enum(['removed', 'deleted']),
    })
    .nullable(),
});
export type LostWorkspace = NonNullable<z.infer<typeof lostWorkspaceResponse>['lost']>;

export const sessionResponse = meResponse.extend({ accessToken: z.string() });
export type SessionResponse = z.infer<typeof sessionResponse>;

export const authConfigResponse = z.object({
  signupMode: z.enum(['allowlist', 'open']),
  googleSignIn: z.boolean(),
  // False when the server sends no email, so the app hides what needs one: confirming an email,
  // resetting a password and inviting a teammate.
  emails: z.boolean(),
  // True when emails aren't really sent, so the web app links to the local inbox instead.
  devOutbox: z.boolean(),
});
export type AuthConfig = z.infer<typeof authConfigResponse>;

export const outboxResponse = z.object({
  emails: z.array(
    z.object({ to: z.string(), subject: z.string(), text: z.string(), sentAt: z.string() }),
  ),
});
export type Outbox = z.infer<typeof outboxResponse>;
