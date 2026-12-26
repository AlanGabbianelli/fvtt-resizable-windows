/**
 * The class of a window the user has resized, whose maximum size the stylesheet lifts.
 * @type {string}
 */
const RESIZED = "resizable-windows-resized";

/* -------------------------------------------- */

/**
 * Lift the maximum size of a window when its resize handle is grabbed.
 * @param {ApplicationV2|Application} app  The application which owns the window.
 * @param {HTMLElement} frame              The outer element of the window.
 * @param {Function} onGrab                A callback to run before the maximum size is lifted.
 */
function liftMaximumOnGrab(app, frame, onGrab) {
  // The maximum size in the stylesheet applies before core scales the window.
  const applyScale = () => frame.style.setProperty("--resizable-windows-scale", app.position.scale ?? 1);
  applyScale();
  const handle = frame.querySelector(".window-resize-handle, .window-resizable-handle");
  const listener = () => {
    // The size a window shows while core minimizes it is not its own.
    if (app.minimized ?? app._minimized !== false) return;
    applyScale();
    onGrab();
    liftMaximum(app, frame);
  };
  // Core reads the size a window starts from in its own listener, so this one has to run first.
  handle?.addEventListener("pointerdown", listener, { capture: true });
}

/* -------------------------------------------- */

/**
 * Lift the maximum size of a window, now and whenever it opens again.
 * @param {ApplicationV2|Application} app  The application which owns the window.
 * @param {HTMLElement} frame              The outer element of the window.
 */
function liftMaximum(app, frame) {
  const { offsetWidth: width, offsetHeight: height } = frame;
  // Core can store a larger size than a maximum lets the window show. It replaces an automatic one by itself.
  if (app.position.width !== "auto") app.position.width = width;
  if (app.position.height !== "auto") app.position.height = height;
  // Without an explicit size, a window capped below its content would jump to fit it.
  Object.assign(frame.style, { width: `${width}px`, height: `${height}px` });
  // An inline maximum marked !important beats the one in the stylesheet.
  Object.assign(frame.style, { maxWidth: "", maxHeight: "" });
  frame.classList.add(RESIZED);
  // Core builds the frame from these classes when the window opens again.
  if (!app.options.classes.includes(RESIZED)) app.options.classes.push(RESIZED);
}

/* -------------------------------------------- */

/**
 * Wrap ApplicationV2#_renderFrame so every framed window has a resize handle.
 * @param {Function} original  The core method.
 * @returns {Function}         The wrapped method.
 */
export function wrapRenderFrame(original) {
  return function (options) {
    const { window } = this.options;
    const { resizable } = window;
    window.resizable = true;
    try {
      // Core reads the option before it awaits anything.
      return original.call(this, options);
    } finally {
      // Core does not fit a resizable window to its content, so the option stays off until the user resizes it.
      window.resizable = resizable;
    }
  };
}

/* -------------------------------------------- */

/**
 * Wrap ApplicationV2#_updateFrame so core never hides the resize handle because of the window's options.
 * @param {Function} original  The core method.
 * @returns {Function}         The wrapped method.
 */
export function wrapUpdateFrame(original) {
  return function (options) {
    if (options.window) options.window.resizable = true;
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
    liftMaximumOnGrab(this, this.element, () => {
      this.options.window.resizable = true;
    });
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
    this.options.resizable ||= true;
    const html = await original.call(this);
    const [frame] = html;
    liftMaximumOnGrab(this, frame, () => {
      // Core ignores the height a legacy window is given while this option is "auto".
      this.options.height = frame.offsetHeight;
    });
    return html;
  };
}

/* -------------------------------------------- */

/**
 * Wrap Application#setPosition so a legacy window the user has resized can have any size, however often it renders.
 * @param {Function} original  The core method.
 * @returns {Function}         The wrapped method.
 */
export function wrapSetPosition(original) {
  return function (position) {
    // Core cannot compute the size of a legacy window which has an inline maximum.
    if (this.options.classes.includes(RESIZED)) this.element.css({ maxWidth: "", maxHeight: "" });
    return original.call(this, position);
  };
}
