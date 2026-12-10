export const feedFilters = ['all', 'read', 'watch', 'listen'] as const;
export type FeedFilter = (typeof feedFilters)[number];
