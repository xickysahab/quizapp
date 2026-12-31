/** One stage unit is 1/100 of the picture's width. See .stage in index.css. */
export const u = (n: number) => `calc(var(--u) * ${n.toFixed(3)})`;

const HINDI = /[\u0900-\u097f]/;

/** Hindi stacks marks above and below the line and needs more air than Latin text. */
export const lineHeight = (text: string, latin: number) => (HINDI.test(text) ? Math.max(1.42, latin) : latin);

/** The largest font size, in stage units, at which this text fills a box without spilling. */
export function fitText(text: string, width: number, height: number, max: number): number {
  const size = Math.sqrt((width * height) / (Math.max(text.length, 1) * 0.5 * lineHeight(text, 1.18))) * 0.87;
  const longestWord = Math.max(...text.split(/\s+/).map((word) => word.length), 1);
  return Math.min(max, size, width / (longestWord * 0.62));
}
