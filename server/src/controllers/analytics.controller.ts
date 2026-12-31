import { Response } from 'express';
import prisma from '../config/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { canManage } from '../utils/eventAccess';
import { responseBatcher } from '../utils/responseBatcher';
import { leadersOf, tally, tallyQuestions, toPercentages } from '../utils/results';
import { toCsv } from '../utils/csv';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const getQuestionAnalytics = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const question = await prisma.question.findUnique({
      where: { id: req.params.id as string },
      select: { id: true, options: true, event: { select: { hostId: true } } },
    });

    if (!question || !(await canManage(req.user?.userId, question.event))) {
      res.status(403).json({ message: 'Forbidden or not found' });
      return;
    }

    await responseBatcher.flushAll();
    res.status(200).json((await tallyQuestions([question]))[0]);
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const exportEventAnalytics = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const eventId = req.params.id as string;
    await responseBatcher.flushAll();

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        questions: {
          orderBy: { order: 'asc' },
          select: { id: true, text: true, options: true },
        },
        participants: {
          orderBy: { joinedAt: 'asc' },
          include: {
            responses: true,
          },
        },
      },
    });

    if (!event || !(await canManage(req.user?.userId, event))) {
      res.status(403).json({ message: 'Forbidden or not found' });
      return;
    }

    if (event.participants.length === 0) {
      res.status(400).json({ message: 'No participants data to export' });
      return;
    }

    const optionCount = Math.max(...event.questions.map((q) => q.options.length), 0);

    const csvData = event.participants.map((p) => {
      const counts = Array.from(
        { length: optionCount },
        (_, option) => p.responses.filter((r) => r.selectedOption === option).length
      );
      const row: Record<string, string | number> = {
        ParticipantName: p.name,
        JoinedAt: p.joinedAt.toISOString(),
        Mostly: leadersOf(counts).map((option) => LETTERS[option]).join(' and ') || 'No answers',
      };
      toPercentages(counts).forEach((percentage, option) => {
        row[`${LETTERS[option]} %`] = percentage;
      });

      event.questions.forEach((q, index) => {
        const response = p.responses.find((r) => r.questionId === q.id);
        // options[] can come up empty if the question was edited after answers
        // landed, so fall back rather than writing "undefined" into the CSV.
        const chosen = response ? q.options[response.selectedOption] : undefined;
        row[`Q${index + 1} (${q.text})`] = chosen ?? 'No Answer';
      });

      return row;
    });

    res.header('Content-Type', 'text/csv; charset=utf-8');
    res.attachment(`${event.title.replace(/\s+/g, '_')}_Analytics.csv`);
    // The byte order mark makes Excel read Hindi names and questions correctly.
    res.send(`\uFEFF${toCsv(csvData)}`);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const getEventSummaryAnalytics = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const eventId = req.params.id as string;
    await responseBatcher.flushAll();

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        hostId: true,
        questions: { orderBy: { order: 'asc' }, select: { id: true, text: true, options: true } },
      },
    });

    if (!event || !(await canManage(req.user?.userId, event))) {
      res.status(403).json({ message: 'Forbidden or not found' });
      return;
    }

    const tallies = await tallyQuestions(event.questions);

    // Share of all answers given, not the average of each question's percentages:
    // the latter gives a 5-answer question the same weight as a 500-answer one.
    const collective = tally(
      tallies.flatMap((t) => t.counts.map((count, option) => ({ option, count }))),
      Math.max(...event.questions.map((q) => q.options.length), 0)
    );

    res.status(200).json({
      eventId: event.id,
      title: event.title,
      totalParticipants: await prisma.participant.count({
        where: { eventId, responses: { some: {} } },
      }),
      questions: event.questions.map((question, index) => ({ ...question, ...tallies[index] })),
      collective,
    });
  } catch (error) {
    console.error('Summary analytics error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
