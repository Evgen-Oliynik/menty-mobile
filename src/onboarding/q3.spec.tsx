import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import type { OnboardingAnswers, TopicResponse } from '../api/generated/model';
import { http } from '../api/http';
import QuizStep from '../app/quiz/[key]';
import { i18n } from '../i18n';
import { CHILD_SIZE, layoutBubbles, PARENT_SIZE } from './q3-layout';

jest.mock('../api/http', () => ({ http: jest.fn() }));
jest.mock('react-native-svg', () => {
  const actual = jest.requireActual('react-native-svg');
  const { Text: MockText } = jest.requireActual('react-native');
  return {
    __esModule: true,
    ...actual,
    SvgUri: (props: { uri: string; color: string; onError: () => void }) => (
      <MockText
        testID={`icon:${props.uri}`}
        accessibilityHint={props.color}
        onPress={props.onError}
      >
        icon
      </MockText>
    ),
  };
});

const request = jest.mocked(http);

const sub = (id: string) => ({ id, name: id.toUpperCase(), slug: id });
const topic = (
  id: string,
  subtopics: string[],
  iconUrl: string | null,
): TopicResponse => ({
  id,
  name: id.toUpperCase(),
  slug: id,
  iconUrl,
  subtopics: subtopics.map(sub),
});
const catalog: TopicResponse[] = [
  topic('music', ['lofi', 'jazz', 'ambient', 'classical'], 'https://x/m.svg'),
  topic('podcasts', [], null),
  topic('reading', [], null),
  topic('sport', ['running', 'gym', 'yoga'], null),
  topic('nature', [], null),
  topic('puzzles', [], null),
];

let answers: OnboardingAnswers;
let put: jest.Mock<Promise<void>, [string, unknown]>;

const serve = () =>
  request.mockImplementation(async (url, options) => {
    if (url === '/topics') return catalog;
    if (options?.method !== 'PUT') {
      return { answers, completed: false, nextKey: 'q1_drains' };
    }
    const key = url.replace('/onboarding/answers/', '');
    await put(key, JSON.parse(options.body as string).answer);
  });

let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

async function open() {
  await renderRouter(
    { intro: () => <Text>intro</Text>, 'quiz/[key]': QuizStep },
    { initialUrl: '/intro', wrapper: Providers },
  );
  await act(() => router.push('/quiz/q3_topics' as '/intro'));
  // Saved answers first, then the catalog.
  await settle();
  await settle();
}

const bubble = (name: string) => screen.getByRole('checkbox', { name });
const maybe = (name: string) => screen.queryByRole('checkbox', { name });
const pick = async (name: string) => {
  await fireEvent.press(bubble(name));
};
const next = () => screen.getByRole('button', { name: 'Next' });
const isOn = (name: string) => bubble(name).props.accessibilityState.checked;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  answers = {};
  put = jest.fn().mockResolvedValue(undefined);
  request.mockReset();
  serve();
});

afterEach(() => client.clear());

