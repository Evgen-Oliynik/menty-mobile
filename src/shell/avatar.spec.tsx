import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import { getMeControllerGetQueryKey } from '../api/generated/endpoints';
import { Avatar } from './avatar';

jest.mock('../ui/icons', () => {
  const { View } = jest.requireActual('react-native');
  return { UserIcon: () => <View testID="user-glyph" /> };
});

async function open(me: { displayName: string | null; email: string | null }) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, gcTime: Infinity } },
  });
  client.setQueryData(getMeControllerGetQueryKey(), me);
  await render(
    <QueryClientProvider client={client}>
      <Avatar />
    </QueryClientProvider>,
  );
}

describe('Avatar', () => {
  it("shows the name's first letter", async () => {
    await open({ displayName: 'john Poppins', email: 'mary@example.com' });
    expect(screen.getByText('J')).toBeTruthy();
    expect(screen.queryByTestId('user-glyph')).toBeNull();
  });

  it("shows the email's first letter without a name", async () => {
    await open({ displayName: null, email: 'mary@example.com' });
    expect(screen.getByText('M')).toBeTruthy();
  });

  it('shows the generic glyph without either', async () => {
    await open({ displayName: null, email: null });
    expect(screen.getByTestId('user-glyph')).toBeTruthy();
  });
});
