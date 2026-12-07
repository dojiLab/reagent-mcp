/**
 * Best-effort name of the React component that rendered a DOM element.
 *
 * React attaches its internal fiber to host elements under a private key
 * ("__reactFiber$<random>" in React 17+, "__reactInternalInstance$<random>" in
 * React 16). These internals are not a public API and may change, so every
 * access is guarded and the result is undefined whenever anything is off.
 *
 * Only component types are read: never memoizedProps, memoizedState or
 * stateNode, so props and state never leave the page.
 */

const FIBER_KEY_PREFIXES = ["__reactFiber$", "__reactInternalInstance$"];
const MAX_STEPS = 50;

interface FiberLike {
  type?: unknown;
  return?: FiberLike | null;
}

function nameOf(type: unknown): string | undefined {
  if (typeof type === "function") {
    const fn = type as { displayName?: unknown; name?: unknown };
    return pickName(fn.displayName, fn.name);
  }
  if (type !== null && typeof type === "object") {
    // memo / forwardRef / lazy wrappers.
    const obj = type as {
      displayName?: unknown;
      render?: { displayName?: unknown; name?: unknown };
      type?: { displayName?: unknown; name?: unknown };
    };
    return pickName(
      obj.displayName,
      obj.render?.displayName,
      obj.render?.name,
      obj.type?.displayName,
      obj.type?.name
    );
  }
  return undefined;
}

function pickName(...candidates: unknown[]): string | undefined {
  for (const c of candidates) {
    if (typeof c === "string" && c.length > 0) return c;
  }
  return undefined;
}

/** Name of the nearest named component above `el`, or undefined. */
export function reactComponentName(el: Element): string | undefined {
  try {
    const key = Object.keys(el).find((k) =>
      FIBER_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))
    );
    if (!key) return undefined;
    let fiber = (el as unknown as Record<string, FiberLike | undefined>)[key];
    for (let step = 0; fiber && step < MAX_STEPS; step++) {
      // Host fibers (type is a tag name string) are skipped.
      if (typeof fiber.type !== "string") {
        const name = nameOf(fiber.type);
        if (name) return name;
      }
      fiber = fiber.return ?? undefined;
    }
  } catch {
    // Unknown React internals: best effort, no name.
  }
  return undefined;
}
