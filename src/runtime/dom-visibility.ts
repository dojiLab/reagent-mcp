/**
 * Visibility and on-screen position of an element. Read-only: only layout and
 * computed-style reads, never focus, scroll or DOM changes.
 */

import type { DomRect } from "../core/protocol.js";

function hasZeroOpacityChain(el: Element): boolean {
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (getComputedStyle(node).opacity === "0") return true;
  }
  return false;
}

/** Whether the element is rendered and perceivable. */
export function isVisible(el: Element, rect: DOMRect): boolean {
  const zeroSize = rect.width === 0 && rect.height === 0;
  if (zeroSize) return false;
  if (typeof el.checkVisibility === "function") {
    // Pass both option names: Chrome 105-120 only knows checkOpacity /
    // checkVisibilityCSS; newer browsers use opacityProperty / visibilityProperty.
    const options = {
      checkOpacity: true,
      checkVisibilityCSS: true,
      opacityProperty: true,
      visibilityProperty: true,
    } as CheckVisibilityOptions;
    return el.checkVisibility(options);
  }
  // Fallback for browsers without checkVisibility.
  if (el.getClientRects().length === 0) return false; // display:none on self/ancestor
  if (getComputedStyle(el).visibility !== "visible") return false;
  return !hasZeroOpacityChain(el);
}

/** Rounded viewport rect plus whether it intersects the viewport. */
export function elementRect(rect: DOMRect): DomRect {
  const zeroSize = rect.width === 0 && rect.height === 0;
  const inViewport =
    !zeroSize &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth;
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    inViewport,
  };
}
