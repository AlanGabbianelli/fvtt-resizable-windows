import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  wrapAttachFrameListeners,
  wrapRenderFrame,
  wrapRenderOuter,
  wrapSetPosition,
  wrapUpdateFrame,
  wrapUpdatePosition,
} from "../module/resizable-windows.js";

const RESIZED = "resizable-windows-resized";
const SCALE = "--resizable-windows-scale";
const RENDER_STATES = { CLOSING: -2, RENDERED: 2 };

const buildFrame = (handle, selector) => ({
  classList: new Set(),
  style: {
    setProperty(name, value) {
      this[name] = value;
    },
  },
  offsetWidth: 600,
  offsetHeight: 800,
  querySelector: (selectors) => (selectors.split(", ").includes(selector) ? handle : null),
});

const sizeOf = ({ style }) => ({ width: style.width, height: style.height });

const grab = (handle) => handle.dispatchEvent(new Event("pointerdown"));

/** A handle whose listeners run in the order browsers call them, which the EventTarget of Node does not follow. */
const buildOrderedHandle = () => {
  const listeners = { capture: [], bubble: [] };
  return {
    addEventListener: (_type, callback, options) => listeners[options?.capture ? "capture" : "bubble"].push(callback),
    dispatchEvent: () => {
      for (const listener of [...listeners.capture, ...listeners.bubble]) listener();
    },
  };
};

describe("wrapRenderFrame", () => {
  const renderFrame = async function (options) {
    options.resizable = this.options.window.resizable;
    return "frame";
  };

  it("has core build a resize handle, even if the window's author did not allow it", async () => {
    const options = {};

    await wrapRenderFrame(renderFrame).call({ options: { window: { resizable: false } } }, options);

    assert.equal(options.resizable, true);
  });

  it("leaves the author's option as it was, because core treats resizable windows differently", () => {
    const app = { options: { window: { resizable: false } } };

    wrapRenderFrame(renderFrame).call(app, {});

    assert.equal(app.options.window.resizable, false);
  });

  it("gives core back the frame it built", async () => {
    assert.equal(await wrapRenderFrame(renderFrame).call({ options: { window: {} } }, {}), "frame");
  });
});

describe("wrapUpdateFrame", () => {
  const updateFrame = (options) => options;

  it("has core show the resize handle, even if the window's author did not allow it", () => {
    assert.deepEqual(wrapUpdateFrame(updateFrame)({ window: { title: "Actor", resizable: false } }), {
      window: { title: "Actor", resizable: true },
    });
  });

  it("leaves an update which does not concern the frame alone", () => {
    assert.deepEqual(wrapUpdateFrame(updateFrame)({ parts: ["form"] }), { parts: ["form"] });
  });
});

