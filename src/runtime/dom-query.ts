/**
 * get_dom_elements: query the main document by CSS selector and describe the
 * matching elements.
 *
 * The selector is only ever passed to querySelectorAll. It is never evaluated
 * as code, concatenated into code or written to the DOM.
 */

import type { DomElementInfo, DomElementsResult } from "../core/protocol.js";
import type { DomAdapterConfig } from "./adapters.js";
import { withAxeTree } from "./axe-support.js";
import { isPositiveInt, resolvePositiveInts } from "./config-limits.js";
import { describeElement } from "./dom-describe.js";
import { disallowedSelectorReason } from "./dom-sanitize.js";

/** Provisional limits, to be calibrated in testing. */
export const DOM_DEFAULTS = {
  max: 20,
  maxText: 200,
  maxSelectorLength: 1000,
} as const;

export interface DomLimits {
  max: number;
  maxText: number;
  /** One warning per ignored adapters.dom value. */
  warnings: string[];
}

/**
 * @param maxEntries Per-list cap applied to every response (applyLimits).
 *                   `max` above it would be cut silently, so it is capped here.
 */
export function resolveDomLimits(config: DomAdapterConfig | undefined, maxEntries: number): DomLimits {
  const { values, warnings } = resolvePositiveInts("adapters.dom", config, {
    max: DOM_DEFAULTS.max,
    maxText: DOM_DEFAULTS.maxText,
  });
  if (values.max > maxEntries) {
    warnings.push(`adapters.dom.max capped: maximum is ${maxEntries}; using ${maxEntries}`);
    values.max = maxEntries;
  }
  return { ...values, warnings };
}

function selectElements(
  doc: Document,
  raw: unknown,
  strictMode: boolean
): { selector: string; nodes: Element[] } {
  const original = typeof raw === "string" ? raw : "";
  const selector = original.trim();
  if (selector === "") {
    throw new Error("selector is required");
  }
  if (original.length > DOM_DEFAULTS.maxSelectorLength) {
    throw new Error(
      `selector is too long (max ${DOM_DEFAULTS.maxSelectorLength} characters)`
    );
  }
  const disallowed = disallowedSelectorReason(selector, strictMode);
  if (disallowed) {
    throw new Error(disallowed);
  }
  try {
    return { selector, nodes: Array.from(doc.querySelectorAll(selector)) };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`invalid selector: ${message}`);
  }
}

export async function queryDomElements(
  doc: Document,
  request: { selector: string; limit?: number },
  options: { strictMode: boolean; limits: DomLimits }
): Promise<DomElementsResult> {
  const { strictMode, limits } = options;
  const { selector, nodes } = selectElements(doc, request.selector, strictMode);

  // Re-validated here: initLocalRuntime callers skip the server's zod schema.
  const applied = isPositiveInt(request.limit)
    ? Math.min(request.limit, limits.max)
    : limits.max;
  const slice = nodes.slice(0, applied);
  const describeOptions = { strictMode, maxText: limits.maxText };

  let elements: DomElementInfo[] = [];
  if (slice.length > 0) {
    try {
      elements = await withAxeTree(doc, (axe) =>
        slice.map((el) => describeElement(el, describeOptions, axe))
      );
    } catch {
      // axe-core failed to load or set up: describe without role/name.
      elements = slice.map((el) => describeElement(el, describeOptions, null));
    }
  }

  const result: DomElementsResult = {
    selector,
    total: nodes.length,
    limit: applied,
    truncated: nodes.length > applied,
    elements,
  };
  if (limits.warnings.length) result.warnings = [...limits.warnings];
  return result;
}
