import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { BottomSheet } from './bottom-sheet';

describe('BottomSheet', () => {
  it('shows its content and closes by its button', async () => {
    const onClose = jest.fn();
    await render(
      <BottomSheet closeLabel="Close" onClose={onClose}>
        <Text>Inside</Text>
      </BottomSheet>,
    );
    expect(screen.getByText('Inside')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
