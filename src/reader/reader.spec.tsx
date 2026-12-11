import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import type { ContentResponse } from '../api/generated/model';
import { ApiError, http } from '../api/http';
import ReaderRoute from '../app/reader/[contentItemId]';
import { i18n } from '../i18n';
import { theme } from '../theme/tokens';

jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-GB', languageCode: 'en' }],
}));

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'dismiss' })),
}));

const request = jest.mocked(http);
const browser = jest.mocked(WebBrowser.openBrowserAsync);
let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);

const paragraph = (text: string): ContentResponse['blocks'][number] => ({
  type: 'paragraph',
  spans: [{ text }],
});

const article = (rest: Partial<ContentResponse> = {}): ContentResponse => ({
  author: { name: 'benjamin Arthur', handle: null, avatarUrl: null },
  blocks: [paragraph('Most of us never really leave work.')],
  canonicalUrl: 'https://example.com/ritual',
  contentItemId: 'a1',
  format: 'read',
  playback: null,
  playerKind: 'reader',
  positionSec: 0,
  fullText: true,
  imageUrl: 'https://example.com/hero.jpg',
  lengthSec: 600,
  publishedAt: '2026-10-09T12:00:00.000Z',
  source: { key: 'medium', name: 'Medium', iconUrl: null },
  title: 'A simple ritual',
  ...rest,
});

/** What the fake server answers `GET /content/a1` with. */
let content: ContentResponse | Error;
let textScale: number;
let saveFails: boolean;

async function fakeServer(path: string, init: RequestInit = {}) {
  if (path === '/content/a1') {
    if (content instanceof Error) throw content;
    return content;
  }
  if (path === '/settings') {
    if (init.method === 'PATCH') {
      if (saveFails) throw new ApiError(500, 'internal_error', 'Broken');
      textScale = JSON.parse(init.body as string).readerTextScale;
    }
    return { readerTextScale: textScale };
  }
  if (path === '/feed/today') return { status: 'empty' };
  return undefined;
}

const wait = (ms = 1000) => act(() => jest.advanceTimersByTimeAsync(ms));

async function open() {
  await renderRouter(
    { 'reader/[contentItemId]': ReaderRoute, index: () => <Text>Home</Text> },
    { initialUrl: '/reader/a1', wrapper: Providers },
  );
  await wait();
}

const fontSize = (text: string) =>
  StyleSheet.flatten(screen.getByText(text).parent!.props.style).fontSize;

/** An 800 pt screen over a 2800 pt article, scrolled to `y`. */
async function scrollTo(y: number) {
  const scroll = screen.getByTestId('reader-scroll');
  await fireEvent(scroll, 'layout', {
    nativeEvent: { layout: { height: 800 } },
  });
  await fireEvent(screen.getByTestId('article'), 'layout', {
    nativeEvent: { layout: { height: 2800 } },
  });
  await fireEvent.scroll(scroll, {
    nativeEvent: {
      contentOffset: { y },
      contentSize: { height: 2800 },
      layoutMeasurement: { height: 800 },
    },
  });
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  content = article();
  textScale = 1;
  saveFails = false;
  browser.mockClear();
  request.mockReset();
  request.mockImplementation(fakeServer as typeof http);
});

afterEach(() => client.clear());

