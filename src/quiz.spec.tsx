import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import type { OnboardingAnswers } from './api/generated/model';
import { http } from './api/http';
import QuizStep from './app/quiz/[key]';
import { i18n } from './i18n';

jest.mock('./api/http', () => ({ http: jest.fn() }));

const request = jest.mocked(http);

/** The server: `GET /onboarding` returns what the PUTs have saved. */
let answers: OnboardingAnswers;
let put: jest.Mock<Promise<void>, [string, unknown]>;

const serve = () =>
  request.mockImplementation(async (url, options) => {
    if (url === '/topics') return [];
    if (options?.method !== 'PUT') {
      return { answers, completed: false, nextKey: 'q1_drains' };
    }
    const key = url.replace('/onboarding/answers/', '');
    const { answer } = JSON.parse(options.body as string);
    await put(key, answer);
    answers = { ...answers, [key]: answer };
  });

let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);

// The request and the navigation that follows it.
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

async function open(key: string) {
  await renderRouter(
    { intro: () => <Text>{key}</Text>, 'quiz/[key]': QuizStep },
    { initialUrl: '/intro', wrapper: Providers },
  );
  await act(() => router.push(`/quiz/${key}` as '/intro'));
  await settle();
}

const button = (name: string) => screen.getByRole('button', { name });
const press = async (name: string) => {
  await fireEvent.press(button(name));
  await settle();
};
const row = (name: string) => screen.getByRole('checkbox', { name });
const pick = (name: string) => fireEvent.press(row(name));
const checked = () =>
  ['News', 'Social media', 'Work chats', 'Games', 'Not sure'].filter(
    (name) => row(name).props.accessibilityState.checked,
  );

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  answers = {};
  put = jest.fn().mockResolvedValue(undefined);
  request.mockReset();
  serve();
});

afterEach(() => client.clear());

describe('quiz Q1', () => {
  it('keeps Next disabled until something is picked', async () => {
    await open('q1_drains');

    expect(screen.getByText('What drains you most?')).toBeTruthy();
    expect(screen.getByText('1/6')).toBeTruthy();
    expect(button('Next')).toBeDisabled();

    await pick('Games');
    expect(button('Next')).toBeEnabled();
    await pick('Games');
    expect(button('Next')).toBeDisabled();
  });

  it('makes Not sure exclusive', async () => {
    await open('q1_drains');

    await pick('News');
    await pick('Games');
    await pick('Not sure');
    expect(checked()).toEqual(['Not sure']);

    await pick('Work chats');
    expect(checked()).toEqual(['Work chats']);
  });

  it.each([
    [['Games', 'News'], { categories: ['games', 'news'] }],
    [['Not sure'], { notSure: true }],
  ])('saves %j and goes to Q2', async (names, answer) => {
    await open('q1_drains');
    for (const name of names) await pick(name);

    await press('Next');

    expect(put).toHaveBeenCalledWith('q1_drains', answer);
    expect(screen).toHavePathname('/quiz/q2_phone_hours');
    expect(screen.getByText('2/6')).toBeTruthy();
  });

  it('is busy while saving and advances only after it', async () => {
    let saved = () => {};
    put.mockReturnValue(new Promise<void>((resolve) => (saved = resolve)));
    await open('q1_drains');
    await pick('News');

    await press('Next');
    expect(button('Next')).toBeBusy();
    expect(button('Next')).toBeDisabled();
    expect(screen).toHavePathname('/quiz/q1_drains');

    saved();
    await settle();
    expect(screen).toHavePathname('/quiz/q2_phone_hours');
  });

  it('stays and says so when the save fails, then retries', async () => {
    put.mockRejectedValueOnce(new Error('offline'));
    await open('q1_drains');
    await pick('News');

    await press('Next');
    expect(screen).toHavePathname('/quiz/q1_drains');
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(checked()).toEqual(['News']);

    await press('Next');
    expect(screen).toHavePathname('/quiz/q2_phone_hours');
  });

  it('offers a retry when the answers cannot be loaded', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    await open('q1_drains');
    expect(screen.getByRole('alert')).toBeTruthy();

    await press('Try again');
    expect(row('News')).toBeTruthy();
  });
});

