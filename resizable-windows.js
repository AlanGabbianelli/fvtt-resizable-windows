import {
  clearInlineMaximum,
  wrapAttachFrameListeners,
  wrapRenderFrame,
  wrapRenderOuter,
  wrapSetPosition,
  wrapUpdateFrame,
  wrapUpdatePosition,
} from "./module/resizable-windows.js";

Hooks.once("init", () => {
  const { prototype } = foundry.applications.api.ApplicationV2;
  prototype._renderFrame = wrapRenderFrame(prototype._renderFrame);
  prototype._updateFrame = wrapUpdateFrame(prototype._updateFrame);
  prototype._attachFrameListeners = wrapAttachFrameListeners(prototype._attachFrameListeners);
  prototype._updatePosition = wrapUpdatePosition(prototype._updatePosition);

  const legacy = foundry.appv1.api.Application.prototype;
  legacy._renderOuter = wrapRenderOuter(legacy._renderOuter);
  legacy.setPosition = wrapSetPosition(legacy.setPosition);
});

Hooks.on("renderApplicationV2", clearInlineMaximum);
