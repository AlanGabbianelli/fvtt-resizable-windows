import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  wrapAttachFrameListeners,
  wrapConfigureRenderOptions,
  wrapRefit,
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
  const attachTo = (frame, app = { options: { classes: ["sheet"] } }) => {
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

  it("remembers a resized window only once, however many times it opens", () => {
    const handle = new EventTarget();
    const app = attachTo(buildFrame(handle));
    handle.dispatchEvent(new Event("pointerdown"));

    attachTo(buildFrame(handle), app);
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

describe("wrapRefit", () => {
  const open = (resizable, handle) => {
    const app = { hasFrame: true, options: { window: { resizable }, classes: [] } };
    wrapConfigureRenderOptions(() => {}).call(app, {});
    wrapAttachFrameListeners(function () {
      this.element = buildFrame(handle);
    }).call(app);
    return app;
  };
  const positionsFittedByCore = (app) => {
    const positions = [];
    const refit = function (position) {
      if (!this.options.window.resizable) positions.push(position);
    };
    wrapRefit(refit).call(app, { left: 0 });
    return positions;
  };

  it("lets core fit a window to its content, as it would without the module", () => {
    const app = open(false, new EventTarget());

    assert.deepEqual(positionsFittedByCore(app), [{ left: 0 }]);
  });

  it("leaves the window resizable afterwards", () => {
    const app = open(false, new EventTarget());

    positionsFittedByCore(app);

    assert.equal(app.options.window.resizable, true);
  });

  it("leaves the window resizable even if core fails to fit it", () => {
    const app = open(false, new EventTarget());
    const refit = () => {
      throw new Error("No parent element");
    };

    assert.throws(() => wrapRefit(refit).call(app), { message: "No parent element" });

    assert.equal(app.options.window.resizable, true);
  });

  it("keeps the size the user gave a window", () => {
    const handle = new EventTarget();
    const app = open(false, handle);

    handle.dispatchEvent(new Event("pointerdown"));

    assert.deepEqual(positionsFittedByCore(app), []);
  });

  it("does not fit a window its author made resizable, because core never does", () => {
    const app = open(true, new EventTarget());

    assert.deepEqual(positionsFittedByCore(app), []);
  });
});

describe("wrapRenderOuter", () => {
  it("makes a legacy window resizable before core builds its frame, even if its author did not allow it", async () => {
    let resizableWhenFrameBuilt;
    const renderOuter = async function () {
      resizableWhenFrameBuilt = this.options.resizable;
      return [buildFrame(new EventTarget())];
    };
    const app = { options: { resizable: false, classes: [] }, position: {} };

    await wrapRenderOuter(renderOuter).call(app);

    assert.equal(resizableWhenFrameBuilt, true);
  });

  it("lifts the maximum size of a legacy window when its handle is grabbed", async () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle);
    const app = { options: { resizable: false, classes: [] }, position: {} };

    await wrapRenderOuter(async () => [frame]).call(app);
    handle.dispatchEvent(new Event("pointerdown"));

    assert.equal(frame.classList.has(RESIZED), true);
  });

  it("clears a legacy window's inline maximum size when its handle is grabbed, because core obeys it", async () => {
    const handle = new EventTarget();
    const frame = buildFrame(handle);
    Object.assign(frame.style, { maxWidth: "500px", maxHeight: "400px" });
    const app = { options: { resizable: false, classes: [] }, position: {} };

    await wrapRenderOuter(async () => [frame]).call(app);
    handle.dispatchEvent(new Event("pointerdown"));

    assert.deepEqual([frame.style.maxWidth, frame.style.maxHeight], ["", ""]);
  });

  it("has core resize a legacy window from the size it shows, not from a stored one its maximum hides", async () => {
    const listeners = { capture: [], bubble: [] };
    const handle = {
      addEventListener: (_type, callback, options) => listeners[options?.capture ? "capture" : "bubble"].push(callback),
    };
    const app = { options: { resizable: false, classes: [] }, position: { width: 900, height: 950 } };
    let start;
    const renderOuter = async () => {
      handle.addEventListener("pointerdown", () => {
        start = { ...app.position };
      });
      return [buildFrame(handle)];
    };

    await wrapRenderOuter(renderOuter).call(app);
    // Browsers call the capture listeners first, but the EventTarget of Node does not.
    for (const listener of [...listeners.capture, ...listeners.bubble]) listener();

    assert.deepEqual(start, { width: 600, height: 800 });
  });

  it("fixes an automatic height when a legacy handle is grabbed, because core never changes one", async () => {
    const handle = new EventTarget();
    const app = { options: { resizable: false, classes: [], height: "auto" }, position: {} };

    await wrapRenderOuter(async () => [buildFrame(handle)]).call(app);
    handle.dispatchEvent(new Event("pointerdown"));

    assert.equal(app.options.height, 800);
  });

  it("gives core back the frame it built", async () => {
    const html = [buildFrame(new EventTarget())];
    const app = { options: { resizable: false, classes: [] }, position: {} };

    assert.equal(await wrapRenderOuter(async () => html).call(app), html);
  });
});
