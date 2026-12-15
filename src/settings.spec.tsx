import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import * as SecureStore from 'expo-secure-store';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { ApiError, http } from './api/http';
import Settings from './app/settings';
import { i18n } from './i18n';
import { PlayerProvider } from './player/player';
import { theme } from './theme/tokens';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  http: jest.fn(),
}));

jest.mock('expo-audio');
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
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
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>{children}</PlayerProvider>
    </I18nextProvider>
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
let isAnonymous: boolean;
/** Paths that answer with a failure. */
let failing: string[];

const calls = (path: string, method: string) =>
  request.mock.calls.filter(
    ([url, init]) => url === path && init?.method === method,
  );

const patches = () =>
  request.mock.calls.filter(([, init]) => init?.method === 'PATCH');

async function open() {
  await renderRouter(
    {
      index: () => <Text>home</Text>,
      settings: Settings,
      intro: () => <Text>intro</Text>,
      devices: () => <Text>devices</Text>,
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
  isAnonymous = false;
  failing = [];
  jest.mocked(SecureStore.deleteItemAsync).mockClear();
  request.mockReset();
  request.mockImplementation(async (url: string, init) => {
    if (failing.includes(url) && init?.method !== 'GET')
      throw new ApiError(500, 'internal', 'boom');
    if (url === '/me' && init?.method === 'GET') return { isAnonymous };
    if (url === '/auth/sessions') return [{ id: 'a' }, { id: 'b' }];
    if (url === '/auth/sign-out' || init?.method === 'DELETE') return;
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

const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await settle();
};
const tokensCleared = () =>
  jest.mocked(SecureStore.deleteItemAsync).mock.calls.length > 0;

describe('Settings, devices', () => {
  it('shows Signed-in devices with the count above Delete account', async () => {
    await open();
    const row = screen.getByRole('button', { name: 'Signed-in devices, 2' });
    expect(row).toBeTruthy();
    await fireEvent.press(row);
    await settle();
    expect(screen).toHavePathname('/devices');
  });

  it('offers an anonymous user no devices row', async () => {
    isAnonymous = true;
    await open();
    expect(screen.queryByText('Signed-in devices')).toBeNull();
  });
});

describe('Settings, leaving the account', () => {
  it('offers Delete account, and no export', async () => {
    await open();
    expect(screen.getByText('Privacy and data')).toBeTruthy();
    expect(screen.getByText('Delete account')).toHaveStyle({
      color: theme.color.text.danger,
    });
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
    expect(screen.queryByText('Export my data')).toBeNull();
  });

  it('offers an anonymous user no Sign out', async () => {
    isAnonymous = true;
    await open();
    expect(screen.getByRole('button', { name: 'Delete account' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  });

  it('signs out once confirmed, and starts over on the intro', async () => {
    await open();
    await press('Sign out');
    expect(screen.getByText('Sign out of Menty?')).toBeTruthy();
    expect(calls('/auth/sign-out', 'POST')).toHaveLength(0);

    // The row and the sheet's button share the name: the sheet comes last.
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Sign out' }).at(-1)!,
    );
    await settle();

    expect(calls('/auth/sign-out', 'POST')).toHaveLength(1);
    expect(tokensCleared()).toBe(true);
    expect(screen).toHavePathname('/intro');
  });

  it('stays signed in on Cancel', async () => {
    await open();
    await press('Sign out');
    await press('Cancel');
    expect(screen.queryByText('Sign out of Menty?')).toBeNull();
    expect(calls('/auth/sign-out', 'POST')).toHaveLength(0);
    expect(tokensCleared()).toBe(false);
    expect(screen).toHavePathname('/settings');
  });

  it('deletes the account once confirmed, and starts over', async () => {
    await open();
    await press('Delete account');
    expect(screen.getByText('Delete your account?')).toBeTruthy();
    expect(
      screen.getByText(
        "Your plan, saves and history are deleted for good. This can't be undone.",
      ),
    ).toBeTruthy();
    expect(screen.getByText('Delete')).toHaveStyle({
      color: theme.color.text.danger,
    });
    expect(calls('/me', 'DELETE')).toHaveLength(0);

    await press('Delete');

    expect(calls('/me', 'DELETE')).toHaveLength(1);
    expect(tokensCleared()).toBe(true);
    expect(screen).toHavePathname('/intro');
  });

  it('deletes nothing on Cancel', async () => {
    await open();
    await press('Delete account');
    await press('Cancel');
    expect(screen.queryByText('Delete your account?')).toBeNull();
    expect(calls('/me', 'DELETE')).toHaveLength(0);
    expect(screen).toHavePathname('/settings');
  });

  it('says so and changes nothing when the delete fails', async () => {
    failing = ['/me'];
    await open();
    await press('Delete account');
    await press('Delete');
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't delete your account. Try again.",
    );
    expect(screen.queryByText('Delete your account?')).toBeNull();
    expect(tokensCleared()).toBe(false);
    expect(screen).toHavePathname('/settings');
  });
});
