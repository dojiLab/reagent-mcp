/**
 * Validation of optional numeric adapter options (adapters.dom,
 * adapters.a11y). Invalid values never throw: they fall back to the default
 * and produce a warning that the tool includes in every response, so the agent
 * can tell the user. Warnings show the value received, to help fix it.
 */

const MAX_SHOWN_VALUE = 100;

/** Compact description of a configured value for warnings, e.g. `"10" (string)`. */
export function describeConfigValue(value: unknown): string {
  let shown: string;
  try {
    shown = JSON.stringify(value) ?? String(value);
  } catch {
    shown = String(value);
  }
  if (shown.length > MAX_SHOWN_VALUE) shown = shown.slice(0, MAX_SHOWN_VALUE) + "…";
  const type = Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
  return `${shown} (${type})`;
}

export function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/**
 * Resolve positive-integer options against their defaults.
 *
 * @param prefix   Option path used in warnings, e.g. "adapters.dom".
 * @param config   The user-supplied options (may be undefined).
 * @param defaults Default value for every supported key.
 */
export function resolvePositiveInts<K extends string>(
  prefix: string,
  config: Partial<Record<K, unknown>> | undefined,
  defaults: Record<K, number>
): { values: Record<K, number>; warnings: string[] } {
  const warnings: string[] = [];
  const values = {} as Record<K, number>;
  for (const key of Object.keys(defaults) as K[]) {
    const value = config?.[key];
    if (isPositiveInt(value)) {
      values[key] = value;
      continue;
    }
    if (value !== undefined) {
      warnings.push(
        `${prefix}.${key} ignored: must be a positive integer, received ${describeConfigValue(value)}; using default ${defaults[key]}`
      );
    }
    values[key] = defaults[key];
  }
  return { values, warnings };
}
