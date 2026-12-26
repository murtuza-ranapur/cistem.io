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

/**
 * A function whose answer for an object is worked out once, and kept for as long as the object is around.
 *
 *   const layoutOf = oncePerObject((doc: Doc) => layOut(doc));
 */
export function oncePerObject<Thing extends object, Result>(workOut: (thing: Thing) => Result): (thing: Thing) => Result {
  const known = new WeakMap<Thing, Result>();

  return function once(thing: Thing): Result {
    if (!known.has(thing)) known.set(thing, workOut(thing));
    return known.get(thing)!;
  };
}