describe("wrapAttachFrameListeners", () => {
  const buildApp = () => ({
    options: { classes: ["sheet"], window: { resizable: false } },
    position: { width: 900, height: "auto", scale: 1 },
    minimized: false,
    state: RENDER_STATES.RENDERED,
    constructor: { RENDER_STATES },
  });
  const attachTo = (frame, app = buildApp()) => {
    const attachFrameListeners = function () {
      this.element = frame;
      const start = () => {
        this.start = { ...this.position };
      };
      frame.querySelector(".window-resize-handle")?.addEventListener("pointerdown", start);
    };
    wrapAttachFrameListeners(attachFrameListeners).call(app);
    return app;
  };

  it("changes nothing until the handle is grabbed", () => {
    const frame = buildFrame(new EventTarget(), ".window-resize-handle");

    const app = attachTo(frame);

    assert.equal(frame.classList.has(RESIZED), false);
    assert.deepEqual(sizeOf(frame), { width: undefined, height: undefined });
    assert.deepEqual([app.options, app.position], [buildApp().options, buildApp().position]);
  });

  it("lifts the maximum size of a window when its handle is grabbed", () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle, ".window-resize-handle");
    attachTo(frame);

    grab(handle);

    assert.equal(frame.classList.has(RESIZED), true);
  });

  it("has core treat a window as resizable once its handle is grabbed, so core stops fitting it to its content", () => {
    const handle = new EventTarget();
    const app = attachTo(buildFrame(handle, ".window-resize-handle"));

    grab(handle);

    assert.equal(app.options.window.resizable, true);
  });

  it("remembers a resized window, so core gives it the size it had when it opens again", () => {
    const handle = new EventTarget();
    const app = attachTo(buildFrame(handle, ".window-resize-handle"));

    grab(handle);

    assert.deepEqual(app.options.classes, ["sheet", RESIZED]);
  });

  it("remembers a resized window only once, however many times it opens", () => {
    const handle = new EventTarget();
    const app = attachTo(buildFrame(handle, ".window-resize-handle"));
    grab(handle);

    attachTo(buildFrame(handle, ".window-resize-handle"), app);
    grab(handle);

    assert.deepEqual(app.options.classes, ["sheet", RESIZED]);
  });

  it("holds a window at its current size when its handle is grabbed, so it does not jump to fit its content", () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle, ".window-resize-handle");
    attachTo(frame);

    grab(handle);

    assert.deepEqual(sizeOf(frame), { width: "600px", height: "800px" });
  });

  it("clears an inline maximum size when a handle is grabbed, because an !important one beats the stylesheet", () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle, ".window-resize-handle");
    Object.assign(frame.style, { maxWidth: "500px", maxHeight: "400px" });
    attachTo(frame);

    grab(handle);

    assert.deepEqual([frame.style.maxWidth, frame.style.maxHeight], ["", ""]);
  });

  it("has core start from the size a window shows, and leaves an automatic one for core to replace", () => {
    const handle = buildOrderedHandle();
    const app = attachTo(buildFrame(handle, ".window-resize-handle"));

    grab(handle);

    assert.deepEqual(app.start, { width: 600, height: "auto", scale: 1 });
  });

  it("tells the stylesheet the scale a window has when its handle is grabbed", () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle, ".window-resize-handle");
    attachTo(frame, { ...buildApp(), position: { scale: 0.8 } });

    grab(handle);

    assert.equal(frame.style[SCALE], 0.8);
  });

  it("lifts the maximum size with any mouse button, because core resizes a window with any of them", () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle, ".window-resize-handle");
    attachTo(frame);

    handle.dispatchEvent(Object.assign(new Event("pointerdown"), { button: 2 }));

    assert.equal(frame.classList.has(RESIZED), true);
  });

  it("leaves a window alone while core minimizes it, because the size it shows is not its own", () => {
    const handle = new EventTarget();
    const app = attachTo(buildFrame(handle, ".window-resize-handle"), { ...buildApp(), minimized: true });

    grab(handle);

    assert.deepEqual([app.options, app.position], [buildApp().options, buildApp().position]);
  });

  it("leaves a window alone while core closes it, so it opens again at its own size", () => {
    const handle = new EventTarget();
    const app = attachTo(buildFrame(handle, ".window-resize-handle"), { ...buildApp(), state: RENDER_STATES.CLOSING });

    grab(handle);

    assert.deepEqual([app.options, app.position], [buildApp().options, buildApp().position]);
  });

  it("leaves an application without a handle alone", () => {
    assert.doesNotThrow(() => attachTo(buildFrame(null)));
  });
});

describe("wrapUpdatePosition", () => {
  const updatePosition = function (position) {
    return { ...position, scaleInStylesheet: this.element?.style[SCALE] };
  };
  const buildApp = (classes) => ({ options: { classes }, element: buildFrame() });

  it("tells the stylesheet the scale of a resized window before core reads its maximum size", () => {
    const position = wrapUpdatePosition(updatePosition).call(buildApp([RESIZED]), { width: 600, scale: 0.8 });

    assert.deepEqual(position, { width: 600, scale: 0.8, scaleInStylesheet: 0.8 });
  });

  it("treats a resized window without a scale as one at full size", () => {
    assert.equal(wrapUpdatePosition(updatePosition).call(buildApp([RESIZED]), {}).scaleInStylesheet, 1);
  });

  it("leaves a window the user has not resized alone", () => {
    const position = wrapUpdatePosition(updatePosition).call(buildApp(["sheet"]), { scale: 0.8 });

    assert.equal(position.scaleInStylesheet, undefined);
  });

  it("gives core the position of a resized window which is not open", () => {
    const app = { options: { classes: [RESIZED] } };

    assert.equal(wrapUpdatePosition(updatePosition).call(app, { width: 600 }).width, 600);
  });
});

