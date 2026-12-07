/**
 * What a DOM element description may contain, per strict mode.
 *
 * Strict mode protects what the user types freely (text inputs, textarea,
 * contenteditable), attributes outside a fixed safe list, URL query strings
 * and fragments, and the content of script/style/noscript. Choices among
 * options defined by the app (select, option, checkbox, radio) are not
 * protected. Password values are never returned, in any mode.
 *
 * Every function here only reads the DOM.
 */

/** Attributes returned in strict mode (plus every aria-*). */
export const SAFE_ATTRIBUTES: ReadonlySet<string> = new Set([
  "id", "class", "name", "type", "role", "data-testid",
  "alt", "title", "placeholder", "for", "tabindex", "lang",
  "hidden", "disabled", "required", "readonly", "checked", "selected",
  "href", "src", "action", "target", "rel", "style",
]);

const URL_ATTRIBUTES: ReadonlySet<string> = new Set(["href", "src", "action"]);

/** Attributes whose returned value is rewritten in strict mode. */
const REWRITTEN_ATTRIBUTES: ReadonlySet<string> = new Set([...URL_ATTRIBUTES, "style"]);

/** Elements whose content never enters `text` in strict mode. */
const STRICT_EXCLUDED_TAGS: ReadonlySet<string> = new Set([
  "script", "style", "noscript", "textarea",
]);

const BUTTON_INPUT_TYPES: ReadonlySet<string> = new Set([
  "button", "submit", "reset", "image",
]);

export type ControlKind = "choice" | "button" | "password" | "freeText" | "editable";

/** Classify form controls and editable content; null for anything else. */
export function controlKind(el: Element): ControlKind | null {
  if (el instanceof HTMLInputElement) {
    const type = el.type.toLowerCase();
    if (type === "checkbox" || type === "radio") return "choice";
    if (BUTTON_INPUT_TYPES.has(type)) return "button";
    if (type === "password") return "password";
    return "freeText";
  }
  if (el instanceof HTMLTextAreaElement) return "freeText";
  if (el instanceof HTMLSelectElement || el instanceof HTMLOptionElement) return "choice";
  if (el instanceof HTMLElement && el.isContentEditable) return "editable";
  return null;
}

// file: is special too, but cannot carry credentials, so it is left as is.
const SPECIAL_SCHEME = /^(?:https?|wss?|ftp):$/i;

function isSlash(ch: string | undefined): boolean {
  return ch === "/" || ch === "\\";
}

/**
 * Cut a URL at the first "?" or "#" (drops query string and fragment) and
 * drop embedded credentials ("https://user:pass@host" -> "https://host").
 *
 * Follows the WHATWG URL parser so that browser-accepted variants are covered
 * too: tab/newline are removed anywhere and C0/space trimmed at both ends;
 * special schemes accept any number of "/" or "\" (including none) before the
 * authority; relative URLs start an authority with two or more slashes; the
 * userinfo runs up to the last "@" before the path. When a whole authority is
 * userinfo ("https:/u@\a@b"), the following slashes start a new authority,
 * which is stripped too. Single pass: linear in the length of the value.
 */
