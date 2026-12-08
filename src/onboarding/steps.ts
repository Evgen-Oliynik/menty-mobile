/** The quiz screens in order. A screen's route is `/quiz/<key>`. */
export const QUIZ_KEYS = [
  'q1_drains',
  'q2_phone_hours',
  'q3_topics',
  'q4_goal',
  'q5_hardest',
  'q6',
] as const;

export type QuizKey = (typeof QUIZ_KEYS)[number];