describe("wrapRenderOuter", () => {
  const buildApp = (options) => ({
    options: { resizable: false, classes: [], height: "auto", ...options },
    position: { width: 900, height: 950, scale: null },
    _minimized: false,
    closing: false,
  });
  const open = async (handle, app = buildApp()) => {
    const frame = buildFrame(handle, ".window-resizable-handle");
    const renderOuter = async function () {
      this.resizableWhenFrameBuilt = this.options.resizable;
      handle.addEventListener("pointerdown", () => {
        this.start = { ...this.position };
      });
      return [frame];
    };
    await wrapRenderOuter(renderOuter).call(app);
    return { app, frame };
  };

  it("makes a legacy window resizable before core builds its frame, even if its author did not allow it", async () => {
    const { app } = await open(new EventTarget());

    assert.equal(app.resizableWhenFrameBuilt, true);
  });

  it("keeps the settings an author gave the handle of a legacy window", async () => {
    const { app } = await open(new EventTarget(), buildApp({ resizable: { rtl: true } }));

    assert.deepEqual(app.resizableWhenFrameBuilt, { rtl: true });
  });

  it("leaves the size of a legacy window alone until its handle is grabbed", async () => {
    const { app, frame } = await open(new EventTarget());

    assert.equal(frame.classList.has(RESIZED), false);
    assert.equal(app.options.height, "auto");
    assert.deepEqual(app.position, { width: 900, height: 950, scale: null });
  });

  it("lifts the maximum size of a legacy window when its handle is grabbed", async () => {
    const handle = new EventTarget();
    const { frame } = await open(handle);

    grab(handle);

    assert.equal(frame.classList.has(RESIZED), true);
  });

  it("has core start from the size a legacy window shows, not from a stored one its maximum hides", async () => {
    const handle = buildOrderedHandle();
    const { app } = await open(handle);

    grab(handle);

    assert.deepEqual(app.start, { width: 600, height: 800, scale: null });
  });

  it("leaves a legacy window alone while core closes it, so it opens again at its own size", async () => {
    const handle = new EventTarget();
    const { app } = await open(handle, { ...buildApp(), closing: true });

    grab(handle);

    assert.deepEqual([app.options.height, app.position.height], ["auto", 950]);
  });

  it("treats a legacy window without a scale as one at full size", async () => {
    const handle = new EventTarget();
    const { frame } = await open(handle);

    grab(handle);

    assert.equal(frame.style[SCALE], 1);
  });

  it("fixes an automatic height when a legacy handle is grabbed, because core never changes one", async () => {
    const handle = new EventTarget();
    const { app } = await open(handle);

    grab(handle);

    assert.equal(app.options.height, 800);
  });

  it("leaves a legacy window alone while core minimizes it, and lifts its maximum size the next time", async () => {
    const handle = new EventTarget();
    const { app, frame } = await open(handle, { ...buildApp(), _minimized: null });

    grab(handle);
    assert.deepEqual([app.options.height, app.position.height], ["auto", 950]);

    app._minimized = false;
    grab(handle);
    assert.equal(frame.classList.has(RESIZED), true);
  });

  it("gives core back the frame it built", async () => {
    const html = [buildFrame(new EventTarget(), ".window-resizable-handle")];

    assert.equal(await wrapRenderOuter(async () => html).call(buildApp()), html);
  });
});

describe("wrapSetPosition", () => {
  const setPosition = function (position) {
    return { ...position, styleReadByCore: { ...this.style } };
  };
  const buildApp = (classes, scale = null) => {
    const style = { maxWidth: "500px", maxHeight: "400px" };
    const element = { css: (styles) => Object.assign(style, styles) };
    return { options: { classes }, position: { scale }, element, style };
  };

  it("clears the inline maximum size of a resized legacy window before core reads it", () => {
    const { styleReadByCore } = wrapSetPosition(setPosition).call(buildApp(["sheet", RESIZED]));

    assert.deepEqual([styleReadByCore.maxWidth, styleReadByCore.maxHeight], ["", ""]);
  });

  it("leaves a legacy window the user has not resized alone", () => {
    const { styleReadByCore } = wrapSetPosition(setPosition).call(buildApp(["sheet"], 0.8));

    assert.deepEqual(styleReadByCore, { maxWidth: "500px", maxHeight: "400px" });
  });

  it("tells the stylesheet the scale a resized legacy window is given", () => {
    const { styleReadByCore } = wrapSetPosition(setPosition).call(buildApp([RESIZED], 1), { scale: 0.5 });

    assert.equal(styleReadByCore[SCALE], 0.5);
  });

  it("keeps the scale of a resized legacy window which is only moved", () => {
    const { styleReadByCore } = wrapSetPosition(setPosition).call(buildApp([RESIZED], 0.8), { left: 100 });

    assert.equal(styleReadByCore[SCALE], 0.8);
  });

  it("treats a resized legacy window without a scale as one at full size", () => {
    const { styleReadByCore } = wrapSetPosition(setPosition).call(buildApp([RESIZED]));

    assert.equal(styleReadByCore[SCALE], 1);
  });

  it("gives core the position it was asked for, and returns the one core set", () => {
    assert.equal(wrapSetPosition(setPosition).call(buildApp([]), { width: 600 }).width, 600);
  });
});

describe("the module script", () => {
  it("wraps the core methods when Foundry starts", async () => {
    const newer = ["_renderFrame", "_updateFrame", "_attachFrameListeners", "_updatePosition"];
    const legacy = ["_renderOuter", "setPosition"];
    const core = () => {};
    const build = (methods) => ({ prototype: Object.fromEntries(methods.map((method) => [method, core])) });
    const ApplicationV2 = build(newer);
    const Application = build(legacy);
    globalThis.foundry = { applications: { api: { ApplicationV2 } }, appv1: { api: { Application } } };
    globalThis.Hooks = { once: (hook, callback) => hook === "init" && callback() };

    await import("../resizable-windows.js");

    for (const method of newer) assert.notEqual(ApplicationV2.prototype[method], core, method);
    for (const method of legacy) assert.notEqual(Application.prototype[method], core, method);
  });
});
