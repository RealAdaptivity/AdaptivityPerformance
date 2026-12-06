/**
 * Whether a "book" button should dial straight away rather than show the
 * number. True on phones and tablets, which place calls; a computer usually
 * cannot, and sending it to a tel: link does nothing or opens an app the
 * visitor did not ask for.
 */
export function prefersDialing(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent);
  return coarse || mobileUa;
}
