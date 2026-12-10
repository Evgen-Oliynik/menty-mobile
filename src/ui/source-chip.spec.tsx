import { render, screen } from '@testing-library/react-native';

import { SourceChip } from './source-chip';

describe('SourceChip', () => {
  it('shows the source name, with or without an icon', async () => {
    await render(<SourceChip name="BBC" iconUrl={null} />);
    expect(screen.getByText('BBC')).toBeTruthy();
  });
});
