import prisma from '../config/prisma';

type Photo = { type: string; body: Buffer };

/**
 * Photo sizes for an event, without loading the photos. A question's size is also
 * the version in its photo URL, so an edited photo is never served from a cache.
 */
export async function photoSizes(eventId: string): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<{ id: string; bytes: number }[]>`
    SELECT id, octet_length(image) AS bytes FROM "Question" WHERE "eventId" = ${eventId} AND image IS NOT NULL`;
  return new Map(rows.map((row) => [row.id, row.bytes]));
}

/** Photos are stored as the text of a data URL. */
export function decodeDataUrl(stored: Uint8Array): Photo | null {
  const text = Buffer.from(stored).toString('utf-8');
  const match = /^data:(image\/[\w.+-]+);base64,/.exec(text);
  return match?.[1] ? { type: match[1], body: Buffer.from(text.slice(match[0].length), 'base64') } : null;
}

// A thousand phones ask for the same photo in the same second. The first one starts
// the read and the rest wait for it, so the database is asked once. shortcut: holds
// 20 photos then starts over, which is plenty for one event; use a CDN when many
// events run at the same time.
const cache = new Map<string, Promise<Photo | null>>();

export function loadPhoto(questionId: string, version: string): Promise<Photo | null> {
  const key = `${questionId}:${version}`;
  const known = cache.get(key);
  if (known) return known;

  if (cache.size >= 20) cache.clear();
  const photo = prisma.question
    .findUnique({ where: { id: questionId }, select: { image: true } })
    .then((row) => (row?.image ? decodeDataUrl(row.image) : null));
  cache.set(key, photo);
  // Nothing found or a failed read is not worth remembering.
  photo.then((found) => found ?? cache.delete(key), () => cache.delete(key));
  return photo;
}
