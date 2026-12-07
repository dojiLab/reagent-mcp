/**
 * Shared wire protocol between the browser runtime (WS server) and the
 * MCP server (WS client).
 *
 * The runtime is the source of truth: it hosts the WS server and answers
 * requests. The MCP server connects as a client and issues requests on
 * behalf of the agent.
 *
 * Messages are JSON strings. Non-trivial payloads (e.g. serialized Redux
 * state) are already type-preserving-encoded by the runtime (see
 * ./serialize) before being placed into a response.
 */

export const PROTOCOL_VERSION = 1;

/** Default loopback port the runtime listens on. */
export const DEFAULT_BRIDGE_PORT = 7345;

/** Requests: MCP server -> runtime. */
export type BridgeRequest =
  | { type: "get_app_snapshot" }
  | { type: "get_redux_state"; path?: string }
  | { type: "get_storage"; area: "local" | "session"; keys?: string[] }
  | { type: "get_route" }
  | { type: "get_network_activity"; limit?: number }
  | { type: "get_dom_elements"; selector: string; limit?: number }
  | { type: "get_a11y_report"; tags?: string[] };

/** Responses: runtime -> MCP server. */
export interface BridgeResponse {
  /** Echoes the request id so the client can match replies. */
  id: string;
  /** True when the request was handled; false carries `error`. */
  ok: boolean;
  /** Type-preserving-encoded payload (see ./serialize). Present when ok. */
  result?: string;
  /** Human-readable error when ok is false. */
  error?: string;
}

/** Envelope wrapping every request on the wire. */
export interface BridgeRequestEnvelope {
  id: string;
  protocolVersion: number;
  request: BridgeRequest;
}

/** Stable identity string a bridge host advertises on every new connection. */
export const SERVER_HELLO_NAME = "reagent-mcp";

/**
 * First message the bridge host sends to any client that connects, before
 * origin validation. It lets a competing instance confirm that whatever is
 * holding the port is genuinely a reagent-mcp bridge (and learn its pid)
 * so it can take the port over safely instead of killing an unrelated process.
 */
export interface ServerHello {
  type: "server-hello";
  /** Always SERVER_HELLO_NAME. Used to confirm identity. */
  name: string;
  protocolVersion: number;
  /** OS pid of the bridge host process, so a client can signal it. */
  pid: number;
}

/** Info the runtime advertises on connect, so the server knows capabilities. */
export interface RuntimeHandshake {
  protocolVersion: number;
  sessionId: string;
  /** Origin of the host app, e.g. "http://localhost:5000". */
  origin: string;
  /** Adapters the app registered (redux, storage, router, ...). */
  adapters: string[];
  /**
   * Whether the runtime is in strict mode (the default). When false, storage
   * allowlists are ignored (full storage access) and the MCP server requires
   * explicit risk acknowledgement before running any tool.
   */
  strictMode: boolean;
}

/** Summary returned by get_app_snapshot. */
export interface AppSnapshot {
  connected: boolean;
  sessionId: string;
  origin: string;
  adapters: string[];
  /** Current route path when a router adapter is present. */
  route?: string;
  /** Whether the runtime is running in strict mode. */
  strictMode: boolean;
  capturedAt: string;
}

/** Result returned by get_dom_elements. */
export interface DomElementsResult {
  /** Selector as received (trimmed). */
  selector: string;
  /** Number of elements matched in the document. */
  total: number;
  /** Max number of elements actually applied to this query. */
  limit: number;
  /** True when total > limit. */
  truncated: boolean;
  /** Ignored adapters.dom values. Omitted when empty. */
  warnings?: string[];
  elements: DomElementInfo[];
}

/** Description of one DOM element, filtered according to strict mode. */
export interface DomElementInfo {
  tag: string;
  id?: string;
  classes: string[];
  /** Up to 5 nearest ancestors, e.g. "div#app > form.login > button". */
  path: string;
  /** React component that rendered the element. Best effort. */
  component?: string;
  attributes: Record<string, string>;
  text: string;
  textTruncated: boolean;
  childElementCount: number;
  role?: string;
  accessibleName?: string;
  state: DomElementState;
  rect: DomRect;
}

export interface DomElementState {
  visible: boolean;
  disabled: boolean;
  focused: boolean;
  /** checkbox / radio. */
  checked?: boolean;
  /** option. */
  selected?: boolean;
  /** Free-text controls, password and contenteditable. */
  filled?: boolean;
  /**
   * Control value, when the mode allows it: option and button values in both
   * modes; free-text and contenteditable values only outside strict mode.
   * Never set for passwords.
   */
  value?: string;
  valueTruncated?: boolean;
  /** select: selected options (value + text), in both modes. */
  selectedOptions?: { value: string; text: string }[];
}

/** Element box relative to the viewport (named to avoid the global DOMRect). */
export interface DomRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Whether the rect intersects the current viewport. */
  inViewport: boolean;
}

export type A11yImpact = "critical" | "serious" | "moderate" | "minor";

/** Result returned by get_a11y_report. */
export interface A11yReport {
  /** Ignored adapters.a11y values. Omitted when empty. */
  warnings?: string[];
  summary: A11ySummary;
  violations: A11yRuleResult[];
  /** axe-core "incomplete": needs manual review. */
  needsReview: A11yRuleResult[];
}

export interface A11ySummary {
  /** Rule tags used in this audit. */
  tags: string[];
  /** Number of violated rules per impact. */
  violationsByImpact: Record<A11yImpact, number>;
  needsReview: number;
  passed: number;
  inapplicable: number;
  axeVersion: string;
}

export interface A11yRuleResult {
  id: string;
  impact?: A11yImpact;
  description: string;
  help: string;
  helpUrl: string;
  tags: string[];
  /** Number of affected elements found by axe-core. */
  total: number;
  /** True when total > nodes.length. */
  truncated: boolean;
  nodes: A11yNode[];
}

/** Affected element: own selector + get_dom_elements description + axe message. */
export interface A11yNode extends DomElementInfo {
  /** Own selector (id, tag, :nth-of-type). Never axe-core's target. */
  selector: string;
  /** axe-core failureSummary, with protected values masked. */
  message: string;
}
