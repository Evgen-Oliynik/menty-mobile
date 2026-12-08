import { q2Estimate } from './q2';

describe('q2Estimate', () => {
  it.each([
    [0, 'under_2h', 0, 70],
    [1, 'under_2h', 0, 70],
    [2, 'h2_4', -5, 65],
    [3, 'h2_4', -5, 65],
    [4, 'h4_6', -10, 60],
    [5, 'h4_6', -10, 60],
    [6, 'h6_plus', -15, 55],
    [7, 'h6_plus', -15, 55],
    [8, 'h6_plus', -15, 55],
    [9, 'h6_plus', -15, 55],
    [10, 'h6_plus', -15, 55],
    [11, 'h6_plus', -15, 55],
    [12, 'h6_plus', -15, 55],
  ])('maps %i h to %s', (hours, bucket, estimate, balanceStart) => {
    expect(q2Estimate(hours)).toEqual({ bucket, estimate, balanceStart });
  });
});
