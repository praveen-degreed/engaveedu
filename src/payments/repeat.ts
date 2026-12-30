import type { AppData, Entry } from '../data/types';

/**
 * A payment that is already saved. The UPI number proves it. Without it on the saved one, which was then typed by
 * hand, the same amount on the same day to the same person is most likely the same payment.
 */
export function findSaved(
  d: AppData,
  x: { upiRef: string; amount: number | null; date: string | null; personId: string | null },
): { entry: Entry; certain: boolean } | null {
  const paid = d.entries.filter((e) => e.kind === 'payment');
  const same = x.upiRef && paid.find((e) => e.upiRef === x.upiRef);
  if (same) return { entry: same, certain: true };
  if (!x.amount || !x.date) return null;
  const alike = paid.find(
    (e) =>
      e.amount === x.amount &&
      e.date === x.date &&
      !(e.upiRef && x.upiRef) &&
      (!e.personId || !x.personId || e.personId === x.personId),
  );
  return alike ? { entry: alike, certain: false } : null;
}
