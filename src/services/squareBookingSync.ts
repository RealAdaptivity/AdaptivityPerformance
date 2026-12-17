import { invokeEdgeFunction } from './edgeFunctionErrors';

export type SquareSyncResult = {
  ok: boolean;
  configured?: boolean;
  cached?: boolean;
  lastRunAt?: string | null;
  error?: string;
  result?: {
    created?: number;
    updated?: number;
    canceled?: number;
    skipped?: number;
    seen?: number;
    errors?: string[];
    error?: string;
  } | null;
};

/**
 * Bring new and changed Square Appointments bookings in as jobs. Cheap to call
 * on every portal load: the server sweeps Square at most once every two
 * minutes and otherwise returns the last result. `force` (admins only) sweeps
 * now.
 */
export async function syncSquareBookings(force = false): Promise<SquareSyncResult> {
  return invokeEdgeFunction<SquareSyncResult>('square-sync-bookings', force ? { force: true } : {});
}

/** One line for the dispatch board about the last sync. */
export function squareSyncSummary(r: SquareSyncResult): string {
  if (!r.ok) return r.error || 'Square sync failed.';
  if (r.configured === false) return 'Square is not connected yet.';
  const x = r.result ?? {};
  if (x.error) return `Square sync failed: ${x.error}`;
  const parts = [
    x.created ? `${x.created} new` : '',
    x.updated ? `${x.updated} updated` : '',
    x.canceled ? `${x.canceled} canceled` : '',
  ].filter(Boolean);
  return parts.length ? `Square: ${parts.join(', ')}.` : 'Square bookings are up to date.';
}
