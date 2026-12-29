import * as Print from 'expo-print';
import React, { useMemo, useState } from 'react';
import { dateLong, rupees, today } from '../data/format';
import { useData } from '../data/store';
import { writeWorkbook } from '../excel';
import { categoryIcon } from '../icons/names';
import { Btn, Card, Chips, Empty, Field, Head, KV, MultiChips, Page, Row, Sub, T } from '../ui/kit';
import type { Props } from '../ui/nav';
import { C } from '../ui/theme';
import { PersonSheet } from './parts/money/PersonSheet';
import {
  applyFilter,
  describeFilter,
  exportTitle,
  listHtml,
  pickData,
  totalsOf,
  WAYS,
  type Filter,
  type Way,
} from './parts/money/filter';
import { DateField } from './parts/people/DateField';
import { Toggle, showError } from './parts/people/bits';
import { XLSX, copyTemp, fileName, letScreenDraw, share, writeTemp } from './parts/people/files';
import { paidFor, periodRange, type Period } from './parts/people/statement';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'all', label: 'All dates' },
  { value: 'month', label: 'This month' },
  { value: 'last', label: 'Last month' },
  { value: 'three', label: 'Last 3 months' },
  { value: 'custom', label: 'Choose dates' },
];
const FEW = 30;
export function Export({ navigation, route }: Props<'Export'>) {
  const d = useData();
  const now = today();
  const start = route.params ?? {};
  const [period, setPeriod] = useState<Period>('all');
  const [from, setFrom] = useState(() => periodRange('month', now).from!);
  const [to, setTo] = useState(now);
  const [whose, setWhose] = useState<string | null>(start.who ?? null);
  const [picked, setPicked] = useState<string[]>(start.cats ?? []);
  const [way, setWay] = useState<Way>(start.way ?? 'all');
  const [q, setQ] = useState(start.q ?? '');
  const [out, setOut] = useState<ReadonlySet<string>>(new Set());
  const [all, setAll] = useState(false);
  const [notes, setNotes] = useState(false);
  const [people, setPeople] = useState(false);
  const [busy, setBusy] = useState<'' | 'xlsx' | 'pdf'>('');
  const who = d.people.find((p) => p.id === whose) ?? null;
  const range = period === 'custom' ? { from, to } : periodRange(period, now);
  const wrong = period === 'custom' && from > to;
  // Only categories this person has, so no choice leads to an empty list.
  const kinds = useMemo(() => {
    const mine = d.entries.filter((e) => !who || e.personId === who.id);
    const paid = paidFor(mine).map((c) => c.name);
    return [...new Set([...paid, ...mine.map((e) => e.category.trim()).filter(Boolean)])];
  }, [d.entries, who]);
  const cats = useMemo(() => picked.filter((c) => kinds.includes(c)), [picked, kinds]);
  const f: Filter = useMemo(
    () => ({ from: range.from, to: range.to, who: who?.id ?? null, cats, way, q }),
    [range.from, range.to, who, cats, way, q],
  );
  const found = useMemo(() => (wrong ? [] : applyFilter(d, f)), [d, f, wrong]);
  const list = useMemo(() => found.filter((e) => !out.has(e.id)), [found, out]);
  const left = found.length - list.length;
  const about = [describeFilter(d, f), left > 0 && `${left} ${left === 1 ? 'entry' : 'entries'} left out`]
    .filter(Boolean)
    .join(' · ');
  const flip = (id: string) =>
    setOut((o) => {
      const n = new Set(o);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const rows = all ? found : found.slice(0, FEW);
  const t = totalsOf(list);
  const names = useMemo(() => new Map(d.people.map((p) => [p.id, p.name])), [d.people]);
  const send = async (kind: 'xlsx' | 'pdf') => {
    if (busy) return;
    setBusy(kind);
    try {
      await letScreenDraw();
      const part = pickData(d, list, notes);
      const file = fileName(exportTitle(d, f), kind);
      if (kind === 'xlsx') await share(await writeTemp(file, writeWorkbook(part, about)), XLSX, file);
      else {
        const { uri } = await Print.printToFileAsync({ html: listHtml(part, about, now), width: 595, height: 842 });
        await share(await copyTemp(uri, file), 'application/pdf', file);
      }
    } catch (e) {
      showError(kind === 'xlsx' ? 'Could not make the Excel' : 'Could not make the PDF', e);
    } finally {
      setBusy('');
    }
  };
  const footer = list.length
    ? [
        <Btn
          key="x"
          title="Send as Excel"
          busy={busy === 'xlsx'}
          onPress={() => void send('xlsx')}
          style={{ flex: 1 }}
        />,
        <Btn
          key="p"
          kind="soft"
          title="Send as PDF"
          busy={busy === 'pdf'}
          onPress={() => void send('pdf')}
          style={{ flex: 1 }}
        />,
      ]
    : undefined;
  return (
    <>
      <Page title="Export" onBack={navigation.goBack} footer={footer}>
        <Head title="Dates" />
        <Chips value={period} onChange={setPeriod} options={PERIODS} />
        {period === 'custom' && (
          <Card pad={0} style={{ paddingHorizontal: 14 }}>
            <DateField label="From" value={from} onChange={setFrom} />
            <DateField label="To" value={to} onChange={setTo} last />
          </Card>
        )}
        {wrong && (
          <T size={14} color={C.bad} accessibilityLiveRegion="polite">
            The From date is after the To date. Change one of them.
          </T>
        )}
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          <KV k="Person" v={who?.name ?? 'Everyone'} onPress={() => setPeople(true)} last />
        </Card>
        {kinds.length > 1 && (
          <>
            <Head title="Categories" right={cats.length ? `${cats.length} chosen` : undefined} />
            <MultiChips all="Everything" value={cats} options={kinds} onChange={setPicked} />
          </>
        )}
        <Head title="Bills or payment method" />
        <Chips value={way} onChange={setWay} options={WAYS} />
        {!!start.q && <Field label="Search words" value={q} onChangeText={setQ} autoCorrect={false} />}
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          <Toggle
            label="Include my notes"
            text={notes ? 'Anyone you send this to can read your notes' : 'Off, because your notes are private'}
            value={notes}
            onChange={setNotes}
            last
          />
        </Card>
        <Head
          title={list.length === 1 ? '1 entry chosen' : `${list.length} entries chosen`}
          right={`Paid ${rupees(t.payment)}`}
        />
        <Sub>{about ? `Only: ${about}` : 'Everything. Nothing is left out.'}</Sub>
        {(t.bill > 0 || t.return > 0) && (
          <Sub>
            {[t.bill > 0 && `Bills ${rupees(t.bill)}`, t.return > 0 && `Returns ${rupees(t.return)}`]
              .filter(Boolean)
              .join(' · ')}
          </Sub>
        )}
        {found.length > 0 && <Sub>Tap an entry to leave it out or put it back.</Sub>}
        {found.length ? (
          <Card pad={0} style={{ paddingHorizontal: 14 }}>
            {rows.map((e, i) => (
              <Row
                key={e.id}
                icon={categoryIcon(e.category)}
                title={e.description || e.category || 'Payment'}
                sub={[
                  dateLong(e.date),
                  e.description && e.category !== e.description ? e.category : '',
                  names.get(e.personId ?? ''),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                value={rupees(e.kind === 'return' ? -e.amount : e.amount)}
                tag={out.has(e.id) ? { tone: 'bad', text: 'Left out' } : undefined}
                onPress={() => flip(e.id)}
                last={i === rows.length - 1}
              />
            ))}
          </Card>
        ) : (
          !wrong && (
            <Empty icon="bill" title="Nothing matches" text="Choose other dates, another person or more categories." />
          )
        )}
        {rows.length < found.length && (
          <Btn kind="soft" title={`Show all ${found.length}`} onPress={() => setAll(true)} />
        )}
      </Page>
      <PersonSheet
        open={people}
        onClose={() => setPeople(false)}
        value={who?.id ?? null}
        onPick={setWhose}
        title="Whose entries?"
        newKind="work"
        allowNone
        filter
      />
    </>
  );
}
