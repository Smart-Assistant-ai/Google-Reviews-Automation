import type { Prisma } from '@prisma/client';
import { onTestFinished } from 'vitest';
import { prisma } from '../../src/lib/prisma';

// Wipes every table between tests. The global setup has already refused any non-test database.
export async function resetDb(): Promise<void> {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const tables = rows.map((row) => `"${row.tablename}"`).join(', ');
  if (tables) await prisma.$executeRawUnsafe(`TRUNCATE ${tables} CASCADE`);
}

// Makes every activity entry written inside a transaction fail, to show the change it records is
// undone with it. Returns the undo, which also runs when the test ends. Patched by hand: Prisma
// serves $transaction in a way vi.spyOn can't put back.
export function failActivityInTransactions(): () => void {
  const original = prisma.$transaction;
  const transaction = original.bind(prisma) as (
    arg: unknown,
    options?: unknown,
  ) => Promise<unknown>;
  const failingLog = { create: () => Promise.reject(new Error('The activity log is down')) };
  const failing = (arg: unknown, options?: unknown) => {
    if (typeof arg !== 'function') return transaction(arg, options);
    const work = arg as (tx: Prisma.TransactionClient) => Promise<unknown>;
    return transaction(
      (tx: Prisma.TransactionClient) =>
        work(
          new Proxy(tx, {
            get: (target, key) => (key === 'auditLog' ? failingLog : Reflect.get(target, key)),
          }),
        ),
      options,
    );
  };
  const set = (value: unknown): void => {
    Object.defineProperty(prisma, '$transaction', { configurable: true, writable: true, value });
  };
  set(failing);
  const undo = () => set(original);
  onTestFinished(undo);
  return undo;
}
