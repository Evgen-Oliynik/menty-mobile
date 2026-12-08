import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { theme } from '../theme/tokens';
import { Button } from './button';

describe('Button', () => {
  it.each([
    ['primary', theme.color.action.primary, theme.color.text.onBrand],
    ['secondary', theme.color.action.secondary, theme.color.text.primary],
    ['link', undefined, theme.color.text.secondary],
  ] as const)('presses as %s', async (variant, fill, text) => {
    const onPress = jest.fn();
    await render(<Button label="Next" variant={variant} onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Next' });

    await fireEvent.press(button);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(button).toBeEnabled();
    expect(button.props.accessibilityState).toMatchObject({ disabled: false });
    expect(button).toHaveStyle({
      alignSelf: 'stretch',
      borderRadius: theme.radius.full,
    });
    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe(fill);
    expect(screen.getByText('Next')).toHaveStyle({ color: text });
  });

  it('does not press while disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Next" disabled onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Next' });

    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
  });
});
