import type { TFunction } from 'i18next';

import type { PlanResponse } from '../api/generated/model';

/** A piece of a line; `strong` is the part drawn in the brand colour. */
export type Segment = { text: string; strong: boolean };

export type PlanCopy = {
  hardestTitle: string;
  goalTitle: string;
  feed: { value: string; body: string; reason: Segment[] };
  time: { value: string; body: string; reason: Segment[] };
  topics: { title: string; reason: Segment[] };
  /** Closing line; empty when the third reason already says it. */
  footer: string | undefined;
};

/** Splits `a <b>b</b> c` into plain and strong pieces. */
export function segments(line: string): Segment[] {
  return line
    .split(/(<b>.*?<\/b>)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('<b>')
        ? { text: part.slice(3, -4), strong: true }
        : { text: part, strong: false },
    );
}

const lower = (name: string) => name.toLocaleLowerCase();

/** Every line of "Your plan" (FR-17 … FR-19), from `GET /onboarding/plan`. */
export function buildPlanCopy(plan: PlanResponse, t: TFunction): PlanCopy {
  const [first, second] = plan.topTopics;
  const drain = plan.drains[0];
  const drainText = drain ? t(`plan.drain.${drain}`) : undefined;
  const topic = first === undefined ? undefined : lower(first);

  let topicsTitle = t('plan.topicsNone');
  if (first !== undefined) {
    topicsTitle =
      second === undefined
        ? t('plan.topicsOne', { a: first })
        : t('plan.topicsBoth', { a: first, b: second });
  }

  let reason: string | undefined;
  if (drainText && topic) {
    reason = t('plan.reasonBoth', { drain: drainText, topic });
  } else if (drainText) {
    reason = t('plan.reasonDrain', { drain: drainText });
  } else if (topic) {
    reason = t('plan.reasonHelp', { topic });
  }

  return {
    hardestTitle: t(`plan.hardestTitle.${plan.hardest}`),
    goalTitle: t(`plan.goalTitle.${plan.goal}`),
    feed: {
      value: t('plan.feedValue', { minutes: plan.feedMinutes }),
      body: t('plan.feedBody'),
      reason: segments(t('plan.feedReason', { minutes: plan.feedMinutes })),
    },
    time: {
      value: plan.deliveryTime,
      body: t('plan.timeBody'),
      reason: segments(t(`plan.timeReason.${plan.hardest}`)),
    },
    topics: {
      title: topicsTitle,
      reason: segments(reason ?? t('plan.footer')),
    },
    footer: reason === undefined ? undefined : t('plan.footer'),
  };
}