describe('quiz Q3', () => {
  it('shows the catalog as bubbles, parents only, with Next disabled', async () => {
    await open();

    expect(screen.getByText('What brings you back?')).toBeTruthy();
    for (const name of ['MUSIC', 'PODCASTS', 'SPORT', 'Not sure']) {
      expect(bubble(name)).toBeTruthy();
    }
    expect(maybe('LOFI')).toBeNull();
    expect(next()).toBeDisabled();
  });

  it('reveals subtopics of a selected parent and hides them again', async () => {
    await open();

    await pick('MUSIC');
    expect(isOn('MUSIC')).toBe(true);
    expect(bubble('LOFI')).toBeTruthy();
    expect(bubble('CLASSICAL')).toBeTruthy();
    expect(maybe('RUNNING')).toBeNull();
    expect(next()).toBeEnabled();

    await pick('MUSIC');
    expect(maybe('LOFI')).toBeNull();
    expect(next()).toBeDisabled();
  });

  it('deselects the subtopics with their parent', async () => {
    await open();
    await pick('MUSIC');
    await pick('JAZZ');
    await pick('MUSIC');
    await pick('MUSIC');

    expect(isOn('MUSIC')).toBe(true);
    expect(isOn('JAZZ')).toBe(false);

    await pick('JAZZ');
    await pick('MUSIC');
    expect(maybe('JAZZ')).toBeNull();
    expect(next()).toBeDisabled();
  });

  it('makes Not sure exclusive, both ways', async () => {
    await open();
    await pick('MUSIC');
    await pick('PODCASTS');
    await pick('Not sure');

    expect(isOn('Not sure')).toBe(true);
    expect(isOn('MUSIC')).toBe(false);
    expect(isOn('PODCASTS')).toBe(false);
    expect(maybe('LOFI')).toBeNull();

    await pick('SPORT');
    expect(isOn('Not sure')).toBe(false);
    expect(isOn('SPORT')).toBe(true);
  });

  it('saves the picks in pick order', async () => {
    await open();
    await pick('SPORT');
    await pick('MUSIC');
    await pick('GYM');
    await pick('LOFI');
    await pick('PODCASTS');
    await press();

    expect(put).toHaveBeenCalledWith('q3_topics', {
      topicIds: ['sport', 'music', 'gym', 'lofi', 'podcasts'],
    });
    expect(screen).toHavePathname('/quiz/q4_goal');
  });

  it('saves Not sure alone', async () => {
    await open();
    await pick('Not sure');
    await press();

    expect(put).toHaveBeenCalledWith('q3_topics', { notSure: true });
  });

  it('is prefilled from the saved answer', async () => {
    answers = { q3_topics: { topicIds: ['music', 'jazz'] } };
    await open();

    expect(isOn('MUSIC')).toBe(true);
    expect(isOn('JAZZ')).toBe(true);
    expect(isOn('LOFI')).toBe(false);
  });

  it('drops a saved subtopic whose parent is not saved', async () => {
    answers = { q3_topics: { topicIds: ['jazz', 'podcasts', 'music', 'gym'] } };
    await open();

    expect(isOn('PODCASTS')).toBe(true);
    expect(isOn('MUSIC')).toBe(true);
    expect(isOn('JAZZ')).toBe(true);
    expect(isOn('SPORT')).toBe(false);
    expect(maybe('GYM')).toBeNull();

    await press();
    expect(put).toHaveBeenCalledWith('q3_topics', {
      topicIds: ['jazz', 'podcasts', 'music'],
    });
  });

  it('draws an icon in the text colour, and only when the parent has one', async () => {
    await open();

    const icon = screen.getByTestId('icon:https://x/m.svg');
    expect(icon.props.accessibilityHint).toBe('#F3F3F7');
    expect(screen.getAllByText('icon')).toHaveLength(1);

    await pick('MUSIC');
    expect(
      screen.getByTestId('icon:https://x/m.svg').props.accessibilityHint,
    ).toBe('#1A1830');
  });

  it('shows the name only when the icon fails to load', async () => {
    await open();

    await fireEvent.press(screen.getByTestId('icon:https://x/m.svg'));

    expect(screen.queryByText('icon')).toBeNull();
    expect(bubble('MUSIC')).toBeTruthy();
    expect(screen.getByText('MUSIC')).toBeTruthy();
  });

  it('offers a retry when the catalog cannot be loaded', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    await open();
    expect(screen.getByRole('alert')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await settle();
    expect(bubble('MUSIC')).toBeTruthy();
  });
});

async function press() {
  await fireEvent.press(next());
  await settle();
}

describe('layoutBubbles', () => {
  const width = 375 - 32;
  const everything = catalog.flatMap((p) => [
    { id: p.id, size: PARENT_SIZE },
    ...p.subtopics.map((s) => ({ id: s.id, size: CHILD_SIZE })),
  ]);

  it('is deterministic', () => {
    expect(layoutBubbles(everything, width)).toEqual(
      layoutBubbles([...everything], width),
    );
  });

  it.each([
    ['all revealed', everything],
    ['parents only', everything.filter((b) => b.size === PARENT_SIZE)],
  ])('keeps every bubble inside and apart: %s', (_name, bubbles) => {
    const { placed, height } = layoutBubbles(bubbles, width);

    expect(placed).toHaveLength(bubbles.length);
    for (const b of placed) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.size).toBeLessThanOrEqual(width);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.size).toBeLessThanOrEqual(height);
    }
    for (const [i, a] of placed.entries()) {
      for (const b of placed.slice(i + 1)) {
        const apart =
          a.x + a.size <= b.x ||
          b.x + b.size <= a.x ||
          a.y + a.size <= b.y ||
          b.y + b.size <= a.y;
        expect(apart).toBe(true);
      }
    }
  });
});
