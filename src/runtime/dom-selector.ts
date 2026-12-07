/**
 * Own CSS selector for an element, used by the a11y audit instead of
 * axe-core's `target` (which may embed attribute values). It only uses ids,
 * tag names and positions, so it never carries page data beyond what
 * get_dom_elements already returns, and it can be passed back to
 * get_dom_elements to inspect the element.
 */

/**
 * Ids used as "#id" must be plain identifiers: CSS.escape would turn ids such
 * as "items[0].name" into "#items\\[0\\]\\.name", which get_dom_elements
 * refuses (it rejects any "[" it cannot parse). Other ids fall back to the
 * :nth-of-type path.
 */
const PLAIN_ID = /^[A-Za-z_][\w-]*$/;

function uniqueIdSelector(el: Element): string | null {
  if (!el.id || !PLAIN_ID.test(el.id)) return null;
  const selector = `#${el.id}`;
  return el.ownerDocument.querySelectorAll(selector).length === 1 ? selector : null;
}

function nthOfType(el: Element): string {
  let n = 1;
  for (let sib = el.previousElementSibling; sib; sib = sib.previousElementSibling) {
    if (sib.localName === el.localName) n++;
  }
  return `${CSS.escape(el.localName)}:nth-of-type(${n})`;
}

/** Path of :nth-of-type segments from the root element down to `el`. */
function fullPath(el: Element): string {
  const segments: string[] = [];
  for (let node: Element | null = el; node; node = node.parentElement) {
    segments.unshift(node.parentElement ? nthOfType(node) : CSS.escape(node.localName));
  }
  return segments.join(" > ");
}

/**
 * "#id" when the id is unique; otherwise :nth-of-type segments up to the
 * nearest ancestor with a unique id (or body). Falls back to the full path
 * from <html> if the short form does not resolve to `el`.
 */
export function buildSelector(el: Element): string {
  const own = uniqueIdSelector(el);
  if (own) return own;

  const segments = [nthOfType(el)];
  let parent = el.parentElement;
  while (parent) {
    const anchor = uniqueIdSelector(parent);
    if (anchor) {
      segments.unshift(anchor);
      break;
    }
    if (parent.localName === "body") {
      segments.unshift("body");
      break;
    }
    segments.unshift(nthOfType(parent));
    parent = parent.parentElement;
  }
  const selector = segments.join(" > ");
  return el.ownerDocument.querySelector(selector) === el ? selector : fullPath(el);
}
