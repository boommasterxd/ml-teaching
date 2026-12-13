/** Keep filesystem work ordered and bound memory to one document at a time.
 * @template T
 * @param {T[]} items
 * @param {(item:T)=>Promise<void>} visit
 */
export async function inSequence(items, visit) {
  let index = 0;
  async function next() {
    if (index === items.length) {
      return;
    }
    await visit(items[index++]);
    await next();
  }
  await next();
}
