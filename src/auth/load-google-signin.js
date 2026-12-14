// Required on call: importing the library throws where its native module is
// missing, so a top-level import would stop the whole app in Expo Go. Plain
// JavaScript, because Jest here cannot run a dynamic `import()`.

/** @returns {typeof import('@react-native-google-signin/google-signin').GoogleSignin} */
export const loadGoogleSignin = () =>
  require('@react-native-google-signin/google-signin').GoogleSignin;