export function stripUrl(value: string): string {
  let url = value.replace(/[\t\n\r]/g, "").replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "");
  const idx = url.search(/[?#]/);
  if (idx !== -1) url = url.slice(0, idx);

  const scheme = /^[a-z][a-z0-9+.-]*:/i.exec(url);
  const prefix = scheme ? scheme[0] : "";
  // Relative URLs resolve against the page (a special scheme). In special
  // URLs "\\" is a path separator like "/"; in other schemes it is not.
  const special = scheme ? SPECIAL_SCHEME.test(prefix) : true;
  const isSeparator = special ? isSlash : (ch: string | undefined) => ch === "/";
  let out = prefix;
  let i = prefix.length;
  let first = true;
  for (;;) {
    let slashes = "";
    while (isSeparator(url[i])) slashes += url[i++];
    // Where an authority starts: special schemes after any slashes (even
    // none); relative URLs after 2+ slashes; other schemes after "//" only.
    const startsAuthority = scheme
      ? special || (first && slashes === "//")
      : slashes.length >= 2 || (!first && slashes.length > 0);
    out += slashes;
    if (!startsAuthority) break;
    let end = i;
    while (end < url.length && !isSeparator(url[end])) end++;
    const at = url.lastIndexOf("@", end - 1);
    if (at < i) break;
    const host = url.slice(at + 1, end);
    i = at + 1;
    first = false;
    // Only userinfo in this segment: the next slashes may form a new authority.
    if (host === "" && isSeparator(url[end])) continue;
    break;
  }
  return out + url.slice(i);
}

/** CSS identifier code point (after preprocessing): ASCII name chars or non-ASCII. */
function isCssNameChar(ch: string | undefined): boolean {
  return ch !== undefined && (/[\w-]/.test(ch) || ch.charCodeAt(0) >= 0x80);
}

/** Length of a CSS escape starting at s[i] === "\\" (0 if not a valid escape). */
function cssEscapeLength(s: string, i: number): number {
  const next = s[i + 1];
  if (next === undefined || next === "\n") return 0;
  if (!/[0-9a-fA-F]/.test(next)) return 2;
  let j = i + 1;
  while (j < s.length && j < i + 7 && /[0-9a-fA-F]/.test(s[j])) j++;
  if (s[j] === " " || s[j] === "\t" || s[j] === "\n") j++;
  return j - i;
}

/** Read a CSS identifier starting at i; returns its end (i if none). */
function readCssIdent(s: string, i: number): number {
  let j = i;
  for (;;) {
    if (s[j] === "\\") {
      const len = cssEscapeLength(s, j);
      if (!len) return j;
      j += len;
    } else if (isCssNameChar(s[j])) {
      j++;
    } else {
      return j;
    }
  }
}

/** Read a CSS string opened at s[i]; content ends at the quote, a newline or EOF. */
function readCssString(s: string, i: number): { content: string; end: number; closed: boolean } {
  const quote = s[i];
  let j = i + 1;
  while (j < s.length) {
    const ch = s[j];
    if (ch === quote) return { content: s.slice(i + 1, j), end: j + 1, closed: true };
    if (ch === "\n") break;
    j += ch === "\\" ? 2 : 1;
  }
  j = Math.min(j, s.length);
  return { content: s.slice(i + 1, j), end: j, closed: false };
}

/** Read an unquoted url( ... ) body starting after "("; ends at an unescaped ")" or EOF. */
function readCssUrlBody(s: string, i: number): { content: string; end: number; closed: boolean } {
  let j = i;
  while (j < s.length) {
    if (s[j] === ")") return { content: s.slice(i, j), end: j + 1, closed: true };
    j += s[j] === "\\" ? 2 : 1;
  }
  j = Math.min(j, s.length);
  return { content: s.slice(i, j), end: j, closed: false };
}

/**
 * Strip query string, fragment and credentials from every URL in an inline
 * style, in one linear pass of a minimal CSS tokenizer: strings (which covers
 * url("...") and image-set("...")) and unquoted url(...), including escaped
 * function names ("\75 rl(") and strings or url( left open until the end of
 * the value. Comments are dropped. URLs are returned with escapes resolved.
 */
export function sanitizeStyle(style: string): string {
  const s = cssPreprocess(style);
  let out = "";
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "/" && s[i + 1] === "*") {
      const close = s.indexOf("*/", i + 2);
      i = close === -1 ? s.length : close + 2;
      out += " ";
      continue;
    }
    if (ch === '"' || ch === "'") {
      const str = readCssString(s, i);
      out += ch + stripUrl(unescapeCss(str.content)) + (str.closed ? ch : "");
      i = str.end;
      continue;
    }
    const identEnd = readCssIdent(s, i);
    if (identEnd > i) {
      const name = s.slice(i, identEnd);
      if (s[identEnd] === "(" && unescapeCss(name).toLowerCase() === "url") {
        let j = identEnd + 1;
        while (s[j] === " " || s[j] === "\t" || s[j] === "\n") j++;
        out += "url(";
        if (s[j] === '"' || s[j] === "'") {
          i = j; // the string branch handles the quoted URL
          continue;
        }
        const body = readCssUrlBody(s, j);
        out += stripUrl(unescapeCss(body.content).trim()) + (body.closed ? ")" : "");
        i = body.end;
        continue;
      }
      out += name;
      i = identEnd;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function isPasswordInput(el: Element): boolean {
  return el instanceof HTMLInputElement && el.type.toLowerCase() === "password";
}

/** Marker appended to attribute values cut at maxText. */
export const ATTRIBUTE_CUT_MARKER = "…";

/** Attributes allowed for the mode; each value cut at maxText. */
export function readAttributes(
  el: Element,
  strictMode: boolean,
  maxText: number
): Record<string, string> {
  // Null prototype, so an attribute named "__proto__" cannot change this
  // object's prototype. (applyLimits later copies into a plain object, where
  // such a key is dropped: harmless, it is never a protected attribute.)
  const out: Record<string, string> = Object.create(null);
  const set = (name: string, value: string) => {
    out[name] = value.length > maxText ? value.slice(0, maxText) + ATTRIBUTE_CUT_MARKER : value;
  };
  const password = isPasswordInput(el);
  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase();
    // Password value never leaves the page, in any mode.
    if (password && name === "value") continue;
    if (!strictMode) {
      set(attr.name, attr.value);
      continue;
    }
    if (!isSafeAttribute(name)) continue;
    if (URL_ATTRIBUTES.has(name)) {
      set(attr.name, stripUrl(attr.value));
    } else if (name === "style") {
      set(attr.name, sanitizeStyle(attr.value));
    } else {
      set(attr.name, attr.value);
    }
  }
  return out;
}

function isSafeAttribute(name: string): boolean {
  return SAFE_ATTRIBUTES.has(name) || name.startsWith("aria-");
}

/**
 * CSS input preprocessing (CSS Syntax 3, section 3.3): CRLF, CR and FF become
 * LF and NUL becomes U+FFFD. The browser does this before tokenizing, so the
 * scan below must see the same text.
 */
function cssPreprocess(selector: string): string {
  return selector.replace(/\r\n|\r|\f/g, "\n").replace(/\0/g, "\uFFFD");
}

/** Resolve CSS escapes ("v\61 lue" -> "value"). */
function unescapeCss(raw: string): string {
  return raw
    .replace(/\\([0-9a-fA-F]{1,6})[ \t\n]?/g, (_m, hex: string) => {
      const code = parseInt(hex, 16);
      const invalid = code === 0 || (code >= 0xd800 && code <= 0xdfff) || code > 0x10ffff;
      return invalid ? "\uFFFD" : String.fromCodePoint(code);
    })
    .replace(/\\(.)/gs, "$1");
}

// CSS identifier pieces, applied to preprocessed text. CSS whitespace is only
// space, tab and LF; any non-ASCII code point is a name character.
const CSS_ESCAPE = String.raw`\\(?:[0-9a-fA-F]{1,6}[ \t\n]?|[^\n0-9a-fA-F])`;
const CSS_IDENT = String.raw`(?:${CSS_ESCAPE}|[\w-]|[^\x00-\x7f])+`;

/**
 * A single attribute selector at the position of a "[": optional namespace,
 * the name, then "]" (presence test) or an operator (value test). Anything
 * else after the name makes the selector unrecognized.
 */
const ATTRIBUTE_SELECTOR = new RegExp(
  String.raw`\[[ \t\n]*(?:(?:\*|${CSS_IDENT})?\|(?!=))?(${CSS_IDENT})[ \t\n]*(\]|[~|^$*]?=)`,
  "y"
);

/**
 * Attribute names tested by a selector, with whether each is a presence test
 * ("[href]") or a value test ("[href^=x]"). Every "[" is inspected, including
 * ones inside strings, and a "[" that cannot be parsed makes the whole
 * selector unrecognized (null): the check is fail-closed.
 */
function selectorAttributes(selector: string): { name: string; valueTest: boolean }[] | null {
  const out: { name: string; valueTest: boolean }[] = [];
  for (let i = selector.indexOf("["); i !== -1; i = selector.indexOf("[", i + 1)) {
    ATTRIBUTE_SELECTOR.lastIndex = i;
    const m = ATTRIBUTE_SELECTOR.exec(selector);
    if (!m) return null;
    out.push({ name: unescapeCss(m[1]).toLowerCase(), valueTest: m[2] !== "]" });
  }
  return out;
}

/**
 * Reject selectors that could infer hidden data through match counts, e.g.
 * input[type=password][value^="a"]. In any mode, [value] tests are refused
 * (React mirrors typed values, including passwords, into the attribute). In
 * strict mode, attributes outside the safe list are refused, and URL/style
 * attributes may only be tested for presence (their full value is hidden).
 * Returns the error message, or null when the selector is allowed.
 */
export function disallowedSelectorReason(rawSelector: string, strictMode: boolean): string | null {
  const selector = cssPreprocess(rawSelector);
  // Browsers drop comments while tokenizing ("[*/**/|value]" is [*|value]),
  // so a comment could hide an attribute name from the scan below.
  if (selector.includes("/*")) {
    return "selector not allowed: CSS comments are not permitted";
  }
  const attributes = selectorAttributes(selector);
  if (!attributes) {
    return "selector not allowed: unrecognized attribute selector";
  }
  for (const { name, valueTest } of attributes) {
    if (name === "value") {
      return "selector not allowed: [value] attribute selectors are not permitted";
    }
    if (!strictMode) continue;
    if (!isSafeAttribute(name)) {
      return `selector not allowed: [${name}] is outside the safe attribute list in strict mode`;
    }
    if (valueTest && REWRITTEN_ATTRIBUTES.has(name)) {
      return `selector not allowed: [${name}] can only be tested for presence in strict mode`;
    }
  }
  return null;
}

function isStrictExcluded(el: Element): boolean {
  return (
    STRICT_EXCLUDED_TAGS.has(el.localName) ||
    (el instanceof HTMLElement && el.isContentEditable)
  );
}

/** Collapse whitespace runs to single spaces and trim. */
export function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Cut a string at `max` characters. */
export function truncate(value: string, max: number): { value: string; truncated: boolean } {
  return value.length > max
    ? { value: value.slice(0, max), truncated: true }
    : { value, truncated: false };
}

/**
 * Text of the element and its descendants (including CSS-hidden ones), with
 * whitespace collapsed. In strict mode, script/style/noscript/textarea and
 * contenteditable subtrees are skipped. Collection stops early once past
 * maxText, so huge pages are not walked in full.
 */
export function readText(
  el: Element,
  strictMode: boolean,
  maxText: number
): { text: string; truncated: boolean } {
  if (strictMode && isStrictExcluded(el)) return { text: "", truncated: false };

  const doc = el.ownerDocument;
  const walker = doc.createTreeWalker(
    el,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node: Node): number {
        if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
        if (strictMode && node !== el && isStrictExcluded(node as Element)) {
          return NodeFilter.FILTER_REJECT;
        }
        // Elements are walked through but not collected.
        return NodeFilter.FILTER_SKIP;
      },
    }
  );

  let out = "";
  const stopAt = maxText + 1;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const chunk = (node.nodeValue ?? "").replace(/\s+/g, " ");
    out += out.endsWith(" ") && chunk.startsWith(" ") ? chunk.slice(1) : chunk;
    if (out.trimStart().length > stopAt) break;
  }
  const { value, truncated } = truncate(out.trim(), maxText);
  return { text: value, truncated };
}

