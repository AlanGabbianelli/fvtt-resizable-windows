import {
  wrapAttachFrameListeners,
  wrapConfigureRenderOptions,
  wrapRenderOuter,
} from "./module/resizable-windows.js";

Hooks.once("init", () => {
  const { prototype } = foundry.applications.api.ApplicationV2;
  prototype._configureRenderOptions = wrapConfigureRenderOptions(prototype._configureRenderOptions);
  prototype._attachFrameListeners = wrapAttachFrameListeners(prototype._attachFrameListeners);

  const legacy = foundry.appv1.api.Application.prototype;
  legacy._renderOuter = wrapRenderOuter(legacy._renderOuter);
});
