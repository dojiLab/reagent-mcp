/**
 * Canonical tool registry — the single source of truth for the read-only
 * diagnostic tools.
 *
 * Both the MCP server (validation via zod) and any in-page consumer (the
 * playground, Storybook docs) read from here, so a tool's name, description,
 * parameters and request shape are defined exactly once. The JSON Schema
 * (`parameters`) is written by hand next to the zod schema and is kept
 * deliberately simple: it is what LLM tool-calling APIs and docs consume.
 */

import { z } from "zod";
import type { BridgeRequest } from "./protocol.js";

/** Shared zod field: the agent sets this true to proceed in non-strict mode. */
export const acknowledgeRiskField = z
  .boolean()
  .optional()
  .describe(
    "Set true ONLY after the user has confirmed they accept the risk of running with strict mode disabled. Leave unset otherwise."
  );

/** A JSON Schema fragment subset used for parameters. */
export interface JsonSchema {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
  additionalProperties?: boolean;
}

/** One documented tool. */
export interface ToolDefinition {
  /** Registered name of the MCP tool. */
  name: string;
  /** Human/LLM-facing description. */
  description: string;
  /** zod shape used by the MCP server to validate arguments. */
  schema: z.ZodRawShape;
  /** JSON Schema passed to LLM tool-calling APIs and rendered in the docs. */
  parameters: JsonSchema;
  /** Map validated arguments to the wire request the runtime handles. */
  buildRequest: (args: Record<string, unknown>) => BridgeRequest;
  /** Bridge request timeout for this tool (ms). Omit to use the host default (5000). */
  timeoutMs?: number;
  /** Reproducible example for the interactive docs. */
  example?: {
    /** Sample arguments the user can run. */
    args: Record<string, unknown>;
    /** What the reader should expect to see. */
    expected: string;
  };
}

