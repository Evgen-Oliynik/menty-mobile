import * as SecureStore from 'expo-secure-store';

import type { TokenPair } from './generated/model';

// The only place tokens are kept: the device keychain. Never log them.
// One item for the pair, so a write never leaves half of an old one.
const KEY = 'menty.tokens';

export const loadTokens = async (): Promise<TokenPair | null> => {
  const stored = await SecureStore.getItemAsync(KEY);
  return stored ? (JSON.parse(stored) as TokenPair) : null;
};

export const saveTokens = ({
  accessToken,
  refreshToken,
}: TokenPair): Promise<void> =>
  SecureStore.setItemAsync(KEY, JSON.stringify({ accessToken, refreshToken }));

export const clearTokens = (): Promise<void> =>
  SecureStore.deleteItemAsync(KEY);
