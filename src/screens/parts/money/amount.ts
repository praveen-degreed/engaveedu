import { rupees } from '../../../data/format';
export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'back';
/** What the amount becomes after a press. replace: a filled-in amount is typed over, as if it were selected. */
export function typeDigit(amount: string, k: Digit, replace = false): string {
  if (k === 'back') return amount.slice(0, -1);
  const a = replace ? '' : amount;
  if (k === '.') return a.includes('.') ? a : `${a || '0'}.`;
  if (a.includes('.') ? a.split('.')[1].length >= 2 : a.length >= 10) return a;
  return a === '0' ? k : a + k;
}
/** "25000." is shown as ₹25,000. while it is being typed. */
export function showAmount(a: string): string {
  if (!a) return '₹0';
  const [i, f] = a.split('.');
  return `${rupees(Number(i))}${f === undefined ? '' : `.${f}`}`;
}
