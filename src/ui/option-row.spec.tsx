import { fireEvent, render, screen } from '@testing-library/react-native';

import { theme } from '../theme/tokens';
import { OptionRow } from './option-row';

describe.each([
  ['multi', 'checkbox', theme.radius.sm / 2],
  ['single', 'radio', theme.radius.full],
] as const)('OptionRow (%s)', (mode, role, controlRadius) => {
  const onPress = jest.fn();
  const row = () => screen.getByRole(role, { name: 'News' });
  const control = () =>
    screen.getByTestId('option-control', { includeHiddenElements: true });

  beforeEach(() => onPress.mockClear());

  it('presses while not selected', async () => {
    await render(
      <OptionRow label="News" mode={mode} selected={false} onPress={onPress} />,
    );

    await fireEvent.press(row());

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(row()).not.toBeSelected();
    expect(row()).not.toBeChecked();
    expect(row()).toBeEnabled();
    expect(row()).toHaveStyle({
      backgroundColor: theme.color.bg.surfaceRaised,
    });
    expect(control()).toHaveStyle({ borderRadius: controlRadius });
    expect(control().children).toHaveLength(0);
  });

  it('shows the brand fill and the check icon while selected', async () => {
    await render(
      <OptionRow label="News" mode={mode} selected onPress={onPress} />,
    );

    await fireEvent.press(row());

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(row()).toBeSelected();
    expect(row()).toBeChecked();
    expect(row()).toHaveStyle({ backgroundColor: theme.color.bg.brand });
    expect(control().children).toHaveLength(1);
  });

  it('does not press while disabled', async () => {
    await render(
      <OptionRow
        label="News"
        mode={mode}
        selected={false}
        disabled
        onPress={onPress}
      />,
    );

    await fireEvent.press(row());

    expect(onPress).not.toHaveBeenCalled();
    expect(row()).toBeDisabled();
  });
});
