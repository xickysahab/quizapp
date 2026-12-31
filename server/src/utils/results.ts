import prisma from '../config/prisma';

export type Tally = { total: number; counts: number[]; percentages: number[]; leaders: number[] };

/**
 * Whole-number percentages that always add up to 100 (or all 0 when nobody
 * answered). Plain rounding leaves the total at 99 or 101, which looks broken on
 * a big screen.
 */
export function toPercentages(counts: number[]): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total <= 0) return counts.map(() => 0);

  const exact = counts.map((count) => (count / total) * 100);
  const result = exact.map(Math.floor);
  let remaining = 100 - result.reduce((sum, value) => sum + value, 0);

  const byLargestRemainder = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction);

  for (const { index } of byLargestRemainder) {
    if (remaining <= 0) break;
    result[index] = (result[index] ?? 0) + 1;
    remaining -= 1;
  }

  return result;
}

/** Every option tied for the highest count: "mostly B", or "mostly B and C". */
export function leadersOf(counts: number[]): number[] {
  const top = Math.max(0, ...counts);
  return top === 0 ? [] : counts.flatMap((count, index) => (count === top ? [index] : []));
}

export function tally(rows: { option: number; count: number }[], optionCount: number): Tally {
  const counts: number[] = Array(optionCount).fill(0);
  for (const { option, count } of rows) {
    // An option can be out of range when a question was edited after it was answered.
    if (option >= 0 && option < optionCount) counts[option] = (counts[option] ?? 0) + count;
  }
  return {
    total: counts.reduce((sum, count) => sum + count, 0),
    counts,
    percentages: toPercentages(counts),
    leaders: leadersOf(counts),
  };
}

/** The hall's answers, counted by the database so no response rows travel. */
export async function tallyQuestions(questions: { id: string; options: string[] }[]): Promise<Tally[]> {
  const rows = await prisma.response.groupBy({
    by: ['questionId', 'selectedOption'],
    where: { questionId: { in: questions.map((q) => q.id) } },
    _count: { _all: true },
  });

  return questions.map((question) =>
    tally(
      rows
        .filter((row) => row.questionId === question.id)
        .map((row) => ({ option: row.selectedOption, count: row._count._all })),
      question.options.length
    )
  );
}

/** One person's own answers across the whole event. */
export async function tallyPerson(participantId: string, optionCount: number): Promise<Tally> {
  const rows = await prisma.response.groupBy({
    by: ['selectedOption'],
    where: { participantId },
    _count: { _all: true },
  });
  return tally(
    rows.map((row) => ({ option: row.selectedOption, count: row._count._all })),
    optionCount
  );
}
