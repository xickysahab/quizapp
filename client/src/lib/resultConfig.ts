import type { ResultConfig, ResultState } from '../types';

export const LETTERS = ['A', 'B', 'C', 'D'];

/** The four states of the Sahajometer. A letter means the same state in every question. */
export const SAHAJOMETER_PRESET: ResultConfig = {
  chartType: 'CUSTOM_GRID',
  options: [
    {
      letter: 'A',
      text: 'You need the learnings of Sahajta urgently.',
      alert: 'RED ALERT',
      themeColor: '#CF3636',
    },
    {
      letter: 'B',
      text: 'You are able to be fully Sahaj.',
      alert: 'GREEN ALERT',
      themeColor: '#0E8A80',
    },
    {
      letter: 'C',
      text: 'There is some confusion, but you are moving closer to Sahajta.',
      alert: 'YELLOW ALERT',
      themeColor: '#F2BC3B',
    },
    {
      letter: 'D',
      text: 'There are many inner complications. Sahajta is here to help you.',
      alert: 'ORANGE ALERT',
      themeColor: '#F0862B',
    },
  ],
};

/** Saved settings come from an older version as a bare list, or not at all. */
export function resolveConfig(saved: unknown): ResultConfig {
  if (Array.isArray(saved) && saved.length) return { chartType: 'CUSTOM_GRID', options: saved as ResultState[] };
  const config = saved as Partial<ResultConfig> | null;
  return config?.options?.length
    ? { chartType: config.chartType ?? 'CUSTOM_GRID', options: config.options }
    : SAHAJOMETER_PRESET;
}

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Ink or white, whichever reads better on this colour. */
export function onColor(hex: string): string {
  const [r, g, b] = channels(hex);
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? '#14272B' : '#FFFFFF';
}

/**
 * Left to right on the meter: red, orange, yellow, green. Sorted by hue, so it stays
 * a proper dial when a host gives the states other colours.
 */
export function meterOrder(options: ResultState[]): number[] {
  const hue = ({ themeColor }: ResultState) => {
    const [r, g, b] = channels(themeColor);
    // Turned by 40 degrees so that every red, on either side of 0, comes first.
    return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * (180 / Math.PI) + 400) % 360;
  };
  return options.map((_, index) => index).sort((a, b) => hue(options[a]) - hue(options[b]));
}
