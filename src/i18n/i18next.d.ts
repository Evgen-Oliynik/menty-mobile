import 'i18next';

import type en from './en.json';

// Makes `t()` reject a key that is not in en.json.
declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}
