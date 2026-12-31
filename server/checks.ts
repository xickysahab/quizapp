/**
 * Runnable checks for the pure logic that guards the live quiz.
 * No framework: `npm test` runs this file and it throws on the first failure.
 * Anything needing a database or Redis is deliberately out of scope here.
 */
import assert from 'assert';
import { canManageEvent } from './src/utils/eventAccess';
import { toCsv } from './src/utils/csv';
import { leadersOf, tally, toPercentages } from './src/utils/results';
import { decodeDataUrl } from './src/utils/questionPhoto';
import { whyRefused } from './src/utils/liveEvent';

// --- authorization truth table -------------------------------------------
// Every protected handler routes its decision through this one function.
{
  const owner = { id: 'u1', role: 'HOST' };
  const other = { id: 'u2', role: 'HOST' };
  const admin = { id: 'u3', role: 'ADMIN' };
  const event = { hostId: 'u1' };

  assert.strictEqual(canManageEvent(owner, event), true, 'host manages own event');
  assert.strictEqual(canManageEvent(other, event), false, 'host cannot manage another host\'s event');
  assert.strictEqual(canManageEvent(admin, event), true, 'admin manages any event');
  assert.strictEqual(canManageEvent({ id: 'u2', role: 'admin' }, event), false, 'role check is case sensitive');
}

// --- CSV export escaping --------------------------------------------------
// Question text is user-authored, so commas, quotes and newlines all reach here.
{
  const csv = toCsv([
    { Name: 'Aagam', 'Q1 (Is 1,2 ok?)': 'Yes', Score: 3 },
    { Name: 'He said "hi"', 'Q1 (Is 1,2 ok?)': 'line\nbreak', Score: 0 },
  ]);
  const lines = csv.split('\r\n');

  assert.strictEqual(lines[0], '"Name","Q1 (Is 1,2 ok?)","Score"', 'header quoted');
  assert.strictEqual(lines[1], '"Aagam","Yes","3"', 'plain row');
  assert.ok(csv.includes('"He said ""hi"""'), 'inner quotes doubled');
  assert.ok(csv.includes('"line\nbreak"'), 'newline stays inside its quoted field');
  assert.strictEqual(toCsv([]), '', 'empty input');
  assert.ok(toCsv([{ Name: '=HYPERLINK("x")' }]).includes(`"'=HYPERLINK(""x"")"`), 'a name cannot run as a formula');
  assert.ok(toCsv([{ Name: 'A-1 = ok' }]).includes('"A-1 = ok"'), 'ordinary names are left alone');
}

// --- percentages ------------------------------------------------------------
// Every split of up to 12 answers over 4 options, plus a full hall.
{
  const check = (counts: number[]) => {
    const total = counts.reduce((a, b) => a + b, 0);
    const result = toPercentages(counts);
    assert.strictEqual(result.reduce((a, b) => a + b, 0), total ? 100 : 0, `adds up for ${counts}`);
    result.forEach((value, i) => {
      const exact = total ? ((counts[i] ?? 0) / total) * 100 : 0;
      assert.ok(Number.isInteger(value) && Math.abs(value - exact) < 1, `within one point for ${counts}`);
    });
  };
  for (let a = 0; a <= 12; a++)
    for (let b = 0; a + b <= 12; b++)
      for (let c = 0; a + b + c <= 12; c++) for (let d = 0; a + b + c + d <= 12; d++) check([a, b, c, d]);
  check([333, 333, 334, 0]);
  check([1, 0, 0, 999]);
  assert.deepStrictEqual(toPercentages([1, 1, 1]), [34, 33, 33]);
}

// --- "mostly" and tallies ---------------------------------------------------
{
  assert.deepStrictEqual(leadersOf([1, 3, 2, 0]), [1], 'one clear answer');
  assert.deepStrictEqual(leadersOf([2, 2, 1, 1]), [0, 1], 'a tie names both');
  assert.deepStrictEqual(leadersOf([0, 0, 0, 0]), [], 'nobody answered');
  assert.deepStrictEqual(leadersOf([]), [], 'no options');
  assert.deepStrictEqual(
    tally([{ option: 1, count: 3 }, { option: 1, count: 1 }, { option: 9, count: 5 }, { option: -1, count: 5 }], 3),
    { total: 4, counts: [0, 4, 0], percentages: [0, 100, 0], leaders: [1] },
    'adds up repeats and ignores options that no longer exist'
  );
}

// --- photos -----------------------------------------------------------------
{
  const stored = new Uint8Array(Buffer.from(`data:image/jpeg;base64,${Buffer.from('abc').toString('base64')}`));
  assert.deepStrictEqual(decodeDataUrl(stored), { type: 'image/jpeg', body: Buffer.from('abc') });
  assert.strictEqual(decodeDataUrl(new Uint8Array(Buffer.from('data:text/html;base64,AAAA'))), null, 'images only');
}

// --- when an answer is accepted ----------------------------------------------
{
  const now = Date.now();
  const ago = (seconds: number) => new Date(now - seconds * 1000);
  /** Started so many seconds ago, or locked so many seconds ago. */
  const accepted = (event: { started?: number; locked?: number }, timeLimit: number | null, question = 'q1', isLive = true) =>
    whyRefused(
      {
        isLive,
        currentQuestionId: 'q1',
        currentQuestionStartedAt: event.started === undefined ? null : ago(event.started),
        updatedAt: ago(event.locked ?? event.started ?? 0),
      },
      { id: question, timeLimit },
      now
    ) === null;

  assert.strictEqual(accepted({ started: 5 }, 30), true, 'open question');
  assert.strictEqual(accepted({ started: 32 }, 30), true, 'two seconds of grace for a slow line');
  assert.strictEqual(accepted({ started: 33 }, 30), false, 'too late');
  assert.strictEqual(accepted({ started: 900 }, null), true, 'no limit');
  assert.strictEqual(accepted({ locked: 1 }, null), true, 'tapped before the lock, arrived after it');
  assert.strictEqual(accepted({ locked: 3 }, null), false, 'locked by the host');
  assert.strictEqual(accepted({ started: 5 }, 30, 'q2'), false, 'another question');
  assert.strictEqual(accepted({ started: 5 }, 30, 'q1', false), false, 'nothing is live');
}

console.log('checks passed');
