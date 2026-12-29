import { dateShort, rupees } from '../../data/format';
import type { AppData } from '../../data/types';
import type { PicName } from '../../icons/names';
import { findPayee } from '../../payments/names';
import type { PaymentRead } from '../../payments/readPayment';
import { findSaved } from '../../payments/repeat';
import { changeForm, firstForm, type Form } from '../add-entry/form';

// The rules of the Check payment screen, without anything that is drawn, so they can be tested.

export interface HouseData {
  id: string;
  data: AppData;
}

/** The form as the picture fills it in. What could not be read stays empty; the day is then today. */
export function formFrom(d: AppData, read: PaymentRead): Form {
  const filled: Partial<Form> = {
    personId: findPayee(d.people, read.name)?.id ?? null,
    amount: read.amount ? String(read.amount) : '',
    method: read.method,
    ...(read.date ? { date: read.date } : {}),
  };
  return changeForm(d, firstForm(d, undefined, false, {}), filled, false);
}

export interface Saved {
  entryId: string;
  /** only when it is in another house */
  house: string;
  title: string;
  text: string;
}
/** Looks for this payment in every house, the open one first. */
export function findInHouses(open: string, houses: HouseData[], read: PaymentRead): Saved | null {
  const inOrder = [...houses].sort((a, b) => Number(b.id === open) - Number(a.id === open));
  for (const h of inOrder) {
    const found = findSaved(h.data, { ...read, personId: findPayee(h.data.people, read.name)?.id ?? null });
    // Two houses can have the same amount on the same day, so in another house only the UPI number counts.
    if (!found || (!found.certain && h.id !== open)) continue;
    const { entry, certain } = found;
    const person = h.data.people.find((p) => p.id === entry.personId)?.name;
    const house = h.id === open ? '' : h.data.house.name || 'another house';
    const what = `${rupees(entry.amount)}${person ? ` to ${person}` : ''} on ${dateShort(entry.date)}${house ? `, in ${house}` : ''}`;
    return {
      entryId: entry.id,
      house,
      title: certain ? 'This payment is already saved' : 'You may have saved this already',
      text: certain
        ? `The UPI number is the same as ${what}.`
        : `You have ${what}. Look at it before you add this one.`,
    };
  }
  return null;
}

/** The most important thing to look at before saving, or null when all was read well. */
export function noticeFor(
  read: PaymentRead,
  method: Form['method'],
): { icon: PicName; title: string; text: string } | null {
  const say = (icon: PicName, title: string, text: string) => ({ icon, title, text });
  if (read.state === 'failed')
    return say('bill', 'This payment failed', 'Your picture says the money was not sent. Save it only if you paid.');
  if (read.state === 'pending')
    return say('bill', 'This payment is not finished', 'Look in your payment app. Save it when the money has gone.');
  if (read.state === 'received')
    return say('wallet', 'This looks like money you received', 'Save it here only if you paid it to someone.');
  if (!read.amount)
    return say('camera', 'We could not read the amount', 'Your picture is kept as proof. Type the amount above.');
  if (!read.sure) return say('camera', 'Check the amount', 'It was hard to read. Compare it with your picture below.');
  const missing = [!read.date && 'the date', !read.name && 'the name', !method && 'how you paid'].filter(Boolean);
  return missing.length
    ? say('camera', 'We could not read everything', `Your picture is kept as proof. Check ${missing.join(' and ')}.`)
    : null;
}
