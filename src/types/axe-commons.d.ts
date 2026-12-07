/**
 * axe-core ships `axe.commons.aria.getRole` but its axe.d.ts does not declare
 * it. Augment the Aria interface so the runtime can call it with types.
 * Re-check this declaration whenever the pinned axe-core version changes.
 */
import "axe-core";

declare module "axe-core" {
  interface Aria {
    getRole: (
      node: Element,
      options?: { noImplicit?: boolean; fallback?: boolean; abstracts?: boolean; dpub?: boolean }
    ) => string | null;
  }
}
