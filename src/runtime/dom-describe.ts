/**
 * Description of one DOM element, shared by get_dom_elements and the a11y
 * audit. Applies the strict-mode rules from ./dom-sanitize.
 *
 * describeElement does not load axe-core nor use the axe queue: the caller
 * passes an axe instance with its virtual tree already set up (axe.setup), or
 * null, in which case role and accessibleName are omitted.
 */

import type { DomElementInfo } from "../core/protocol.js";
import type { Axe } from "./axe-support.js";
import { reactComponentName } from "./dom-react.js";
import {
  maskValues,
  protectedValues,
  readAttributes,
  readControlState,
  readText,
} from "./dom-sanitize.js";
import { elementRect, isVisible } from "./dom-visibility.js";

export interface DescribeOptions {
  strictMode: boolean;
  /** Max text length (adapters.dom.maxText; adapters.a11y.maxText in the audit). */
  maxText: number;
}

/** Ancestors shown in `path`, nearest first. */
export const MAX_PATH_DEPTH = 5;
const MAX_PATH_CLASSES = 2;

function pathSegment(el: Element): string {
  let segment = el.localName;
  if (el.id) segment += `#${el.id}`;
  const classes = Array.from(el.classList).slice(0, MAX_PATH_CLASSES);
  if (classes.length) segment += `.${classes.join(".")}`;
  return segment;
}

/** "div#app > form.login > button": up to 5 ancestors below body, then the element. */
function elementPath(el: Element): string {
  const segments = [pathSegment(el)];
  let parent = el.parentElement;
  let depth = 0;
  while (parent && parent.localName !== "body" && parent.localName !== "html") {
    if (depth === MAX_PATH_DEPTH) {
      return `… > ${segments.join(" > ")}`;
    }
    segments.unshift(pathSegment(parent));
    parent = parent.parentElement;
    depth++;
  }
  return segments.join(" > ");
}

function accessibility(
  el: Element,
  strictMode: boolean,
  axe: Axe | null
): { role?: string; accessibleName?: string } {
  if (!axe) return {};
  const out: { role?: string; accessibleName?: string } = {};
  try {
    out.role = axe.commons.aria.getRole(el) ?? undefined;
  } catch {
    // Best effort.
  }
  try {
    const name = axe.commons.text.accessibleText(el);
    if (name) out.accessibleName = maskValues(name, protectedValues(el, strictMode));
  } catch {
    // Best effort.
  }
  return out;
}

export function describeElement(
  el: Element,
  options: DescribeOptions,
  axe: Axe | null
): DomElementInfo {
  const { strictMode, maxText } = options;
  const box = el.getBoundingClientRect();
  const { text, truncated } = readText(el, strictMode, maxText);
  const { role, accessibleName } = accessibility(el, strictMode, axe);
  const disabled =
    el.matches(":disabled") || el.getAttribute("aria-disabled") === "true";

  const info: DomElementInfo = {
    tag: el.localName,
    classes: Array.from(el.classList),
    path: elementPath(el),
    attributes: readAttributes(el, strictMode, maxText),
    text,
    textTruncated: truncated,
    childElementCount: el.childElementCount,
    state: {
      visible: isVisible(el, box),
      disabled,
      focused: el.ownerDocument.activeElement === el,
      ...readControlState(el, strictMode, maxText),
    },
    rect: elementRect(box),
  };
  if (el.id) info.id = el.id;
  const component = reactComponentName(el);
  if (component) info.component = component;
  if (role) info.role = role;
  if (accessibleName) info.accessibleName = accessibleName;
  return info;
}
