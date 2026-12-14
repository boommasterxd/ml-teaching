// @ts-check
/**
 * @param {string} path
 */
export function isDocumentationPath(path) {
  return /^docs\/.+\.md$/u.test(path);
}
