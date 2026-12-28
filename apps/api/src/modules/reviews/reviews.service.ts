import type { Review as ReviewDto, ReviewList, ReviewStatus, ReviewTab } from '@replypilot/shared';
import type { GoogleConnection, Prisma, Reply, Review } from '@prisma/client';
import { env } from '../../config';
import { notFound } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import {
  accessibleLocationIds,
  assertLocationAccess,
  refuseLocation,
  type MemberContext,
} from '../workspaces/access';
import { planLimits } from '../billing/service';
import { needsReconnect, usesFakeData } from '../google/connection.service';
import { sameText, WAITING_HERE } from '../google/reply-sync';
import { cleanTopics } from './analysis';

const BACKLOG_DAYS = 30;
const backlogCutoff = () => new Date(Date.now() - BACKLOG_DAYS * 86_400_000);

type ReviewRow = Review & {
  reply: Reply | null;
  location: {
    id: string;
    title: string;
    connection: Pick<GoogleConnection, 'provider' | 'dataSource' | 'status'>;
  };
};

const REPLY_STATUS: Record<Reply['state'], ReviewStatus> = {
  drafting: 'drafting',
  draft: 'draft',
  posting: 'posting',
  pending_google: 'pending',
  live: 'live',
  rejected: 'rejected',
  failed: 'failed',
};

function statusOf(review: ReviewRow): ReviewStatus {
  if (review.reply) return REPLY_STATUS[review.reply.state];
  return review.createTime < backlogCutoff() ? 'backlog' : 'needs_reply';
}

function onGoogle(reply: Reply) {
  if (reply.googleText === null || !WAITING_HERE.includes(reply.state)) return null;
  if (sameText(reply.googleText, reply.text)) return null;
  return { text: reply.googleText, updatedAt: reply.googleUpdatedAt?.toISOString() ?? null };
}

function changedAfterReply({ editedAt, reply }: ReviewRow): boolean {
  if (!editedAt || !reply || !['pending_google', 'live'].includes(reply.state)) return false;
  const answeredAt = reply.googleUpdatedAt ?? reply.postedAt;
  return answeredAt !== null && editedAt > answeredAt;
}

// `analysed` is whether the workspace's plan shows how each review feels and what it is about.
function reviewDto(review: ReviewRow, analysed: boolean): ReviewDto {
  const { reply } = review;
  return {
    id: review.id,
    location: { id: review.location.id, title: review.location.title },
    reviewerName: review.reviewerName,
    reviewerPhotoUrl: review.reviewerPhotoUrl,
    starRating: review.starRating,
    comment: review.comment,
    media: review.media as unknown[],
    createTime: review.createTime.toISOString(),
    language: review.language,
    sentiment: analysed ? review.sentiment : null,
    // Saved before topics were checked, a review may hold something else, which would break the screen.
    topics: analysed ? cleanTopics(review.topics) : [],
    status: statusOf(review),
    purged: review.purgedAt !== null,
    postingOff: !usesFakeData(review.location.connection) && !env.GOOGLE_POSTING_ENABLED,
    reconnectNeeded: needsReconnect(review.location.connection),
    removedOnGoogle: review.removedOnGoogleAt !== null,
    changedAfterReply: changedAfterReply(review),
    reply: reply
      ? {
          id: reply.id,
          text: reply.text,
          source: reply.source,
          state: reply.state,
          googleReplyState: reply.googleReplyState,
          policyViolation: reply.policyViolation,
          error: reply.error,
          postedAt: reply.postedAt?.toISOString() ?? null,
          onGoogle: onGoogle(reply),
        }
      : null,
  };
}

function tabFilter(tab: ReviewTab): Prisma.ReviewWhereInput {
  const cutoff = backlogCutoff();
  switch (tab) {
    case 'todo':
      return {
        OR: [
          { reply: { is: null }, createTime: { gte: cutoff } },
          { reply: { is: { state: { in: ['drafting', 'draft', 'rejected', 'failed'] } } } },
        ],
      };
    case 'posted':
      return { reply: { is: { state: { in: ['posting', 'pending_google', 'live'] } } } };
    case 'backlog':
      return { reply: { is: null }, createTime: { lt: cutoff } };
    default:
      return {};
  }
}

export interface ListOptions {
  locationId?: string;
  tab: ReviewTab;
  stars?: string;
  q?: string;
  page: number;
  pageSize: number;
}

// Filtering and counting happen in the database, so a business with thousands of reviews stays fast.
export async function listReviews(
  member: MemberContext,
  options: ListOptions,
): Promise<ReviewList> {
  if (options.locationId) await assertLocationAccess(member, options.locationId);
  const locationIds = options.locationId
    ? [options.locationId]
    : await accessibleLocationIds(member);

  const base: Prisma.ReviewWhereInput = {
    workspaceId: member.workspaceId,
    locationId: { in: locationIds },
    location: { status: { not: 'available' } },
    // Gone from Google, so there's nothing left to answer.
    removedOnGoogleAt: null,
    ...(options.stars ? { starRating: { in: options.stars.split(',').map(Number) } } : {}),
    ...(options.q
      ? {
          AND: [
            {
              OR: [
                { comment: { contains: options.q, mode: 'insensitive' } },
                { reviewerName: { contains: options.q, mode: 'insensitive' } },
              ],
            },
          ],
        }
      : {}),
  };

  const count = (tab: ReviewTab) => prisma.review.count({ where: { ...base, ...tabFilter(tab) } });
  const [limits, rows, todo, posted, backlog, all] = await Promise.all([
    planLimits(member.workspaceId),
    prisma.review.findMany({
      where: { ...base, ...tabFilter(options.tab) },
      include: {
        reply: true,
        location: {
          select: {
            id: true,
            title: true,
            connection: { select: { provider: true, dataSource: true, status: true } },
          },
        },
      },
      orderBy: { createTime: 'desc' },
      skip: (options.page - 1) * options.pageSize,
      take: options.pageSize,
    }),
    count('todo'),
    count('posted'),
    count('backlog'),
    count('all'),
  ]);

  const counts = { todo, posted, backlog, all };
  return {
    reviews: rows.map((row) => reviewDto(row, limits.sentiment)),
    counts,
    page: options.page,
    pageSize: options.pageSize,
    total: counts[options.tab],
  };
}

// Goes through the access rule, so another workspace answers 404, and a location taken off this
// member's list says so.
export async function loadReview(member: MemberContext, reviewId: string) {
  const review = await prisma.review.findFirst({
    where: { id: reviewId, workspaceId: member.workspaceId },
    include: { reply: true, location: { include: { connection: true } } },
  });
  if (!review) throw notFound('Review not found');
  const allowed = await accessibleLocationIds(member);
  if (!allowed.includes(review.locationId)) {
    throw await refuseLocation(member, review.locationId, 'Review not found');
  }
  return review;
}

export async function getReview(member: MemberContext, reviewId: string): Promise<ReviewDto> {
  const review = await loadReview(member, reviewId);
  return reviewDto(review, (await planLimits(member.workspaceId)).sentiment);
}
