import { type Href, router } from 'expo-router';

// The way back from the email screens: routes take no callbacks as params.
let opener: { pathname: Href; onDone: () => void } | null = null;

/** Opens `/auth/email`, remembering the screen at `pathname` that asked. */
export const openEmailSignIn = (pathname: string, onDone: () => void) => {
  opener = { pathname: pathname as Href, onDone };
  router.push('/auth/email');
};

/** Signed in as the same user: back to the opener, which carries on. */
export const finishEmailSignIn = () => {
  if (!opener) return router.replace('/');
  // By name, not by count: Back may have been pressed while the code was checked.
  router.dismissTo(opener.pathname);
  opener.onDone();
  opener = null;
};
