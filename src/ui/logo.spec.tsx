import { render } from '@testing-library/react-native';

import { Logo } from './logo';

describe('Logo', () => {
  it('draws the three design paths in the brand colour', async () => {
    const { root } = await render(<Logo />);
    const paths = root!.queryAll((node) => node.type === 'RNSVGPath');
    expect(paths).toHaveLength(3);
    for (const path of paths) {
      // react-native-svg hands the native view the colour as ARGB (0xFFC8C3EC).
      expect(path.props.fill).toEqual({ type: 0, payload: 0xffc8c3ec });
    }
    expect(paths[2].props.opacity).toBe(0.85);
  });
});
