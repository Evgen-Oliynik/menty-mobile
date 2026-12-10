import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Snackbar, SNACKBAR_MS } from './snackbar';

beforeEach(() => jest.useFakeTimers());

describe('Snackbar', () => {
  it('goes away by itself after its time', async () => {
    const onDismiss = jest.fn();
    await render(<Snackbar message="Hidden." onDismiss={onDismiss} />);
    expect(screen.getByText('Hidden.')).toBeTruthy();

    await act(() => jest.advanceTimersByTimeAsync(SNACKBAR_MS - 1));
    expect(onDismiss).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTimeAsync(1));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('runs its action and goes away', async () => {
    const onPress = jest.fn();
    const onDismiss = jest.fn();
    await render(
      <Snackbar
        message="Hidden."
        action={{ label: 'Undo', onPress }}
        onDismiss={onDismiss}
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