const acknowledgeRiskProperty = {
  acknowledgeRisk: {
    type: "boolean",
    description:
      "Set true ONLY after the user has confirmed they accept the risk of running with strict mode disabled. Leave unset otherwise.",
  },
} as const;

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: "get_app_snapshot",
    description:
      "Summary of the running React app: whether it is connected, current origin, session id, and which diagnostic adapters are available. Call this first to confirm the app is inspectable.",
    schema: { acknowledgeRisk: acknowledgeRiskField },
    parameters: {
      type: "object",
      properties: { ...acknowledgeRiskProperty },
      additionalProperties: false,
    },
    buildRequest: () => ({ type: "get_app_snapshot" }),
    example: {
      args: {},
      expected:
        "connected: true, origin of the demo app, the session id and the adapters list (redux, storage, router, network).",
    },
  },
  {
    name: "get_redux_state",
    description:
      "Read the Redux state of the running app. Prefer a specific slice/path (e.g. 'auth.user') over the whole store. Returns the current live state, not source code. In strict mode only the project-allowlisted branches are returned.",
    schema: {
      path: z
        .string()
        .optional()
        .describe(
          "Dot/bracket path into the state, e.g. 'auth.user' or 'cart.items[0]'. Omit to read the whole store."
        ),
      acknowledgeRisk: acknowledgeRiskField,
    },
    parameters: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description:
            "Dot/bracket path into the state, e.g. 'auth.user' or 'cart.items[0]'. Omit to read the whole store.",
        },
        ...acknowledgeRiskProperty,
      },
      additionalProperties: false,
    },
    buildRequest: (args) => ({
      type: "get_redux_state",
      path: typeof args.path === "string" ? args.path : undefined,
    }),
    example: {
      args: { path: "cart.items" },
      expected: "The live array of cart items as held in the Redux store.",
    },
  },
  {
    name: "get_storage",
    description:
      "Read allowlisted keys from the app's localStorage or sessionStorage. Only keys the project allowlisted are returned.",
    schema: {
      area: z.enum(["local", "session"]).describe("Which storage area to read."),
      keys: z
        .array(z.string())
        .optional()
        .describe(
          "Specific keys to read (still subject to the allowlist in strict mode). Omit to read all allowlisted keys."
        ),
      acknowledgeRisk: acknowledgeRiskField,
    },
    parameters: {
      type: "object",
      properties: {
        area: {
          type: "string",
          enum: ["local", "session"],
          description: "Which storage area to read.",
        },
        keys: {
          type: "array",
          items: { type: "string" },
          description:
            "Specific keys to read (still subject to the allowlist in strict mode). Omit to read all allowlisted keys.",
        },
        ...acknowledgeRiskProperty,
      },
      required: ["area"],
      additionalProperties: false,
    },
    buildRequest: (args) => ({
      type: "get_storage",
      area: args.area === "session" ? "session" : "local",
      keys: Array.isArray(args.keys)
        ? (args.keys as unknown[]).filter((k): k is string => typeof k === "string")
        : undefined,
    }),
    example: {
      args: { area: "local", keys: ["cart_snapshot"] },
      expected:
        "The raw value stored under cart_snapshot in localStorage (JSON string).",
    },
  },
  {
    name: "get_route",
    description:
      "Current route of the running app (React Router): pathname, search, hash, parsed query and router state. Requires the router adapter.",
    schema: { acknowledgeRisk: acknowledgeRiskField },
    parameters: {
      type: "object",
      properties: { ...acknowledgeRiskProperty },
      additionalProperties: false,
    },
    buildRequest: () => ({ type: "get_route" }),
    example: {
      args: {},
      expected: "pathname, search, hash and the parsed query object.",
    },
  },
  {
    name: "get_network_activity",
    description:
      "Recent HTTP requests made via axios: method, URL, status, duration and phase (pending/success/error). With the 'detailed' capture profile (or body overrides) enabled in the network adapter, also includes request/response bodies and headers. Useful to see which request failed and what it returned. Requires the network adapter.",
    schema: {
      limit: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("Max number of most-recent requests to return."),
      acknowledgeRisk: acknowledgeRiskField,
    },
    parameters: {
      type: "object",
      properties: {
        limit: {
          type: "number",
          description: "Max number of most-recent requests to return.",
        },
        ...acknowledgeRiskProperty,
      },
      additionalProperties: false,
    },
    buildRequest: (args) => ({
      type: "get_network_activity",
      limit: typeof args.limit === "number" ? args.limit : undefined,
    }),
    example: {
      args: { limit: 5 },
      expected:
        "The 5 most recent captured requests with method, URL, status and phase.",
    },
  },
  {
    name: "get_dom_elements",
    description:
      "Query elements of the running page by CSS selector, like document.querySelectorAll in DevTools. For each element returns tag, id, classes, ancestor path, React component name (best effort), attributes, text, ARIA role and accessible name, state (visible, disabled, checked, focused, filled) and on-screen position. Main document only (no iframes or shadow DOM). Read-only: the selector is never executed as code. In strict mode, typed form values, contenteditable text, script/style content, non-allowlisted attributes and URL query strings are omitted. Password values are never returned.",
    schema: {
      selector: z
        .string()
        .describe("CSS selector, e.g. '#login-form button' or '.item'."),
      limit: z
        .number()
        .int()
        .positive()
        .optional()
        .describe(
          "Max number of elements to return. Capped by the app's configured ceiling."
        ),
      acknowledgeRisk: acknowledgeRiskField,
    },
    parameters: {
      type: "object",
      properties: {
        selector: {
          type: "string",
          description: "CSS selector, e.g. '#login-form button' or '.item'.",
        },
        limit: {
          type: "number",
          description:
            "Max number of elements to return. Capped by the app's configured ceiling.",
        },
        ...acknowledgeRiskProperty,
      },
      required: ["selector"],
      additionalProperties: false,
    },
    buildRequest: (args) => ({
      type: "get_dom_elements",
      selector: typeof args.selector === "string" ? args.selector : "",
      limit: typeof args.limit === "number" ? args.limit : undefined,
    }),
    example: {
      args: { selector: "#login-form button" },
      expected:
        "The matching buttons with role, accessible name, state and position.",
    },
  },
  {
    name: "get_a11y_report",
    description:
      "Accessibility audit of the whole running page with axe-core (main document only). Returns violations and items that need manual review, sorted by impact (critical first), each with rule id, impact, description, help URL and the affected elements (own CSS selector usable with get_dom_elements, ARIA role, accessible name, React component when identifiable, state, position and the axe-core failure message). Passed and inapplicable rules are only counted. Default rules: WCAG 2.0/2.1/2.2 A and AA, or the app's configured tags. Read-only.",
    schema: {
      tags: z
        .array(z.string())
        .optional()
        .describe(
          "axe-core rule tags for this call only, e.g. ['wcag2aa'] or ['best-practice']. Omit or pass [] to use the app default."
        ),
      acknowledgeRisk: acknowledgeRiskField,
    },
    parameters: {
      type: "object",
      properties: {
        tags: {
          type: "array",
          items: { type: "string" },
          description:
            "axe-core rule tags for this call only, e.g. ['wcag2aa'] or ['best-practice']. Omit or pass [] to use the app default.",
        },
        ...acknowledgeRiskProperty,
      },
      additionalProperties: false,
    },
    buildRequest: (args) => ({
      type: "get_a11y_report",
      tags: Array.isArray(args.tags)
        ? (args.tags as unknown[]).filter((t): t is string => typeof t === "string")
        : undefined,
    }),
    // Provisional: large pages can take longer than the 5 s default.
    timeoutMs: 30_000,
    example: {
      args: {},
      expected:
        "Violations sorted by impact with the affected elements, plus counts of passed and inapplicable rules.",
    },
  },
];

/** Look up a tool definition by name. */
export function getToolDefinition(name: string): ToolDefinition | undefined {
  return TOOL_DEFINITIONS.find((t) => t.name === name);
}
