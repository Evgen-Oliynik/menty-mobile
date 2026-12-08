import { fireEvent, render, screen } from '@testing-library/react-native';

import { theme } from '../theme/tokens';
import { Tile } from './tile';

describe('Tile', () => {
  const onPress = jest.fn();
  const tile = () => screen.getByRole('radio', { name: '5 min' });

  beforeEach(() => onPress.mockClear());

  it.each([
    [false, theme.color.bg.surfaceRaised],
    [true, theme.color.bg.brand],
  ])('presses with selected = %s', async (selected, fill) => {
    await render(
      <Tile value={5} unit="min" selected={selected} onPress={onPress} />,
    );

    await fireEvent.press(tile());

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(tile().props.accessibilityState).toMatchObject({
      selected,
      checked: selected,
      disabled: false,
    });
    expect(tile()).toHaveStyle({ backgroundColor: fill });
  });

  it('does not press while disabled', async () => {
    await render(
      <Tile value={5} unit="min" selected={false} disabled onPress={onPress} />,
    );

    await fireEvent.press(tile());

    expect(onPress).not.toHaveBeenCalled();
    expect(tile()).toBeDisabled();
  });
});
