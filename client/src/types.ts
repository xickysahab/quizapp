export interface Question {
  id: string;
  text: string;
  description: string | null;
  options: string[];
  timeLimit: number | null;
  order: number;
  /** Size of the photo in bytes, or null without one. Doubles as the photo's version. */
  photo: number | null;
}

/** What a phone gets when the host opens a question. */
export interface LiveQuestion extends Question {
  total: number;
}

export interface QuizEvent {
  id: string;
  title: string;
  roomCode: string;
  isLive: boolean;
  createdAt: string;
  concludeConfig: unknown;
  questions: Question[];
  _count: { participants: number };
}

export interface EventCard extends Omit<QuizEvent, 'questions'> {
  _count: { questions: number; participants: number };
}

export interface Tally {
  total: number;
  counts: number[];
  percentages: number[];
  /** Every option tied for the highest count. */
  leaders: number[];
}

export interface Summary {
  title: string;
  totalParticipants: number;
  collective: Tally;
}

export interface PersonalResult extends Tally {
  questions: number;
  concludeConfig: unknown;
}

export type ChartType = 'CUSTOM_GRID' | 'BAR_CHART' | 'PIE_CHART';

export interface ResultState {
  letter: string;
  text: string;
  alert: string;
  themeColor: string;
}

export interface ResultConfig {
  chartType: ChartType;
  options: ResultState[];
}