export interface ControlState {
  checked?: boolean;
  selected?: boolean;
  filled?: boolean;
  value?: string;
  valueTruncated?: boolean;
  selectedOptions?: { value: string; text: string }[];
}

function editableText(el: Element): string {
  return normalizeText(el.textContent ?? "");
}

/** Form-control state allowed for the mode. */
export function readControlState(
  el: Element,
  strictMode: boolean,
  maxText: number
): ControlState {
  const kind = controlKind(el);
  switch (kind) {
    case "choice": {
      if (el instanceof HTMLInputElement) return { checked: el.checked };
      if (el instanceof HTMLOptionElement) {
        // Options are defined by the app: returned in both modes.
        const { value, truncated } = truncate(el.value, maxText);
        return { selected: el.selected, value, valueTruncated: truncated };
      }
      const select = el as HTMLSelectElement;
      return {
        selectedOptions: Array.from(select.selectedOptions).map((o) => ({
          value: truncate(o.value, maxText).value,
          text: truncate(normalizeText(o.text), maxText).value,
        })),
      };
    }
    case "button": {
      // The value of a button input is its visible label.
      const { value, truncated } = truncate((el as HTMLInputElement).value, maxText);
      return { value, valueTruncated: truncated };
    }
    case "password":
      return { filled: (el as HTMLInputElement).value.length > 0 };
    case "freeText": {
      const raw = (el as HTMLInputElement | HTMLTextAreaElement).value;
      if (strictMode) return { filled: raw.length > 0 };
      const { value, truncated } = truncate(raw, maxText);
      return { filled: raw.length > 0, value, valueTruncated: truncated };
    }
    case "editable": {
      const text = editableText(el);
      if (strictMode) return { filled: text.length > 0 };
      const { value, truncated } = truncate(text, maxText);
      return { filled: text.length > 0, value, valueTruncated: truncated };
    }
    default:
      return {};
  }
}

