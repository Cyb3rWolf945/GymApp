import { type CatalogFoodFacts, type ImageCheck, type ScanModelResult, type ScannedItem, checkImage, monthStartIso, resolveScan, scanAllowed } from './scan.ts';

// One photo scan from request to answer, with every outside thing passed in (who the user is, how often they scanned, the
// catalogue, the model) so the whole decision order is tested without a network.

export interface ScanDeps {
  /** The plan tier of the user: `none`, `basic`, `pro` or `elite` (a dead subscription is `none`). */
  tierOf: (userId: string) => Promise<string>;
  /** Their vision calls since `monthStart` that succeeded (the monthly count) and since `minuteStart` of any outcome (the rate). */
  usage: (userId: string, monthStart: string, minuteStart: string) => Promise<{ month: number; minute: number }>;
  catalog: () => Promise<CatalogFoodFacts[]>;
  /** Ask the vision model about the photo; throws when it fails or answers something that does not fit the schema. */
  seeFood: (dataUrl: string) => Promise<ScanModelResult>;
  now: () => Date;
}

export type ScanOutcome =
  | { kind: 'ok'; items: ScannedItem[]; left: number }
  | { kind: 'bad_image'; reason: Extract<ImageCheck, { ok: false }>['reason'] }
  | { kind: 'refused'; reason: 'no_plan' | 'monthly' | 'rate' }
  | { kind: 'model_failed' };

/**
 * Check the photo, check the plan and the limits, ask the model what is on the plate, then work the calories out from
 * the catalogue. The order is cheapest first: a bad photo or an exhausted quota never reaches the model.
 */
export async function scanFood(deps: ScanDeps, userId: string, image: unknown): Promise<ScanOutcome> {
  const checked = checkImage(image);
  if (!checked.ok) return { kind: 'bad_image', reason: checked.reason };

  const now = deps.now();
  const tier = await deps.tierOf(userId);
  const used = await deps.usage(userId, monthStartIso(now), new Date(now.getTime() - 60_000).toISOString());
  const decision = scanAllowed(tier, used.month, used.minute);
  if (!decision.allowed) return { kind: 'refused', reason: decision.reason };

  let seen: ScanModelResult;
  try {
    seen = await deps.seeFood(checked.dataUrl);
  } catch {
    return { kind: 'model_failed' };
  }
  const items = resolveScan(seen, await deps.catalog());
  return { kind: 'ok', items, left: decision.left };
}
