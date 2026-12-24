/**
 * The class of a window the user has resized, whose maximum size the stylesheet lifts.
 * @type {string}
 */
const RESIZED = "resizable-windows-resized";

/* -------------------------------------------- */

/**
 * Run a callback the first time the resize handle of a window is grabbed.
 * @param {HTMLElement} frame  The outer element of the window.
 * @param {Function} callback  The callback to run.
 */
function onFirstResize(frame, callback) {
  const handle = frame.querySelector(".window-resize-handle, .window-resizable-handle");
  handle?.addEventListener("pointerdown", callback, { once: true });
}

/* -------------------------------------------- */

/**
 * Lift the maximum size of a window, now and whenever it opens again.
 * @param {ApplicationV2|Application} app  The application which owns the window.
 * @param {HTMLElement} frame              The outer element of the window.
 */
function liftMaximum(app, frame) {
  // Without an explicit size, a window capped below its content would jump to fit it.
  Object.assign(frame.style, { width: `${frame.offsetWidth}px`, height: `${frame.offsetHeight}px` });
  frame.classList.add(RESIZED);
  // Core builds the frame from these classes when the window opens again.
  app.options.classes.push(RESIZED);
}

/* -------------------------------------------- */

/**
 * Wrap ApplicationV2#_configureRenderOptions so every framed window can be resized.
 * @param {Function} original  The core method.
 * @returns {Function}         The wrapped method.
 */
export function wrapConfigureRenderOptions(original) {
  return function (options) {
    if (this.hasFrame) this.options.window.resizable = true;
    return original.call(this, options);
  };
}

/* -------------------------------------------- */

/**
 * Wrap ApplicationV2#_attachFrameListeners so resizing a window lifts its maximum size.
 * @param {Function} original  The core method.
 * @returns {Function}         The wrapped method.
 */
export function wrapAttachFrameListeners(original) {
  return function () {
    original.call(this);
    onFirstResize(this.element, () => liftMaximum(this, this.element));
  };
}

/* -------------------------------------------- */

/**
 * Wrap Application#_renderOuter so every legacy window can be resized, which lifts its maximum size.
 * @param {Function} original  The core method.
 * @returns {Function}         The wrapped method.
 */
export function wrapRenderOuter(original) {
  return async function () {
    this.options.resizable = true;
    const html = await original.call(this);
    const [frame] = html;
    onFirstResize(frame, () => {
      // Core ignores the height a legacy window is given while this option is "auto".
      this.options.height = frame.offsetHeight;
      liftMaximum(this, frame);
    });
    return html;
  };
}