describe('quiz Q2', () => {
  const value = () => screen.getByTestId('q2-value');
  const slider = () => screen.getByTestId('hours-slider');
  const copy = (line: string, balance: number) => {
    expect(screen.getByText(line)).toBeTruthy();
    expect(
      screen.getByText(
        `Your balance will start at ${balance} until you log a day.`,
      ),
    ).toBeTruthy();
  };

  it('steps with − and +, with the copy following', async () => {
    await open('q2_phone_hours');
    expect(value()).toHaveTextContent('3h');
    copy('About average.', 65);

    await press('One hour more');
    expect(value()).toHaveTextContent('4h');
    copy('A bit above average.', 60);

    for (let i = 0; i < 3; i++) await press('One hour less');
    expect(value()).toHaveTextContent('1h');
    copy('Lighter than most.', 70);

    await press('One hour less');
    expect(button('One hour less')).toBeDisabled();
  });

  it('follows a drag from 0 to 12h+', async () => {
    await open('q2_phone_hours');
    await fireEvent(slider(), 'layout', {
      nativeEvent: { layout: { width: 370 } },
    });
    // The track starts 16 pt from the screen's edge.
    const at = (x: number) => ({
      nativeEvent: { pageX: x + 16, locationX: x },
    });

    await fireEvent(slider(), 'responderGrant', at(370));
    expect(value()).toHaveTextContent('12h+');
    expect(button('One hour more')).toBeDisabled();
    copy("More than most. That's okay.", 55);

    await fireEvent(slider(), 'responderMove', {
      nativeEvent: { pageX: 0, locationX: 0 },
    });
    expect(value()).toHaveTextContent('0h');

    await fireEvent(slider(), 'responderMove', at(228));
    expect(value()).toHaveTextContent('6h');
    expect(slider()).toHaveAccessibilityValue({ now: 6, text: '6h' });
  });

  it('saves the hours and goes to Q3', async () => {
    await open('q2_phone_hours');
    await press('One hour more');

    await press('Next');

    expect(put).toHaveBeenCalledWith('q2_phone_hours', { hours: 4 });
    expect(screen).toHavePathname('/quiz/q3_topics');
    expect(screen.getByText('3/6')).toBeTruthy();
  });

  it('saves a skip and advances', async () => {
    await open('q2_phone_hours');

    await press('Not sure? Skip this one');

    expect(put).toHaveBeenCalledWith('q2_phone_hours', { skipped: true });
    expect(screen).toHavePathname('/quiz/q3_topics');
  });
});

describe('quiz Back', () => {
  it('returns to the step before, with its answer', async () => {
    await open('q1_drains');
    await pick('Games');
    await press('Next');

    await press('Back');

    expect(screen).toHavePathname('/quiz/q1_drains');
    expect(checked()).toEqual(['Games']);
  });

  it('prefills a step that was not visited, as after a resume', async () => {
    answers = {
      q1_drains: { categories: ['social'] },
      q2_phone_hours: { hours: 7 },
    };
    await open('q3_topics');

    await press('Back');
    expect(screen).toHavePathname('/quiz/q2_phone_hours');
    expect(screen.getByTestId('q2-value')).toHaveTextContent('7h');

    await press('Back');
    expect(screen).toHavePathname('/quiz/q1_drains');
    expect(checked()).toEqual(['Social media']);
  });

  it('shows what was just saved on a step opened afresh', async () => {
    await open('q2_phone_hours');
    await press('One hour more');
    await press('Next');
    await press('Back');
    await press('Back');

    expect(screen).toHavePathname('/quiz/q1_drains');
    await pick('News');
    await press('Next');

    expect(screen.getByTestId('q2-value')).toHaveTextContent('4h');
  });

  it('keeps the answer saved after Back mid-save', async () => {
    let saved = () => {};
    put.mockReturnValue(new Promise<void>((resolve) => (saved = resolve)));
    await open('q2_phone_hours');
    await press('One hour more');
    await press('Next');
    await press('Back');
    expect(screen).toHavePathname('/quiz/q1_drains');

    saved();
    await settle();
    await act(() => router.push('/quiz/q2_phone_hours' as '/intro'));
    await settle();

    expect(screen.getByTestId('q2-value')).toHaveTextContent('4h');
  });
});
