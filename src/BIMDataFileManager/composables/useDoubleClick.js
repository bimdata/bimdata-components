const DOUBLE_CLICK_DELAY = 400;

/**
 * Detect a second click / tap on the same item.
 *
 * Native `dblclick` is unreliable with touch (and not fired at all by some
 * mobile browsers), so double activation is detected from click timings,
 * which works the same for mouse, pen and touch.
 *
 * @returns {(key: string) => boolean} call it on every click: returns true
 *   when the click is the second one of a double click on `key`.
 */
export function useDoubleClick(delay = DOUBLE_CLICK_DELAY) {
  let lastKey = null;
  let lastTime = 0;
  return key => {
    const now = Date.now();
    const double = key === lastKey && now - lastTime < delay;
    lastKey = double ? null : key;
    lastTime = double ? 0 : now;
    return double;
  };
}
