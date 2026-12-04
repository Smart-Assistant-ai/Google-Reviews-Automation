import type { OneTimeTokenPurpose, Prisma } from '@prisma/client';
import { hashToken, randomToken } from '../../lib/crypto';
import { HttpError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';

const TTL_MS: Record<OneTimeTokenPurpose, number> = {
  verify_email: 48 * 3_600_000,
  reset_password: 3_600_000,
};

// Issuing a new link cancels older ones of the same kind. Given `tx`, it does so inside that
// transaction, such as a lock's, so it lands or is undone together with the rest of it.
export async function issueToken(
  userId: string,
  purpose: OneTimeTokenPurpose,
  tx?: Prisma.TransactionClient,
): Promise<string> {
  const token = randomToken();
  const write = async (db: Prisma.TransactionClient) => {
    await db.oneTimeToken.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt: new Date() },
    });
    const now = Date.now();
    await db.oneTimeToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hashToken(token),
        // Postgres would date it from when the transaction began, which can be a while earlier
        // inside a lock. The resend limits count from when the link was made.
        createdAt: new Date(now),
        expiresAt: new Date(now + TTL_MS[purpose]),
      },
    });
  };
  if (tx) await write(tx);
  else await prisma.$transaction(write);
  return token;
}

// Whose link this is, without using it up, for checks that should leave the link working.
export async function tokenOwner(
  token: string,
  purpose: OneTimeTokenPurpose,
): Promise<string | null> {
  const row = await prisma.oneTimeToken.findFirst({
    where: { tokenHash: hashToken(token), purpose, usedAt: null, expiresAt: { gt: new Date() } },
    select: { userId: true },
  });
  return row?.userId ?? null;
}

// One atomic update decides who gets it, so a link can't be used twice even at the same moment.
export async function consumeToken(token: string, purpose: OneTimeTokenPurpose): Promise<string> {
  const tokenHash = hashToken(token);
  const claimed = await prisma.oneTimeToken.updateMany({
    where: { tokenHash, purpose, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (claimed.count === 0)
    throw new HttpError(400, 'This link has expired or was already used', 'invalid_token');
  const row = await prisma.oneTimeToken.findUniqueOrThrow({ where: { tokenHash } });
  return row.userId;
}
