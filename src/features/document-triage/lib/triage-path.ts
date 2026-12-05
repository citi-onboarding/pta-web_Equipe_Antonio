/** The address of one result, under the `/triagem` route of `src/app`. */
export function triagePath(id: string) {
  return `/triagem/${encodeURIComponent(id)}`;
}
