/**
 * Shared access to axe-core for the DOM tools (get_dom_elements and the a11y
 * audit).
 *
 * axe-core is loaded lazily with a dynamic import so the app's bundler puts it
 * in a separate chunk, downloaded only on the first query. It keeps global
 * state (its virtual DOM tree), so every use goes through a single queue:
 * two uses never overlap.
 *
 * We always use the instance we import, never `window.axe`. If the app's
 * bundler deduplicates axe-core with a copy the app uses itself (e.g. via
 * @axe-core/react), both share one instance, including the global
 * `noHtml: true` setting applied in loadAxe.
 */

export type Axe = typeof import("axe-core");

let axePromise: Promise<Axe> | null = null;

/** Load axe-core once. A failed load is retried on the next call. */
export function loadAxe(): Promise<Axe> {
  if (!axePromise) {
    axePromise = import("axe-core")
      .then((mod) => {
        const axe = ((mod as { default?: Axe }).default ?? mod) as Axe;
        // Never let axe-core build HTML snippets of page content.
        axe.configure({ noHtml: true });
        return axe;
      })
      .catch((err: unknown) => {
        axePromise = null;
        throw err;
      });
  }
  return axePromise;
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Run `fn` with exclusive access to axe-core. Calls run one after another; a
 * failure in one call does not block the next ones. Do not call withAxeTree
 * from inside fn: the queue would wait on itself.
 */
export function withAxeQueue<T>(fn: (axe: Axe) => Promise<T> | T): Promise<T> {
  const run = queue.then(async () => fn(await loadAxe()));
  queue = run.catch(() => undefined);
  return run;
}

/**
 * withAxeQueue with axe-core's virtual tree built for `doc` before fn and torn
 * down after it, as required by axe.commons helpers. Teardown also runs when
 * setup fails halfway, so a failure never leaves axe "already setup".
 */
export function withAxeTree<T>(
  doc: Document,
  fn: (axe: Axe) => Promise<T> | T
): Promise<T> {
  return withAxeQueue(async (axe) => {
    try {
      axe.setup(doc.documentElement);
      return await fn(axe);
    } finally {
      axe.teardown();
    }
  });
}
