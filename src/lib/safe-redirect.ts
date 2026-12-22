/** Only ever send people to a page on this site after signing in. */
export const safeNext = (n?: string) => (n && /^\/(?![/\\])[\w\-/?=&%.]*$/.test(n) ? n : undefined);
