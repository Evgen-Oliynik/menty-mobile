import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import type { OnboardingAnswers } from '../api/generated/model';
import { ApiError, http } from '../api/http';
import QuizStep from '../app/quiz/[key]';
import { i18n } from '../i18n';

jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));

const request = jest.mocked(http);

let answers: OnboardingAnswers;
let calls: string[];
let completeError: Error | undefined;

const serve = () =>
  request.mockImplementation(async (url, options) => {
    if (options?.method === 'PUT') {
      const key = url.replace('/onboarding/answers/', '');
      calls.push(`PUT ${key} ${options.body as string}`);
      return undefined;
    }
    if (options?.method === 'POST') {
      calls.push(`POST ${url}`);
      if (completeError) throw completeError;
      return {};
    }
    return { answers, completed: false, nextKey: 'q4_goal' };
  });

let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

async function open(key: string) {
  await renderRouter(
    {
      intro: () => <Text>intro</Text>,
      plan: () => <Text>plan</Text>,
      'quiz/[key]': QuizStep,
    },
    { initialUrl: '/intro', wrapper: Providers },
  );
  await act(() => router.push(`/quiz/${key}` as '/intro'));
  await settle();
}

const radio = (name: string) => screen.getByRole('radio', { name });
const isOn = (name: string) => radio(name).props.accessibilityState.checked;
const pick = (name: string) => fireEvent.press(radio(name));
const button = (name: string) => screen.getByRole('button', { name });
async function press(name: string) {
  await fireEvent.press(button(name));
  await settle();
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  answers = {};
  calls = [];
  completeError = undefined;
  request.mockReset();
  serve();
});

afterEach(() => client.clear());

describe('quiz Q4', () => {
  it('is single-select, needs a pick, and saves it', async () => {
    await open('q4_goal');

    expect(screen.getByText('What do you want most right now?')).toBeTruthy();
    expect(screen.getByText('Pick one.')).toBeTruthy();
    expect(button('Next')).toBeDisabled();

    await pick('Sleep better');
    await pick('More focus');
    expect(isOn('Sleep better')).toBe(false);
    expect(isOn('More focus')).toBe(true);

    await press('Next');
    expect(calls).toEqual(['PUT q4_goal {"answer":{"goal":"focus"}}']);
    expect(screen).toHavePathname('/quiz/q5_hardest');
  });

  it('is prefilled from the saved answer', async () => {
    answers = { q4_goal: { goal: 'anxiety' } };
    await open('q4_goal');
    expect(isOn('Less anxiety')).toBe(true);
    expect(button('Next')).toBeEnabled();
  });
});

describe('quiz Q5', () => {
  it('is single-select and saves the time', async () => {
    await open('q5_hardest');

    for (const name of ['Morning', 'Daytime', 'Evening', 'Late night']) {
      expect(radio(name)).toBeTruthy();
    }
    expect(button('Next')).toBeDisabled();

    await pick('Evening');
    await pick('Late night');
    expect(isOn('Evening')).toBe(false);
    expect(isOn('Late night')).toBe(true);

    await press('Next');
    expect(calls).toEqual(['PUT q5_hardest {"answer":{"time":"late_night"}}']);
    expect(screen).toHavePathname('/quiz/q6');
  });
});

describe('quiz Q6', () => {
  const minutes = (n: number) =>
    screen.getByRole('radio', { name: `${n} min` });

  it('defaults to 15 min and needs a format', async () => {
    await open('q6');

    expect(screen.getByText('How much time do you have?')).toBeTruthy();
    expect(minutes(15).props.accessibilityState.checked).toBe(true);
    expect(button('See my plan')).toBeDisabled();

    await pick('Read');
    expect(button('See my plan')).toBeEnabled();
  });

  it('saves both parts, completes, then opens Your plan', async () => {
    await open('q6');
    await fireEvent.press(minutes(30));
    await pick('Listen');
    await pick('Not sure');
    expect(isOn('Listen')).toBe(false);
    await press('See my plan');

    expect(calls).toEqual([
      'PUT q6_minutes {"answer":{"minutes":30}}',
      'PUT q6_format {"answer":{"format":"not_sure"}}',
      'POST /onboarding/complete',
    ]);
    expect(screen).toHavePathname('/plan');
  });

  it('goes to the first missing step on onboarding_incomplete', async () => {
    completeError = new ApiError(422, 'onboarding_incomplete', 'missing', {
      missing: ['q5_hardest', 'q4_goal'],
    });
    await open('q6');
    await pick('Watch');
    await press('See my plan');

    expect(screen).toHavePathname('/quiz/q4_goal');
  });

  it('stays and shows an error when completion fails otherwise', async () => {
    completeError = new ApiError(500, 'internal_error', 'boom');
    await open('q6');
    await pick('Do');
    await press('See my plan');

    expect(screen.getByText("Couldn't save. Try again.")).toBeTruthy();
    expect(screen).toHavePathname('/quiz/q6');
  });
});
