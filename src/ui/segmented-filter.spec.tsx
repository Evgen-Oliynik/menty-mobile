import { fireEvent, render, screen } from '@testing-library/react-native';

import { SegmentedFilter } from './segmented-filter';

const options = [
  { value: 'a', label: 'First' },
  { value: 'b', label: 'Second' },
];

describe('SegmentedFilter', () => {
  it('marks the selected option and reports a press', async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedFilter options={options} value="a" onChange={onChange} />,
    );
    expect(screen.getByRole('button', { name: 'First' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Second' })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Second' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});
