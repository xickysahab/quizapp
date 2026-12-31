import prisma from '../config/prisma';

/**
 * The event row is the only record of what is on. Every instance reads the same one,
 * and a restart changes nothing. A live question without a start time is a locked one.
 */
export const liveFields = {
  isLive: true,
  currentQuestionId: true,
  currentQuestionStartedAt: true,
  updatedAt: true,
} as const;

type LiveEvent = {
  isLive: boolean;
  currentQuestionId: string | null;
  currentQuestionStartedAt: Date | null;
  updatedAt: Date;
};

// An answer tapped just before the lock may still be on its way through a busy network.
const GRACE_MS = 2000;

/** Why an answer to this question is refused right now, or null when it counts. */
export function whyRefused(
  event: LiveEvent,
  question: { id: string; timeLimit: number | null },
  now = Date.now()
): string | null {
  if (!event.isLive || event.currentQuestionId !== question.id) return 'This question is no longer active.';
  const startedAt = event.currentQuestionStartedAt?.getTime();
  // Locking is the last thing that happened to a locked event.
  const lockedAt = !startedAt
    ? event.updatedAt.getTime()
    : question.timeLimit
      ? startedAt + question.timeLimit * 1000
      : Infinity;
  return now > lockedAt + GRACE_MS ? 'Answers are locked for this question.' : null;
}

/** Events whose numbers on the big screen are out of date. The socket layer counts them once a second. */
export const staleCounts = new Set<string>();

/** Everyone who joined, so the number never drops because phones went to sleep, and the answers so far. */
export async function countLive(eventId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { currentQuestionId: true, _count: { select: { participants: true } } },
  });
  return {
    participantCount: event?._count.participants ?? 0,
    responseCount: event?.currentQuestionId
      ? await prisma.response.count({ where: { questionId: event.currentQuestionId } })
      : 0,
  };
}
