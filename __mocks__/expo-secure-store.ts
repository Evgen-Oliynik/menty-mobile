// Every spec gets this in place of the keychain. Tokens a spec saves read back.
// `jest.clearAllMocks()` keeps the implementations; `jest.resetAllMocks()`
// would wipe them. Empty the store with `reset()`.

const items = new Map<string, string>();

export const getItemAsync = jest.fn(
  async (key: string) => items.get(key) ?? null,
);
export const setItemAsync = jest.fn(async (key: string, value: string) => {
  items.set(key, value);
});
export const deleteItemAsync = jest.fn(async (key: string) => {
  items.delete(key);
});

export const reset = () => items.clear();
