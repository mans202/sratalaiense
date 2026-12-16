/**
 * Notifications and email delivery are post-commit side effects. Their failure
 * must never turn a successfully persisted sports operation into an HTTP error.
 */
export async function runBestEffortSideEffect<T>(
 context: string,
 effect: () => Promise<T>,
): Promise<T | undefined> {
 try {
  return await effect();
 } catch (error) {
  console.warn(`[${context}] non-critical post-commit side effect failed`, error);
  return undefined;
 }
}
