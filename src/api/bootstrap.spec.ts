import { bootstrapSession } from './bootstrap';
import { meControllerGet, meControllerUpdate } from './generated/endpoints';
import { ensureSession } from './http';
import { loadTokens } from './token-store';

jest.mock('./generated/endpoints');
jest.mock('./http');
jest.mock('./token-store');
jest.mock('./device', () => ({ deviceTimeZone: () => 'Europe/Kyiv' }));

beforeEach(() => jest.resetAllMocks());

const signedIn = (timezone: string) => {
  jest
    .mocked(loadTokens)
    .mockResolvedValue({ accessToken: 'a', refreshToken: 'r' });
  jest.mocked(meControllerGet).mockResolvedValue({
    id: 'id',
    isAnonymous: true,
    timezone,
    locale: 'en-US',
    onboardingCompleted: false,
    displayName: null,
    email: null,
    createdAt: '2026-12-14T00:00:00.000Z',
  });
};

describe('bootstrapSession', () => {
  it('only signs in on the first launch', async () => {
    jest.mocked(loadTokens).mockResolvedValue(null);

    await bootstrapSession();

    expect(ensureSession).toHaveBeenCalled();
    expect(meControllerGet).not.toHaveBeenCalled();
  });

  it('sends a changed time zone on a later launch', async () => {
    signedIn('America/New_York');

    await bootstrapSession();

    expect(meControllerUpdate).toHaveBeenCalledWith({
      timezone: 'Europe/Kyiv',
    });
  });

  it('sends nothing when the time zone is the same', async () => {
    signedIn('Europe/Kyiv');

    await bootstrapSession();

    expect(meControllerUpdate).not.toHaveBeenCalled();
  });
});
