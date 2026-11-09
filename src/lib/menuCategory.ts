/** Stable DOM id for a menu category section. */
export function categorySectionId(category: string): string {
  return `cat-${category.replace(/\s+/g, '-')}`;
}

/** Match a query param (e.g. "Starters", "Signature Pizza") to a live category name. */
export function matchMenuCategory(requested: string | null | undefined, categories: string[]): string | null {
  if (!requested || categories.length === 0) return null;
  const raw = decodeURIComponent(requested).trim();
  if (!raw) return null;

  const exact = categories.find((c) => c === raw);
  if (exact) return exact;

  const lower = raw.toLowerCase();
  const ci = categories.find((c) => c.toLowerCase() === lower);
  if (ci) return ci;

  // Soft aliases from Explore Menu labels → seeded category names
  const aliases: Record<string, string[]> = {
    platters: ['platter'],
    drinks: ['soft drinks'],
    pizza: ['signature pizza', 'elite slice pizza', 'legendere pizza', 'special pizza'],
    'cheesy & crispy': ['cheesy & crispy', 'cheesy and crispy'],
  };
  const aliasTargets = aliases[lower];
  if (aliasTargets) {
    for (const target of aliasTargets) {
      const hit = categories.find((c) => c.toLowerCase() === target);
      if (hit) return hit;
    }
  }

  // Partial: "Pizza" → first category containing pizza
  const partial = categories.find((c) => c.toLowerCase().includes(lower) || lower.includes(c.toLowerCase()));
  return partial ?? null;
}
