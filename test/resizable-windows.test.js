import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  wrapAttachFrameListeners,
  wrapConfigureRenderOptions,
  wrapRenderOuter,
} from "../module/resizable-windows.js";

const RESIZED = "resizable-windows-resized";

const buildFrame = (handle) => ({
  classList: new Set(),
  style: {},
  offsetWidth: 600,
  offsetHeight: 800,
  querySelector: () => handle,
});

describe("wrapConfigureRenderOptions", () => {
  const configureRenderOptions = function (options) {
    options.window = { resizable: this.options.window.resizable };
  };

  it("makes a framed window resizable before core reads the option, even if its author did not allow it", () => {
    const app = { hasFrame: true, options: { window: { resizable: false } } };
    const options = {};

    wrapConfigureRenderOptions(configureRenderOptions).call(app, options);

    assert.equal(options.window.resizable, true);
  });

  it("leaves a frameless application alone, because core stops fitting resizable ones to their content", () => {
    const app = { hasFrame: false, options: { window: { resizable: false } } };
    const options = {};

    wrapConfigureRenderOptions(configureRenderOptions).call(app, options);

    assert.equal(options.window.resizable, false);
  });
});

describe("wrapAttachFrameListeners", () => {
  const attachTo = (frame) => {
    const app = { options: { classes: ["sheet"] } };
    const attachFrameListeners = function () {
      this.element = frame;
    };
    wrapAttachFrameListeners(attachFrameListeners).call(app);
    return app;
  };

  it("keeps the maximum size of a window until its handle is grabbed", () => {
    const frame = buildFrame(new EventTarget());

    const app = attachTo(frame);

    assert.equal(frame.classList.has(RESIZED), false);
    assert.deepEqual(app.options.classes, ["sheet"]);
  });

  it("lifts the maximum size of a window when its handle is grabbed", () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle);
    attachTo(frame);

    handle.dispatchEvent(new Event("pointerdown"));

    assert.equal(frame.classList.has(RESIZED), true);
  });

  it("remembers a resized window, so core gives it the size it had when it opens again", () => {
    const handle = new EventTarget();
    const app = attachTo(buildFrame(handle));

    handle.dispatchEvent(new Event("pointerdown"));

    assert.deepEqual(app.options.classes, ["sheet", RESIZED]);
  });

  it("holds a window at its current size when its handle is grabbed, so it does not jump to fit its content", () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle);
    attachTo(frame);

    handle.dispatchEvent(new Event("pointerdown"));

    assert.deepEqual(frame.style, { width: "600px", height: "800px" });
  });

  it("leaves an application without a handle alone", () => {
    assert.doesNotThrow(() => attachTo(buildFrame(null)));
  });
});

describe("wrapRenderOuter", () => {
  it("makes a legacy window resizable before core builds its frame, even if its author did not allow it", async () => {
    let resizableWhenFrameBuilt;
    const renderOuter = async function () {
      resizableWhenFrameBuilt = this.options.resizable;
      return [buildFrame(new EventTarget())];
    };
    const app = { options: { resizable: false, classes: [] } };

    await wrapRenderOuter(renderOuter).call(app);

    assert.equal(resizableWhenFrameBuilt, true);
  });

  it("lifts the maximum size of a legacy window when its handle is grabbed", async () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle);
    const app = { options: { resizable: false, classes: [] } };

    await wrapRenderOuter(async () => [frame]).call(app);
    handle.dispatchEvent(new Event("pointerdown"));

    assert.equal(frame.classList.has(RESIZED), true);
  });

  it("fixes an automatic height when a legacy handle is grabbed, because core never changes one", async () => {
    const handle = new EventTarget();
    const app = { options: { resizable: false, classes: [], height: "auto" } };

    await wrapRenderOuter(async () => [buildFrame(handle)]).call(app);
    handle.dispatchEvent(new Event("pointerdown"));

    assert.equal(app.options.height, 800);
  });

  it("gives core back the frame it built", async () => {
    const html = [buildFrame(new EventTarget())];
    const app = { options: { resizable: false, classes: [] } };

    assert.equal(await wrapRenderOuter(async () => html).call(app), html);
  });
});
