import type { DispatchBooking } from '../../services/techDispatch';

/** Shared look and small helpers for the tech portal screens. */

export const cardClass = 'rounded-[18px] border border-slate-200 bg-white';
export const capClass = 'text-xs font-semibold uppercase tracking-[0.06em] text-slate-600';

export function directionsUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

export function primaryService(job: DispatchBooking): string {
  return job.services[0] || 'Service call';
}
