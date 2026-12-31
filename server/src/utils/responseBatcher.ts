import crypto from 'crypto';
import prisma from '../config/prisma';

interface PendingResponse {
  questionId: string;
  participantId: string;
  selectedOption: number;
}

class ResponseBatcher {
  private queue = new Map<string, PendingResponse & { at: string }>();
  private flushIntervalMs = 2000;
  private timer: NodeJS.Timeout | null = null;
  private flushing: Promise<void> | null = null;

  /** Set by the socket layer when other instances may be holding answers too. */
  public flushPeers: (() => Promise<unknown>) | null = null;

  constructor() {
    this.timer = setInterval(() => {
      void this.flush();
    }, this.flushIntervalMs);
  }

  public addResponse(response: PendingResponse) {
    this.queue.set(`${response.questionId}_${response.participantId}`, { ...response, at: new Date().toISOString() });
  }

  /** An answer that is accepted but not written yet. */
  public pendingOption(questionId: string, participantId: string): number | undefined {
    return this.queue.get(`${questionId}_${participantId}`)?.selectedOption;
  }

  public async flush(): Promise<void> {
    while (this.flushing) await this.flushing;
    if (this.queue.size === 0) return;

    const entries = Array.from(this.queue.values());
    this.queue.clear();
    this.flushing = this.write(entries)
      .catch((error) => {
        console.error('Error flushing response batch:', error);
        // Try again on the next tick, unless a newer answer has come in since.
        for (const entry of entries) {
          const key = `${entry.questionId}_${entry.participantId}`;
          if (!this.queue.has(key)) this.queue.set(key, entry);
        }
      })
      .finally(() => {
        this.flushing = null;
      });
    await this.flushing;
  }

  /** Every accepted answer, on every instance, is in the database after this. */
  public async flushAll(): Promise<void> {
    await Promise.all([this.flush(), this.flushPeers?.()]);
  }

  /**
   * One statement for the whole batch, so a thousand answers cost one round trip.
   * The joins drop answers whose person or question was deleted while they were
   * queued. Without them one such row fails the batch, and every later answer with
   * it, on every retry. A changed mind may have gone to another instance, so the later
   * answer wins, not the later write.
   */
  private async write(entries: (PendingResponse & { at: string })[]): Promise<void> {
    await prisma.$executeRaw`
      INSERT INTO "Response" ("id", "questionId", "participantId", "selectedOption", "respondedAt")
      SELECT a.id, a.question, a.participant, a.option, a.at::timestamp
      FROM unnest(
        ${entries.map(() => crypto.randomUUID())}::text[],
        ${entries.map((e) => e.questionId)}::text[],
        ${entries.map((e) => e.participantId)}::text[],
        ${entries.map((e) => e.selectedOption)}::int[],
        ${entries.map((e) => e.at)}::text[]
      ) AS a(id, question, participant, option, at)
      JOIN "Question" q ON q.id = a.question
      JOIN "Participant" p ON p.id = a.participant
      ON CONFLICT ("questionId", "participantId")
      DO UPDATE SET "selectedOption" = EXCLUDED."selectedOption", "respondedAt" = EXCLUDED."respondedAt"
      WHERE "Response"."respondedAt" <= EXCLUDED."respondedAt"`;
  }

  /**
   * Stop the periodic timer and drain whatever is queued. Called on shutdown so
   * answers submitted in the last flush window are not lost with the process.
   */
  public async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    await this.flush();

    if (this.queue.size > 0) {
      console.error(
        `Shutdown flush failed: ${this.queue.size} response(s) could not be written to the database.`
      );
    }
  }
}

export const responseBatcher = new ResponseBatcher();
