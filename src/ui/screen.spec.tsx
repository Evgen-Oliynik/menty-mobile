import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { theme } from '../theme/tokens';
import { Screen } from './screen';

describe('Screen', () => {
  it('puts its children inside the gutter on the base background', async () => {
    await render(
      <Screen>
        <Text testID="child" />
      </Screen>,
    );

    const content = screen.getByTestId('child').parent;
    expect(content).toHaveStyle({ paddingHorizontal: theme.space.md });
    expect(content?.parent).toHaveStyle({
      backgroundColor: theme.color.bg.base,
    });
  });
});
