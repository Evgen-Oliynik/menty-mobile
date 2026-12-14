// Every spec gets this in place of the native module: a user who signs in.

export const GoogleSignin = {
  configure: jest.fn(),
  hasPlayServices: jest.fn(() => Promise.resolve(true)),
  signIn: jest.fn(() =>
    Promise.resolve({
      type: 'success',
      data: { idToken: 'google-id-token' },
    }),
  ),
};
