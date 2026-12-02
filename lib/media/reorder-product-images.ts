/** Reorder product gallery URLs; index 0 is the main shop image. */
export function reorderUrls(urls: string[], from: number, to: number): string[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= urls.length ||
    to >= urls.length
  ) {
    return urls;
  }
  const next = [...urls];
  const [item] = next.splice(from, 1);
  if (item === undefined) return urls;
  next.splice(to, 0, item);
  return next;
}
