/**
 * A push-based async iterable. Claude Code reads user messages from it for the
 * life of a session, so later messages reach the same process.
 */
export const createMessageQueue = <T>() => {
  const buffered: T[] = [];
  let waiting: ((result: IteratorResult<T>) => void) | undefined;
  let ended = false;

  const push = (value: T) => {
    if (ended) return;
    if (waiting) {
      const resolve = waiting;
      waiting = undefined;
      resolve({ value, done: false });
    } else buffered.push(value);
  };

  const end = () => {
    ended = true;
    waiting?.({ value: undefined, done: true });
    waiting = undefined;
  };

  const iterable: AsyncIterable<T> = {
    [Symbol.asyncIterator]: () => ({
      next: () => {
        const value = buffered.shift();
        if (value !== undefined) return Promise.resolve({ value, done: false });
        if (ended) return Promise.resolve({ value: undefined, done: true });
        return new Promise((resolve) => (waiting = resolve));
      },
      return: () => {
        end();
        return Promise.resolve({ value: undefined, done: true });
      },
    }),
  };

  return { push, end, iterable };
};
