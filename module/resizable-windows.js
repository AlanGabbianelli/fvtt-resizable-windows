/**
 * The class of a window the user has resized, whose maximum size the stylesheet lifts.
 * @type {string}
 */
const RESIZED = "resizable-windows-resized";

/**
 * Windows this module made resizable, which the user has not resized yet.
 * @type {WeakSet<ApplicationV2>}
 */
const fitted = new WeakSet();

/* -------------------------------------------- */

/**
 * Run a callback the first time the resize handle of a window is grabbed.
 * @param {HTMLElement} frame  The outer element of the window.
 * @param {Function} callback  The callback to run.
 */
function onFirstResize(frame, callback) {
  const handle = frame.querySelector(".window-resize-handle, .window-resizable-handle");
  // Core reads the size a legacy window starts from in its own listener, so this one has to run first.
  handle?.addEventListener("pointerdown", callback, { once: true, capture: true });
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
  fitted.delete(app);
  frame.classList.add(RESIZED);
  // Core builds the frame from these classes when the window opens again.
  if (!app.options.classes.includes(RESIZED)) app.options.classes.push(RESIZED);
}

/* -------------------------------------------- */

/**
 * Wrap ApplicationV2#_configureRenderOptions so every framed window can be resized.
 * @param {Function} original  The core method.
 * @returns {Function}         The wrapped method.
 */
export function wrapConfigureRenderOptions(original) {
  return function (options) {
    const { window } = this.options;
    if (this.hasFrame && !window.resizable) {
      fitted.add(this);
      window.resizable = true;
    }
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
 * Wrap ApplicationV2#_refit so core still fits a window to its content until the user resizes it.
 * @param {Function} original  The core method.
 * @returns {Function}         The wrapped method.
 */
export function wrapRefit(original) {
  return function (position) {
    if (!fitted.has(this)) return original.call(this, position);
    // Core never fits a resizable window.
    this.options.window.resizable = false;
    try {
      original.call(this, position);
    } finally {
      this.options.window.resizable = true;
    }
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
      // Core stores a size which ignores the maximum a stylesheet gives a legacy window.
      Object.assign(this.position, { width: frame.offsetWidth, height: frame.offsetHeight });
      liftMaximum(this, frame);
      // Core holds a legacy window to its inline maximum, whatever the stylesheet says.
      Object.assign(frame.style, { maxWidth: "", maxHeight: "" });
    });
    return html;
  };
}
