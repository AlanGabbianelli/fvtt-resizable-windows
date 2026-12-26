import {
  wrapAttachFrameListeners,
  wrapRenderFrame,
  wrapRenderOuter,
  wrapSetPosition,
  wrapUpdateFrame,
} from "./module/resizable-windows.js";

Hooks.once("init", () => {
  const { prototype } = foundry.applications.api.ApplicationV2;
  prototype._renderFrame = wrapRenderFrame(prototype._renderFrame);
  prototype._updateFrame = wrapUpdateFrame(prototype._updateFrame);
  prototype._attachFrameListeners = wrapAttachFrameListeners(prototype._attachFrameListeners);

  const legacy = foundry.appv1.api.Application.prototype;
  legacy._renderOuter = wrapRenderOuter(legacy._renderOuter);
  legacy.setPosition = wrapSetPosition(legacy.setPosition);
});