it('shows the hero, source, title and author', async () => {
  await open();

  expect(screen.getByTestId('hero').props.source).toEqual({
    uri: 'https://example.com/hero.jpg',
  });
  expect(screen.getByText('Medium')).toBeOnTheScreen();
  expect(
    screen.getByRole('header', { name: 'A simple ritual' }),
  ).toBeOnTheScreen();
  expect(screen.getByText('B', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('benjamin Arthur')).toBeOnTheScreen();
  expect(screen.getByText('10 min read')).toBeOnTheScreen();
  expect(screen.queryByText('Listen instead')).toBeNull();
  expect(screen.queryByText('This source shares only a preview.')).toBeNull();
});

it('renders each type of block', async () => {
  content = article({
    blocks: [
      { type: 'heading', level: 2, spans: [{ text: 'Why it works' }] },
      {
        type: 'paragraph',
        spans: [
          { text: 'Plain, ' },
          { text: 'bold', bold: true },
          { text: 'slanted', italic: true },
          { text: 'a study', href: 'https://example.com/study' },
        ],
      },
      { type: 'quote', spans: [{ text: 'Mine takes ten minutes.' }] },
      { type: 'list', ordered: false, items: [[{ text: 'Paper' }]] },
      { type: 'list', ordered: true, items: [[{ text: 'Walk' }]] },
      {
        type: 'image',
        url: 'https://example.com/desk.jpg',
        alt: 'A desk',
        caption: 'The desk at six.',
      },
    ] as ContentResponse['blocks'],
  });
  await open();

  expect(
    screen.getByRole('header', { name: 'Why it works' }),
  ).toBeOnTheScreen();
  expect(StyleSheet.flatten(screen.getByText('bold').props.style)).toEqual({
    fontFamily: 'Geist_600SemiBold',
  });
  expect(StyleSheet.flatten(screen.getByText('slanted').props.style)).toEqual({
    fontFamily: 'Geist_400Regular_Italic',
  });
  expect(
    StyleSheet.flatten(screen.getByTestId('quote').props.style),
  ).toMatchObject({
    borderLeftColor: theme.color.bg.brand,
    backgroundColor: theme.color.bg.surfaceRaised,
  });
  expect(screen.getByText('Mine takes ten minutes.')).toBeOnTheScreen();
  expect(screen.getByText('•')).toBeOnTheScreen();
  expect(screen.getByText('Paper')).toBeOnTheScreen();
  expect(screen.getByText('1.')).toBeOnTheScreen();
  expect(screen.getByText('Walk')).toBeOnTheScreen();
  expect(screen.getByLabelText('A desk').props.source).toEqual({
    uri: 'https://example.com/desk.jpg',
  });
  expect(screen.getByText('The desk at six.')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('link', { name: 'a study' }));
  expect(browser).toHaveBeenCalledWith('https://example.com/study');
});

it('opens the original from ↗', async () => {
  await open();
  await fireEvent.press(screen.getByLabelText('Open original'));
  await wait();

  expect(browser).toHaveBeenCalledWith('https://example.com/ritual');
  expect(request).toHaveBeenCalledWith(
    '/feed/today/items/a1/open-original',
    expect.objectContaining({ method: 'POST' }),
  );
});

it('applies a text size at once and saves it', async () => {
  textScale = 1.125;
  await open();
  const text = 'Most of us never really leave work.';
  expect(fontSize(text)).toBe(18);

  await fireEvent.press(screen.getByLabelText('Text size'));
  expect(screen.getByRole('radio', { name: 'Large' })).toBeSelected();
  // The save never answers: the size must not wait for it.
  let saved: unknown;
  request.mockImplementation(((path: string, init?: RequestInit) => {
    if (init?.method !== 'PATCH') return fakeServer(path, init);
    saved = JSON.parse(init.body as string);
    return new Promise(() => {});
  }) as typeof http);
  await fireEvent.press(screen.getByRole('radio', { name: 'Extra large' }));
  await wait(0);

  expect(fontSize(text)).toBe(20);
  expect(saved).toEqual({ readerTextScale: 1.25 });
});

const saveError = "Couldn't save. Your change was undone.";

it('says in the open sheet that saving failed', async () => {
  saveFails = true;
  await open();
  await fireEvent.press(screen.getByLabelText('Text size'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Large' }));
  await wait();

  expect(fontSize('Most of us never really leave work.')).toBe(16);
  const sheet = within(screen.getByTestId('bottom-sheet'));
  expect(sheet.getByRole('alert')).toHaveTextContent(saveError);
  expect(screen.getAllByText(saveError)).toHaveLength(1);

  // Read there, so closing the sheet does not say it again.
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByText(saveError)).toBeNull();

  saveFails = false;
  await fireEvent.press(screen.getByLabelText('Text size'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Large' }));
  await wait(0);
  expect(screen.queryByText(saveError)).toBeNull();
});

it('says in a snackbar that saving failed after the sheet closed', async () => {
  await open();
  let fail: (error: Error) => void = () => {};
  request.mockImplementation(((path: string, init?: RequestInit) =>
    init?.method === 'PATCH'
      ? new Promise((_resolve, reject) => (fail = reject))
      : fakeServer(path, init)) as typeof http);
  await fireEvent.press(screen.getByLabelText('Text size'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Large' }));
  await wait(0);
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  await act(async () => fail(new ApiError(500, 'internal_error', 'Broken')));
  await wait();

  expect(screen.queryByTestId('bottom-sheet')).toBeNull();
  // Over the ↗ button: 8 from the edge, 52 of button, 8 between.
  expect(
    StyleSheet.flatten(screen.getByText(saveError).parent!.props.style),
  ).toMatchObject({ bottom: 68 });
});

it('counts the minutes left down to Finished', async () => {
  await open();
  const bar = () => screen.getByRole('progressbar');

  await scrollTo(0);
  expect(screen.getByText('10 min left')).toBeOnTheScreen();
  expect(bar().props.accessibilityValue.now).toBe(0);

  // 55% of the 2000 pt there is to scroll: 4.5 minutes, rounded up.
  await scrollTo(1100);
  expect(screen.getByText('5 min left')).toBeOnTheScreen();
  expect(bar().props.accessibilityValue.now).toBe(55);

  await scrollTo(2000);
  expect(screen.getByText('Finished')).toBeOnTheScreen();
  expect(bar().props.accessibilityValue.now).toBe(100);
});

it('shows only the bar without a length', async () => {
  content = article({ lengthSec: null });
  await open();
  await scrollTo(2000);

  expect(screen.getByRole('progressbar')).toBeOnTheScreen();
  expect(screen.queryByText(/min left|min read|Finished/)).toBeNull();
});

it('shows the excerpt and the way to the original without full text', async () => {
  content = article({
    fullText: false,
    blocks: [paragraph('Only the start.')],
  });
  await open();

  expect(screen.getByText('Only the start.')).toBeOnTheScreen();
  expect(
    screen.getByText('This source shares only a preview.'),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Read on Medium' }));
  expect(browser).toHaveBeenCalledWith('https://example.com/ritual');
});

it('shows a skeleton, then an error with Retry', async () => {
  let fail: (error: Error) => void = () => {};
  request.mockImplementation(((path: string, init?: RequestInit) =>
    path === '/content/a1'
      ? new Promise((_resolve, reject) => (fail = reject))
      : fakeServer(path, init)) as typeof http);
  await open();
  expect(screen.getByLabelText('Loading the article')).toBeOnTheScreen();

  await act(async () => fail(new ApiError(500, 'internal_error', 'Broken')));
  await wait();
  expect(screen.getByRole('alert')).toBeOnTheScreen();
  expect(screen.getByLabelText('Back')).toBeOnTheScreen();

  request.mockImplementation(fakeServer as typeof http);
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  await wait();
  expect(screen.getByText('A simple ritual')).toBeOnTheScreen();
});

it('shows no progress or length for a preview that fits the screen', async () => {
  content = article({ fullText: false });
  await open();
  await fireEvent(screen.getByTestId('reader-scroll'), 'layout', {
    nativeEvent: { layout: { height: 800 } },
  });
  await fireEvent(screen.getByTestId('article'), 'layout', {
    nativeEvent: { layout: { height: 600 } },
  });

  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.queryByText(/min left|min read|Finished/)).toBeNull();
  expect(screen.getByLabelText('Back')).toBeOnTheScreen();
  expect(screen.getByLabelText('Text size')).toBeOnTheScreen();
});
