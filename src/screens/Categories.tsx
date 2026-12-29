import React, { useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { rupees } from '../data/format';
import { groupTotals } from '../data/ledger';
import { getData, renameCategory, saveCategories, useData } from '../data/store';
import { categoryIcon } from '../icons/names';
import { Btn, Card, Empty, Field, Page, Row, Sheet, Sub } from '../ui/kit';
import type { Props } from '../ui/nav';
import { KeyboardSpace } from './parts/money/KeyboardSpace';
import { cleanName, sameName, saveFailed } from './parts/money/util';

/** Reports find labour by this exact name, so renaming it would turn the labour share into zero. */
const FIXED = 'Labour';
export function Categories({ navigation }: Props<'Categories'>) {
  const { categories, entries } = useData();
  const lock = useRef(false);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [hint, setHint] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const totals = useMemo(
    () => new Map(groupTotals(entries, (e) => e.category).map((x) => [x.key, x.total])),
    [entries],
  );
  const used = from === null ? 0 : entries.filter((e) => e.category === from).length;
  const clean = cleanName(name);
  const error = !clean
    ? 'Type a name for the category.'
    : categories.some((c) => c.name !== from && sameName(c.name, clean))
      ? 'You already have a category with this name. Choose another name.'
      : undefined;
  const show = (c?: { name: string; hint: string }) => {
    setFrom(c?.name ?? null);
    setName(c?.name ?? '');
    setHint(c?.hint ?? '');
    setTried(false);
    setOpen(true);
  };
  const run = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await work();
      setOpen(false);
    } catch {
      saveFailed();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const save = () => {
    setTried(true);
    if (error) return;
    const h = hint.trim();
    void run(async () => {
      if (from === null) {
        await saveCategories([...getData().categories, { name: clean, hint: h }]);
        return;
      }
      if (clean !== from) {
        await renameCategory(from, clean);
        setFrom(clean);
      }
      if (getData().categories.find((c) => c.name === clean)?.hint !== h)
        await saveCategories(getData().categories.map((c) => (c.name === clean ? { ...c, hint: h } : c)));
    });
  };
  const remove = () =>
    Alert.alert(`Delete ${from}?`, 'No entry uses it. You can add it again later.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void run(async () => {
            if (getData().entries.some((e) => e.category === from)) return;
            await saveCategories(getData().categories.filter((c) => c.name !== from));
          }),
      },
    ]);
  return (
    <Page title="Categories" onBack={navigation.goBack} action="+ New" onAction={() => show()}>
      {categories.length ? (
        <Card pad={4} style={{ paddingHorizontal: 14 }}>
          {categories.map((c, i) => (
            <Row
              key={c.name}
              icon={categoryIcon(c.name)}
              title={c.name}
              sub={c.hint}
              value={totals.has(c.name) ? rupees(totals.get(c.name)!) : undefined}
              onPress={() => show(c)}
              last={i === categories.length - 1}
            />
          ))}
        </Card>
      ) : (
        <Empty
          icon="other"
          title="No categories"
          text="Add one to sort your spending."
          action="Add a category"
          onAction={() => show()}
        />
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={from === null ? 'New category' : 'Change category'}>
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={40}
          editable={from !== FIXED}
          placeholder="Name of the category"
          autoCapitalize="sentences"
          error={tried ? error : undefined}
          hint={
            from === FIXED
              ? 'This name stays, because reports use it for the labour share.'
              : used
                ? `The new name also shows on ${used === 1 ? '1 entry' : `${used} entries`}.`
                : undefined
          }
        />
        <Field
          label="What goes in it (optional)"
          value={hint}
          onChangeText={setHint}
          maxLength={80}
          placeholder="A few words to help you choose"
        />
        <Btn title="Save" onPress={save} busy={busy} />
        {from !== null &&
          (used ? (
            <Sub style={{ textAlign: 'center' }}>
              {used === 1 ? '1 entry uses' : `${used} entries use`} this category, so it cannot be deleted.
            </Sub>
          ) : (
            <Btn title="Delete" kind="danger" onPress={remove} busy={busy} />
          ))}
        <KeyboardSpace />
      </Sheet>
    </Page>
  );
}
