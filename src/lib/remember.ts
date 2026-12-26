/**
 * Remembering what was worked out for an object.
 *
 * The app's data is never changed in place: a changed thing is a new object. So what was worked out for an
 * object stays true for as long as that object is around, and is forgotten with it.
 */

/**
 * A store of results, one per object and key.
 *
 *   const remembered = rememberedPerObject<CardText>();
 *   remembered(node, `${width} ${open}`, () => workItOut(node, width, open));
 */
export function rememberedPerObject<Result>() {
  const byObject = new WeakMap<object, Map<string, Result>>();

  return function remembered(object: object, key: string, workOut: () => Result): Result {
    const known = byObject.get(object) ?? new Map<string, Result>();
    byObject.set(object, known);
    if (!known.has(key)) known.set(key, workOut());
    return known.get(key)!;
  };
}