/** Controls whose value must be masked in derived text, for the mode. */
function valueOfProtected(el: Element, strictMode: boolean): string | null {
  const kind = controlKind(el);
  if (kind === "password") return (el as HTMLInputElement).value;
  if (!strictMode) return null;
  if (kind === "freeText") return (el as HTMLInputElement | HTMLTextAreaElement).value;
  if (kind === "editable") return el.textContent ?? "";
  return null;
}

const CONTROL_SELECTOR = "input, textarea, [contenteditable]";

/**
 * Values that must not appear in text derived by other code (accessible name,
 * axe-core messages): passwords in both modes and, in strict mode, free-text
 * and contenteditable values. Looks at the element, its descendants, the
 * elements referenced by aria-labelledby and its <label>s.
 */
export function protectedValues(el: Element, strictMode: boolean): string[] {
  const roots = new Set<Element>([el]);
  const doc = el.ownerDocument;
  for (const id of (el.getAttribute("aria-labelledby") ?? "").split(/\s+/)) {
    const ref = id ? doc.getElementById(id) : null;
    if (ref) roots.add(ref);
  }
  const labels = (el as HTMLInputElement).labels;
  if (labels) for (const label of Array.from(labels)) roots.add(label);

  const values = new Set<string>();
  for (const root of roots) {
    for (const node of [root, ...Array.from(root.querySelectorAll(CONTROL_SELECTOR))]) {
      const raw = valueOfProtected(node, strictMode);
      if (!raw) continue;
      for (const candidate of [raw, raw.trim(), normalizeText(raw)]) {
        if (candidate) values.add(candidate);
      }
    }
  }
  // Longest first, so a value is masked before any value it contains.
  return Array.from(values).sort((a, b) => b.length - a.length);
}

/** Replace every occurrence of the given values with "•••". */
export function maskValues(text: string, values: string[]): string {
  let out = text;
  for (const value of values) out = out.split(value).join("•••");
  return out;
}
