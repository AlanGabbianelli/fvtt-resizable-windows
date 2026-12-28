# Resizable Windows

A small Foundry Virtual Tabletop module that lets you resize every window, in
any game system, up to the full size of the Foundry window.

Without it, a window can be resized only when the system or module that opens
it allows it, and never past the maximum size they give it. Foundry also caps
most windows at the height of its own window minus one and a half macro hotbar
heights, so they stop above the hotbar however far their corner is dragged.

## Behavior

- Every window gets the resize handle in its bottom right corner, including
  character sheets, compendiums and adventures that do not have one.
- A window opens at the size its system or module gives it, within its maximum.
- Once you grab its handle, a window has no maximum size but the Foundry window,
  so it can cover the macro hotbar. When Foundry remembers the size of a window
  you closed, it opens again at the size you gave it.
- A window always keeps the minimum size its system or module gives it. A window
  without one can be shrunk down to Foundry's own minimum.

## Installation

In Foundry's Add-on Modules tab, choose `Install Module` and paste the manifest
URL for the version you want.

### Latest Version

To install the latest version, paste this one:

```text
https://github.com/AlanGabbianelli/fvtt-resizable-windows/releases/latest/download/module.json
```

### Specific Version

To install a specific version, paste that version's URL, for example this one
for v0.1.0:

```text
https://github.com/AlanGabbianelli/fvtt-resizable-windows/releases/download/v0.1.0/module.json
```

## Compatibility

Foundry Virtual Tabletop v14, with any game system.
