/** Reading something again on every frame, for what follows a thing that moves on the page. */
import { useLayoutEffect, useRef, useState } from 'react';

/**
 * What `read` gives, read again on every frame while the component is on the page. The value changes only when
 * what was read looks different (`looksLike` gives the text two readings are compared by), so a thing that stays
 * put costs no drawing. Null until first read.
 */
export function useReadEveryFrame<Value>(read: () => Value, looksLike: (value: Value) => string): Value | null {
  const latestRead = useRef(read);
  latestRead.current = read;
  const [value, setValue] = useState<Value | null>(null);

  useLayoutEffect(() => {
    let lastSeen: string | undefined;
    let frame = 0;
    const readAgain = () => {
      const now = latestRead.current();
      const seen = looksLike(now);
      if (seen !== lastSeen) {
        lastSeen = seen;
        setValue(now);
      }
      frame = requestAnimationFrame(readAgain);
    };
    readAgain();
    return () => cancelAnimationFrame(frame);
  }, []);

  return value;
}
