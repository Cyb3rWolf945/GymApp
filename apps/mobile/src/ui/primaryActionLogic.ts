/**
 * Lime marks the one main action of a screen (docs/DESIGN.md §1). Each screen (and each sheet) keeps a registry of the primary buttons
 * it is showing; a second one is reported. Pure, so it is unit-tested.
 */
export function createPrimaryRegistry(onConflict: (labels: string[]) => void) {
  const shown = new Map<symbol, string>();
  return {
    /** Adds a primary button; returns the function that removes it. */
    add(label: string): () => void {
      const key = Symbol(label);
      shown.set(key, label);
      if (shown.size > 1) onConflict([...shown.values()]);
      return () => void shown.delete(key);
    },
    get count() {
      return shown.size;
    },
  };
}
