import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { ApiError, http } from './api/http';
import Settings from './app/settings';
import { i18n } from './i18n';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  http: jest.fn(),
}));

// The native picker: a button that reports 20:45 picked.
jest.mock('@react-native-community/datetimepicker', () => {
  const { Pressable, Text: T } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: ({ onChange }: { onChange: (e: object, d: Date) => void }) => {
      const date = new Date();
      date.setHours(20, 47, 0, 0);
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="pick"
          onPress={() => onChange({ type: 'set' }, date)}
        >
          <T>picker</T>
        </Pressable>
      );
    },
  };
});

const request = jest.mocked(http);
let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

const stored = {
  answersSummary: { goal: 'not_sure', hardest: 'evening', format: 'listen' },
  deliveryTime: '20:30',
  feedMinutes: 15,
};
let server: typeof stored;
let patchError: ApiError | undefined;

const patches = () =>
  request.mock.calls.filter(([, init]) => init?.method === 'PATCH');

async function open() {
  await renderRouter(
    {
      index: () => <Text>home</Text>,
      settings: Settings,
      'quiz/[key]': () => <Text>quiz</Text>,
    },
    { initialUrl: '/settings', wrapper: Providers },
  );
  await settle();
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  server = { ...stored };
  patchError = undefined;
  request.mockReset();
  request.mockImplementation(async (url: string, init) => {
    if (init?.method === 'PATCH') {
      if (patchError) throw patchError;
      server = { ...server, ...JSON.parse(String(init.body)) };
    }
    return server;
  });
});
afterEach(() => client.clear());

describe('Settings, Feed block', () => {
  it('shows the length, the time, the summary and the explanation', async () => {
    await open();
    expect(screen.getByRole('radio', { name: '15 min' })).toBeSelected();
    expect(screen.getByText('20:30')).toBeTruthy();
    expect(screen.getByText('Evenings · Listen')).toBeTruthy();
    expect(
      screen.getByText(
        "One feed a day, ready at 20:30, about 15 minutes long. Your answers from the start decide what goes in: when it's hardest and what you like to read, watch or hear.",
      ),
    ).toBeTruthy();
  });

  it.each([
    ['sleep', 'Sleep better · Evenings · Listen'],
    ['anxiety', 'Less anxiety · Evenings · Listen'],
    ['focus', 'More focus · Evenings · Listen'],
    ['not_sure', 'Evenings · Listen'],
  ])('sums up the answers with the goal %s', async (goal, summary) => {
    server = {
      ...stored,
      answersSummary: { ...stored.answersSummary, goal },
    };
    await open();
    expect(screen.getByText(summary)).toBeTruthy();
  });

  it('saves a new length at once and shows it', async () => {
    await open();
    await fireEvent.press(screen.getByRole('radio', { name: '30 min' }));
    await settle();
    expect(screen.getByRole('radio', { name: '30 min' })).toBeSelected();
    expect(patches()).toHaveLength(1);
    expect(patches()[0]?.[1]?.body).toBe('{"feedMinutes":30}');
    expect(screen.getByText(/about 30 minutes long/)).toBeTruthy();
  });

  it('saves a picked time in 5-minute steps', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: /Ready at/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'pick' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await settle();
    expect(patches()[0]?.[1]?.body).toBe('{"deliveryTime":"20:45"}');
    expect(screen.getByText('20:45')).toBeTruthy();
  });

  it('puts the old value back, with a message, when the save fails', async () => {
    patchError = new ApiError(500, 'internal', 'boom');
    await open();
    await fireEvent.press(screen.getByRole('radio', { name: '5 min' }));
    await settle();
    expect(screen.getByRole('radio', { name: '15 min' })).toBeSelected();
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't save. Your change was undone.",
    );
  });

  it('opens the quiz at Q1 from Your answers', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: /Your answers/ }));
    await settle();
    expect(screen).toHavePathname('/quiz/q1_drains');
  });
});
