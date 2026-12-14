// Every spec gets this in place of the native module: a user who signs in.

export const AppleAuthenticationScope = { FULL_NAME: 0, EMAIL: 1 };

export const isAvailableAsync = jest.fn(() => Promise.resolve(true));

export const signInAsync = jest.fn(() =>
  Promise.resolve({
    identityToken: 'apple-identity-token',
    authorizationCode: 'apple-code',
    fullName: {
      namePrefix: null,
      givenName: 'Ada',
      familyName: 'Lovelace',
    },
  }),
);
