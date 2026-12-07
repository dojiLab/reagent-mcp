/**
 * get_a11y_report: accessibility audit of the main document with axe-core.
 *
 * The report never carries axe-core's raw node data (html, target, check
 * data, related nodes): every affected element is described with the same
 * strict-mode rules as get_dom_elements and gets its own selector. The
 * report is built field by field from axe-core results.
 */

import type {
  A11yImpact,
  A11yNode,
  A11yReport,
  A11yRuleResult,
} from "../core/protocol.js";
import type { A11yAdapterConfig } from "./adapters.js";
import { loadAxe, withAxeQueue, type Axe } from "./axe-support.js";
import { describeConfigValue, resolvePositiveInts } from "./config-limits.js";
import { describeElement } from "./dom-describe.js";
import { maskValues, protectedValues } from "./dom-sanitize.js";
import { buildSelector } from "./dom-selector.js";

/** Provisional defaults, to be calibrated in testing. */
export const A11Y_DEFAULTS = {
  tags: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] as readonly string[],
  maxNodes: 10,
  maxText: 200,
};

export interface A11yLimits {
  maxNodes: number;
  maxText: number;
  /** Warnings for ignored maxNodes/maxText values. Tag warnings come per audit. */
  warnings: string[];
}

/**
 * @param maxEntries Per-list cap applied to every response (applyLimits);
 *                   maxNodes above it would be cut silently, so it is capped.
 */
