import type { TFunction } from 'i18next';

import type { PlanResponse } from '../api/generated/model';
import { i18n } from '../i18n';
import { buildPlanCopy } from './plan-copy';

const t = i18n.t.bind(i18n) as TFunction;

const base: PlanResponse = {
  hardest: 'evening',
  goal: 'sleep',
  feedMinutes: 15,
  deliveryTime: '20:30',
  topTopics: ['Music', 'Sport'],
  drains: ['news', 'games'],
  balanceStart: 75,
  feedWillUpdate: false,
};
const build = (over: Partial<PlanResponse> = {}) =>
  buildPlanCopy({ ...base, ...over }, t);
const plain = (parts: { text: string }[]) => parts.map((p) => p.text).join('');

describe('plan title', () => {
  it.each([
    ['morning', 'Mornings are hardest.'],
    ['daytime', 'Days are hardest.'],
    ['evening', 'Evenings are hardest.'],
    ['late_night', 'Late nights are hardest.'],
    ['not_sure', "Let's find your rhythm."],
  ] as const)('hardest %s', (hardest, line) => {
    expect(build({ hardest }).hardestTitle).toBe(line);
  });

  it.each([
    ['sleep', 'You want better sleep.'],
    ['anxiety', 'You want less anxiety.'],
    ['focus', 'You want more focus.'],
    ['not_sure', "Let's see what helps."],
  ] as const)('goal %s', (goal, line) => {
    expect(build({ goal }).goalTitle).toBe(line);
  });
});

describe('row 1 and 2', () => {
  it('names the feed length', () => {
    const { feed } = build({ feedMinutes: 30 });
    expect(feed.value).toBe('30 min');
    expect(feed.body).toBe('a day. Then the feed ends.');
    expect(plain(feed.reason)).toBe('You picked 30 minutes.');
    expect(feed.reason[1]).toEqual({ text: '30 minutes', strong: true });
  });

  it.each([
    ['morning', 'You said mornings are hardest.'],
    ['daytime', 'You said days are hardest.'],
    ['evening', 'You said evenings are hardest.'],
    ['late_night', 'You said late nights are hardest.'],
    ['not_sure', 'A calm default. Change it anytime.'],
  ] as const)('delivery reason for %s', (hardest, line) => {
    const { time } = build({ hardest });
    expect(time.value).toBe('20:30');
    expect(time.body).toBe('when it arrives, at a slower pace.');
    expect(plain(time.reason)).toBe(line);
  });
});

describe('row 3', () => {
  it('two topics and a drain', () => {
    const { topics, footer } = build();
    expect(topics.title).toBe('Music and Sport first.');
    expect(plain(topics.reason)).toBe(
      'You said news drains you and music helps.',
    );
    expect(footer).toBe('Change anytime in Settings.');
  });

  it('one topic', () => {
    expect(build({ topTopics: ['Music'] }).topics.title).toBe('Music first.');
  });

  it('no topics (Q3 not sure) drops the helps clause', () => {
    const { topics } = build({ topTopics: [] });
    expect(topics.title).toBe('A bit of everything first.');
    expect(plain(topics.reason)).toBe('You said news drains you.');
  });

  it('Q1 not sure drops the drains clause', () => {
    const { topics } = build({ drains: [] });
    expect(plain(topics.reason)).toBe('You said music helps.');
  });

  it('neither: the reason is the closing line, said once', () => {
    const { topics, footer } = build({ drains: [], topTopics: [] });
    expect(plain(topics.reason)).toBe('Change anytime in Settings.');
    expect(footer).toBeUndefined();
  });

  it.each([
    ['social', 'social media drains'],
    ['work_chats', 'work chats drain'],
    ['games', 'games drain'],
  ] as const)('names the first drain %s', (drain, text) => {
    const { topics } = build({ drains: [drain], topTopics: [] });
    expect(plain(topics.reason)).toBe(`You said ${text} you.`);
  });
});
