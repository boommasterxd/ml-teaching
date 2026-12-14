/** Narrow external string identifiers against a fixed catalog, excluding inherited names. */
export function hasOwnKey<T extends object>(catalog: T, key: unknown): key is keyof T & string {
  return typeof key === 'string' && Object.hasOwn(catalog, key);
}