export function resolveA11yLimits(
  config: A11yAdapterConfig | undefined,
  maxEntries: number
): A11yLimits {
  const { values, warnings } = resolvePositiveInts<"maxNodes" | "maxText">("adapters.a11y", config, {
    maxNodes: A11Y_DEFAULTS.maxNodes,
    maxText: A11Y_DEFAULTS.maxText,
  });
  if (values.maxNodes > maxEntries) {
    warnings.push(`adapters.a11y.maxNodes capped: maximum is ${maxEntries}; using ${maxEntries}`);
    values.maxNodes = maxEntries;
  }
  return { ...values, warnings };
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Tags for this audit: call tags, else valid config tags, else defaults. */
function resolveTags(
  axe: Axe,
  requested: string[] | undefined,
  configTags: unknown
): { tags: string[]; warnings: string[] } {
  const known = new Set(axe.getRules().flatMap((rule) => rule.tags));

  // Re-validated here: initLocalRuntime callers skip the server's zod schema.
  const list: unknown[] = Array.isArray(requested) ? requested : [];
  const callTags = Array.from(
    new Set(
      list
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    )
  );
  if (callTags.length > 0) {
    const unknown = callTags.filter((t) => !known.has(t));
    if (unknown.length > 0) {
      throw new Error(`unknown a11y tags: ${unknown.join(", ")}`);
    }
    return { tags: callTags, warnings: [] };
  }

  if (configTags === undefined) {
    return { tags: [...A11Y_DEFAULTS.tags], warnings: [] };
  }
  if (
    !Array.isArray(configTags) ||
    configTags.length === 0 ||
    !configTags.every((t) => typeof t === "string")
  ) {
    return {
      tags: [...A11Y_DEFAULTS.tags],
      warnings: [
        `adapters.a11y.tags ignored: must be a non-empty list of strings, received ${describeConfigValue(configTags)}; using default tags`,
      ],
    };
  }
  const unknownConfig = (configTags as string[]).filter((t) => !known.has(t));
  if (unknownConfig.length > 0) {
    return {
      tags: [...A11Y_DEFAULTS.tags],
      warnings: [
        `adapters.a11y.tags ignored: unknown tags: ${unknownConfig.join(", ")}; using default tags`,
      ],
    };
  }
  return { tags: Array.from(new Set(configTags as string[])), warnings: [] };
}

const IMPACT_RANK: Record<A11yImpact, number> = {
  critical: 0,
  serious: 1,
  moderate: 2,
  minor: 3,
};

function asImpact(value: unknown): A11yImpact | undefined {
  return typeof value === "string" && value in IMPACT_RANK ? (value as A11yImpact) : undefined;
}

function byImpactThenId(a: A11yRuleResult, b: A11yRuleResult): number {
  const ra = a.impact ? IMPACT_RANK[a.impact] : 4;
  const rb = b.impact ? IMPACT_RANK[b.impact] : 4;
  return ra !== rb ? ra - rb : a.id.localeCompare(b.id);
}

function documentOrder(a: Element, b: Element): number {
  if (a === b) return 0;
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

interface AxeRule {
  id: string;
  impact?: unknown;
  description: string;
  help: string;
  helpUrl: string;
  tags: string[];
  nodes: { element?: Element; failureSummary?: string }[];
}

function buildRule(
  rule: AxeRule,
  doc: Document,
  options: { strictMode: boolean; maxNodes: number; maxText: number },
  axe: Axe | null
): A11yRuleResult {
  // Only elements of the main document are described; nodes inside (open)
  // shadow DOM or detached during the audit still count in `total`.
  const inDocument = rule.nodes
    .filter((n): n is { element: Element; failureSummary?: string } =>
      !!n.element && n.element.isConnected && n.element.getRootNode() === doc
    )
    .sort((a, b) => documentOrder(a.element, b.element));

  const describeOptions = { strictMode: options.strictMode, maxText: options.maxText };
  const nodes: A11yNode[] = inDocument.slice(0, options.maxNodes).map(({ element, failureSummary }) => ({
    selector: buildSelector(element),
    ...describeElement(element, describeOptions, axe),
    message: maskValues(failureSummary ?? "", protectedValues(element, options.strictMode)),
  }));

  const result: A11yRuleResult = {
    id: rule.id,
    description: rule.description,
    help: rule.help,
    helpUrl: rule.helpUrl,
    tags: [...rule.tags],
    total: rule.nodes.length,
    truncated: rule.nodes.length > nodes.length,
    nodes,
  };
  const impact = asImpact(rule.impact);
  if (impact) result.impact = impact;
  return result;
}

export async function runA11yAudit(
  doc: Document,
  request: { tags?: string[] },
  options: {
    strictMode: boolean;
    limits: A11yLimits;
    configTags: unknown;
  }
): Promise<A11yReport> {
  try {
    await loadAxe();
  } catch (err) {
    throw new Error(`a11y audit failed: ${messageOf(err)}`);
  }

  return withAxeQueue(async (axe) => {
    const { tags, warnings: tagWarnings } = resolveTags(axe, request.tags, options.configTags);

    let results: import("axe-core").AxeResults;
    try {
      results = await axe.run(doc, {
        runOnly: { type: "tag", values: tags },
        // passes/inapplicable keep one node per rule: they are only counted.
        resultTypes: ["violations", "incomplete"],
        elementRef: true,
        selectors: false,
        ancestry: false,
        xpath: false,
        iframes: false,
      });
    } catch (err) {
      throw new Error(`a11y audit failed: ${messageOf(err)}`);
    }

    // Role and accessible name need axe's virtual tree; axe.run tore it down.
    let treeAxe: Axe | null = null;
    try {
      axe.setup(doc.documentElement);
      treeAxe = axe;
    } catch {
      // Best effort: describe without role/accessibleName.
    }
    try {
      const ruleOptions = {
        strictMode: options.strictMode,
        maxNodes: options.limits.maxNodes,
        maxText: options.limits.maxText,
      };
      const violations = (results.violations as AxeRule[])
        .map((r) => buildRule(r, doc, ruleOptions, treeAxe))
        .sort(byImpactThenId);
      const needsReview = (results.incomplete as AxeRule[])
        .map((r) => buildRule(r, doc, ruleOptions, treeAxe))
        .sort(byImpactThenId);

      const violationsByImpact: Record<A11yImpact, number> = {
        critical: 0,
        serious: 0,
        moderate: 0,
        minor: 0,
      };
      for (const v of violations) if (v.impact) violationsByImpact[v.impact]++;

      const report: A11yReport = {
        summary: {
          tags,
          violationsByImpact,
          needsReview: results.incomplete.length,
          passed: results.passes.length,
          inapplicable: results.inapplicable.length,
          axeVersion: axe.version,
        },
        violations,
        needsReview,
      };
      const warnings = [...options.limits.warnings, ...tagWarnings];
      if (warnings.length) report.warnings = warnings;
      return report;
    } finally {
      axe.teardown();
    }
  });
}
