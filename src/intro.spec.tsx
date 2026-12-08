import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Dimensions, ScrollView, StyleSheet, Text } from 'react-native';

import { http } from './api/http';
import Index from './app/index';
import Intro from './app/intro';
import { i18n } from './i18n';
import { theme } from './theme/tokens';

jest.mock('./api/http', () => ({ http: jest.fn() }));

const request = jest.mocked(http);
const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo');
const { width } = Dimensions.get('window');

const answerWith = (nextKey: string | null) =>
  request.mockResolvedValue({ answers: {}, completed: false, nextKey });

let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);

const open = () =>
  renderRouter(
    { index: Index, intro: Intro, 'quiz/[key]': () => <Text testID="quiz" /> },
    { wrapper: Providers },
  );

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const swipeTo = (page: number) =>
  fireEvent.scroll(screen.getByTestId('intro-pager'), {
    nativeEvent: { contentOffset: { x: page * width, y: 0 } },
  });
// The request and the navigation that follows it.
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

describe('intro', () => {
  beforeEach(() => {
    client = new QueryClient();
    request.mockReset();
    scrollTo.mockClear();
  });

  afterEach(() => client.clear());

  it('is where the app opens, with the second title lines in brand colour', async () => {
    await open();

    expect(screen).toHavePathname('/intro');
    for (const line of ['what you feed it.', 'not your feed.', 'On purpose.']) {
      expect(StyleSheet.flatten(screen.getByText(line).props.style)).toEqual(
        expect.objectContaining({ color: theme.color.text.brand }),
      );
    }
  });

  it('pages with Next until the button reads Start', async () => {
    await open();
    expect(screen.getByLabelText('Page 1 of 3')).toBeTruthy();

    await press('Next');
    expect(scrollTo).toHaveBeenLastCalledWith({ x: width });
    await swipeTo(1);
    expect(screen.getByLabelText('Page 2 of 3')).toBeTruthy();

    await press('Next');
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 2 * width });
    await swipeTo(2);

    expect(screen.getByLabelText('Page 3 of 3')).toBeTruthy();
    expect(button('Start')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    ['Skip', 0],
    ['Start', 2],
  ])('goes to the quiz at nextKey on %s', async (name, page) => {
    answerWith('q3_topics');
    await open();
    await swipeTo(page);

    await press(name);
    await settle();

    expect(request).toHaveBeenCalledWith('/onboarding', expect.anything());
    expect(screen).toHavePathname('/quiz/q3_topics');
  });

  it('goes to the last step when every step is answered', async () => {
    answerWith(null);
    await open();

    await press('Skip');
    await settle();

    expect(screen).toHavePathname('/quiz/q6');
  });

  it('stays and says so when the server cannot be reached, then retries', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    await open();

    await press('Skip');
    await settle();
    expect(screen).toHavePathname('/intro');
    expect(screen.getByRole('alert')).toBeTruthy();

    answerWith('q1_drains');
    await press('Skip');
    await settle();
    expect(screen).toHavePathname('/quiz/q1_drains');
  });
});
