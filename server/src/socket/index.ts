import { Server, Socket } from 'socket.io';
import type { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { verifyToken } from '../utils/auth';
import { canManageEvent, findUser } from '../utils/eventAccess';
import { responseBatcher } from '../utils/responseBatcher';
import { photoSizes } from '../utils/questionPhoto';
import { countLive, liveFields, staleCounts } from '../utils/liveEvent';
import { redisEnabled } from '../config/redis';

type Ack = (result: { ok: boolean }) => void;

/** What a phone may know about a question. The photo travels as a URL, never as bytes. */
async function publicQuestion(eventId: string, questionId: string) {
  const [question, photos, total] = await Promise.all([
    prisma.question.findFirst({
      where: { id: questionId, eventId },
      select: { id: true, text: true, description: true, options: true, timeLimit: true, order: true },
    }),
    photoSizes(eventId),
    prisma.question.count({ where: { eventId } }),
  ]);
  return question && { ...question, photo: photos.get(question.id) ?? null, total };
}

type AuthedSocket = Socket & { data: { user?: { userId: string; email: string } } };

/**
 * Moves the show on. Phones get the version with every message and ignore an older one:
 * a phone that wakes up in this very moment may be told what was on a blink ago.
 */
async function setLive(eventId: string, data: Prisma.EventUncheckedUpdateInput): Promise<number> {
  const { updatedAt } = await prisma.event.update({ where: { id: eventId }, data, select: { updatedAt: true } });
  return updatedAt.getTime();
}

/** Everything a host screen needs to draw the current picture, after opening, a lost line or a restart. */
export async function syncHosts(io: Server, room: string, eventId: string): Promise<void> {
  const [event, counts] = await Promise.all([
    prisma.event.findUnique({ where: { id: eventId }, select: liveFields }),
    countLive(eventId),
  ]);
  io.to(room).emit('host:sync', {
    ...counts,
    now: Date.now(),
    questionId: event?.isLive ? event.currentQuestionId : null,
    // Without a start time the answers are locked.
    startedAt: event?.currentQuestionStartedAt?.getTime() ?? null,
  });
}

async function requireEventHost(socket: AuthedSocket, eventId: string) {
  const authed = socket.data.user;
  if (!authed || !eventId) return null;

  const [user, event] = await Promise.all([
    findUser(authed.userId),
    prisma.event.findUnique({ where: { id: eventId } }),
  ]);

  if (!user || !event || !canManageEvent(user, event)) return null;
  return { user, event };
}

/**
 * Load the participant named by the socket payload, rejecting anyone who cannot
 * present the join token issued when the row was created. Rows predating the
 * token column have a null token and stay reachable by id alone.
 */
async function authenticateParticipant(eventId: string, participantId: string, joinToken?: string) {
  if (!eventId || !participantId) return null;

  const participant = await prisma.participant.findUnique({ where: { id: participantId } });
  if (!participant || participant.eventId !== eventId) return null;
  if (participant.joinToken && participant.joinToken !== joinToken) return null;

  return participant;
}

const HOST_UPDATE_INTERVAL_MS = 1000;

// Answers that were being accepted at the moment the quiz ends reach the queue within
// this pause, so they are part of the result everyone sees.
const SETTLE_MS = 100;

export const initializeSocket = (io: Server) => {
  // One count per second and event, however many answers come in. Without this a
  // spike of 1500 answers becomes 1500 messages to the host.
  let counting = false;
  const counterTimer = setInterval(async () => {
    if (counting || staleCounts.size === 0) return;
    counting = true;
    const events = [...staleCounts];
    staleCounts.clear();
    try {
      await responseBatcher.flush();
      for (const eventId of events) io.to(`host-${eventId}`).emit('host:counts', await countLive(eventId));
    } catch (error) {
      console.error('Counting failed, trying again:', error);
      events.forEach((eventId) => staleCounts.add(eventId));
    }
    counting = false;
  }, HOST_UPDATE_INTERVAL_MS);
  counterTimer.unref();

  // Answers wait in the memory of the instance that took them. Before a result is
  // read, every instance has to write its own.
  if (redisEnabled) {
    io.on('responses:flush', (done: () => void) => {
      void responseBatcher.flush().finally(() => done());
    });
    responseBatcher.flushPeers = () =>
      io.serverSideEmitWithAck('responses:flush').catch((error) => {
        console.error('Another instance did not confirm its answers:', error);
      });
  }

  io.use((socket: AuthedSocket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      return next();
    }
    const decoded = verifyToken(token);
    if (!decoded) {
      return next(new Error('Invalid token'));
    }
    socket.data.user = decoded;
    next();
  });

  io.on('connection', (socket: AuthedSocket) => {
    socket.on('host:join', async (eventId: string) => {
      try {
        const access = await requireEventHost(socket, eventId);
        if (!access) return;

        socket.join(`host-${eventId}`);
        await syncHosts(io, socket.id, eventId);
      } catch (error) {
        console.error('host:join error:', error);
      }
    });

    socket.on('participant:join', async (eventId: string, participantId: string, joinToken?: string, ack?: (now: number) => void) => {
      try {
        const participant = await authenticateParticipant(eventId, participantId, joinToken);
        // A phone that just woke up uses this to find out whether its line is dead.
        if (typeof ack === 'function') ack(Date.now());
        if (!participant) {
          socket.emit('participant:rejected', { message: 'This session is no longer valid. Please join again.' });
          return;
        }

        socket.join(`event-${eventId}`);
        staleCounts.add(eventId);

        const event = await prisma.event.findUnique({
          where: { id: eventId },
          select: liveFields,
        });
        if (!event) return;
        const version = event.updatedAt.getTime();
        const questionId = event.isLive ? event.currentQuestionId : null;
        const [question, response] = questionId
          ? await Promise.all([
              publicQuestion(eventId, questionId),
              prisma.response.findUnique({ where: { questionId_participantId: { questionId, participantId } } }),
            ])
          : [];

        if (question) {
          socket.emit('participant:questionActive', {
            version,
            question,
            selectedOption:
              responseBatcher.pendingOption(question.id, participantId) ?? response?.selectedOption ?? null,
            startedAt: event.currentQuestionStartedAt?.getTime() ?? null,
            now: Date.now(),
          });
        } else if (!event.isLive && (await prisma.response.count({ where: { participantId } })) > 0) {
          // Not live, but this person has answered: the quiz is over, so a phone that
          // reloads lands on its result and not in the waiting room.
          socket.emit('participant:quizEnded', { version });
        }
      } catch (error) {
        console.error('participant:join error:', error);
      }
    });

    socket.on('host:nextQuestion', async (eventId: string, questionId: string, ack?: Ack) => {
      const reply: Ack = (result) => typeof ack === 'function' && ack(result);
      try {
        const access = await requireEventHost(socket, eventId);
        const question = access && questionId ? await publicQuestion(eventId, questionId) : null;
        if (!question) return reply({ ok: false });

        const startedAt = new Date();
        const version = await setLive(eventId, {
          isLive: true,
          currentQuestionId: question.id,
          currentQuestionStartedAt: startedAt,
        });

        const timing = { startedAt: startedAt.getTime(), now: Date.now() };
        io.to(`event-${eventId}`).emit('participant:questionActive', { version, question, ...timing });
        io.to(`host-${eventId}`).emit('host:questionStarted', {
          questionId: question.id,
          ...timing,
          ...(await countLive(eventId)),
        });
        reply({ ok: true });
      } catch (error) {
        console.error('host:nextQuestion error:', error);
        reply({ ok: false });
      }
    });

    // Stops the answers to a question. No number goes out, to the stage or to a phone:
    // the result waits for the end. Also used to step back to an earlier question, which
    // never opens it again by accident.
    socket.on('host:lockAnswers', async (eventId: string, questionId: string, ack?: Ack) => {
      const reply: Ack = (result) => typeof ack === 'function' && ack(result);
      try {
        const access = await requireEventHost(socket, eventId);
        const question =
          access && questionId
            ? await prisma.question.findFirst({ where: { id: questionId, eventId }, select: { id: true } })
            : null;
        if (!question) return reply({ ok: false });

        const version = await setLive(eventId, {
          isLive: true,
          currentQuestionId: question.id,
          currentQuestionStartedAt: null,
        });
        io.to(`event-${eventId}`).emit('participant:questionLocked', { version });
        io.to(`host-${eventId}`).emit('host:locked', { questionId: question.id });
        reply({ ok: true });
      } catch (error) {
        console.error('host:lockAnswers error:', error);
        reply({ ok: false });
      }
    });

    socket.on('host:endQuiz', async (eventId: string, ack?: Ack) => {
      const reply: Ack = (result) => typeof ack === 'function' && ack(result);
      try {
        if (!(await requireEventHost(socket, eventId))) return reply({ ok: false });

        // Announced last: a phone asks for its result the moment it hears the quiz is over.
        const version = await setLive(eventId, {
          isLive: false,
          currentQuestionId: null,
          currentQuestionStartedAt: null,
        });
        await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
        await responseBatcher.flushAll();

        io.to(`event-${eventId}`).emit('participant:quizEnded', { version });
        io.to(`host-${eventId}`).emit('host:ended');

        reply({ ok: true });
      } catch (error) {
        console.error('host:endQuiz error:', error);
        reply({ ok: false });
      }
    });
  });
};
