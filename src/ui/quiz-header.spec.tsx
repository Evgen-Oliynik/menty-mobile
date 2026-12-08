import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '../i18n';
import { QuizHeader } from './quiz-header';

function renderHeader(step: number, onBack = jest.fn()) {
  return render(
    <I18nextProvider i18n={i18n}>
      <QuizHeader step={step} onBack={onBack} />
    </I18nextProvider>,
  );
}

describe('QuizHeader', () => {
  it('goes back from a later step', async () => {
    const onBack = jest.fn();
    await renderHeader(4, onBack);
    const back = screen.getByRole('button', { name: 'Back' });

    await fireEvent.press(back);

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(back).toBeEnabled();
    expect(back.props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('has no back button on the first step', async () => {
    await renderHeader(1);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the progress as n/6', async () => {
    await renderHeader(3);

    expect(screen.getByText('3/6')).toBeTruthy();
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({
      min: 0,
      max: 6,
      now: 3,
    });
    expect(
      screen.getByTestId('progress-fill', { includeHiddenElements: true }),
    ).toHaveStyle({ width: '50%' });
  });
});
