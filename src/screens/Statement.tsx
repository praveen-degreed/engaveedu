import * as Print from 'expo-print';
import React, { useMemo, useRef, useState } from 'react';
import { PixelRatio, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { dateLong, today } from '../data/format';
import { useData } from '../data/store';
import { Btn, Card, Chips, Empty, MultiChips, Page, Sheet, Sub, T } from '../ui/kit';
import type { Props } from '../ui/nav';
import { C } from '../ui/theme';
import { DateField } from './parts/people/DateField';
import { StatementSheet } from './parts/people/StatementSheet';
import { Toggle, showError } from './parts/people/bits';
import { copyTemp, fileName, share } from './parts/people/files';
import {
  buildStatement,
  paidFor,
  periodRange,
  splitPages,
  statementHtml,
  type Period,
  type StatementPage,
} from './parts/people/statement';

/** Laid out at exactly 1080 real pixels, so nothing is stretched. Sizes inside are for a 360 wide page. */
const WIDTH = 1080 / PixelRatio.get();
const SCALE = WIDTH / 360;
export function Statement({ navigation, route }: Props<'Statement'>) {
  const d = useData();
  const p = d.people.find((x) => x.id === route.params.personId);
  const now = today();
  const [period, setPeriod] = useState<Period>('all');
  const [from, setFrom] = useState(() => periodRange('month', now).from!);
  const [to, setTo] = useState(now);
  const [picked, setPicked] = useState<string[]>(route.params.only ?? []);
  const [money, setMoney] = useState(true);
  const [notes, setNotes] = useState(false);
  const [busy, setBusy] = useState('');
  const [choose, setChoose] = useState(false);
  const [shot, setShot] = useState<StatementPage | null>(null);
  const host = useRef<React.ComponentRef<typeof View>>(null);
  const laidOut = useRef<(() => void) | null>(null);
  const range = period === 'custom' ? { from, to } : periodRange(period, now);
  const wrong = period === 'custom' && from > to;
  // Empty means everything. A category that was renamed or emptied meanwhile is left out.
  const kinds = useMemo(
    () => paidFor(d.entries.filter((e) => e.personId === route.params.personId)).map((c) => c.name),
    [d.entries, route.params.personId],
  );
  const only = useMemo(() => picked.filter((c) => kinds.includes(c)), [picked, kinds]);
  const s = useMemo(
    () => (p ? buildStatement(d, p, { from: range.from, to: range.to, money, notes, only }) : null),
    [d, p, range.from, range.to, money, notes, only],
  );
  const pages = useMemo(() => (s ? splitPages(s) : []), [s]);
  if (!p || !s)
    return (
      <Page title="Statement" onBack={navigation.goBack}>
        <Empty icon="people" title="Not found" text="This person was deleted. Go back to see the others." />
      </Page>
    );

  const mine = d.entries.filter((e) => e.personId === p.id);
  const hasBills = mine.some((e) => e.kind !== 'payment');
  const hasDeal = !!p.deal && p.deal.agreed > 0;
  const whole = { days: s.days, carried: s.opening, no: 1, of: 1 };
  const isPeriod = period !== 'all';
  const title = `${p.name} ${only.length === 1 ? `${only[0]} ` : ''}statement`;
  const sendPdf = async () => {
    if (busy) return;
    setBusy('pdf');
    try {
      const { uri } = await Print.printToFileAsync({ html: statementHtml(s, isPeriod, now), width: 595, height: 842 });
      await share(await copyTemp(uri, fileName(`${title} ${dateLong(now)}`, 'pdf')), 'application/pdf', title);
    } catch (e) {
      showError('Could not make the PDF', e);
    } finally {
      setBusy('');
    }
  };
  const sendPicture = async (page: StatementPage) => {
    if (busy) return;
    setBusy(`n${page.no}`);
    try {
      await new Promise<void>((done, fail) => {
        const t = setTimeout(() => fail(new Error('The picture took too long. Try again, or send the PDF.')), 8000);
        laidOut.current = () => {
          clearTimeout(t);
          requestAnimationFrame(() => requestAnimationFrame(() => done()));
        };
        setShot(page);
      });
      const uri = await captureRef(host, { format: 'png', result: 'tmpfile' });
      const part = page.of > 1 ? ` ${page.no} of ${page.of}` : '';
      await share(
        await copyTemp(uri, fileName(`${title}${part} ${dateLong(now)}`, 'png')),
        'image/png',
        `${title}${part}`,
      );
    } catch (e) {
      showError('Could not make the picture', e);
    } finally {
      laidOut.current = null;
      setShot(null);
      setBusy('');
    }
  };
  const many = pages.length > 1;
  const ready = !wrong && s.lineCount > 0;
  const picture = (
    <Btn
      key="pic"
      kind={many ? 'soft' : 'main'}
      title="Send as picture"
      busy={busy.startsWith('n')}
      onPress={() => (many ? setChoose(true) : sendPicture(pages[0]))}
      style={{ flex: 1 }}
    />
  );
  const pdf = (
    <Btn
      key="pdf"
      kind={many ? 'main' : 'soft'}
      title="Send as PDF"
      busy={busy === 'pdf'}
      onPress={sendPdf}
      style={{ flex: 1 }}
    />
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.ground }}>
      {/* Drawn behind the page only while a picture is made. */}
      {shot && (
        <View
          key={shot.no}
          ref={host}
          collapsable={false}
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          onLayout={() => laidOut.current?.()}
          style={{ position: 'absolute', top: 0, left: 0, width: WIDTH, backgroundColor: '#fff' }}
        >
          <StatementSheet s={s} page={shot} period={isPeriod} k={SCALE} madeOn={now} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Page
          title="Send statement"
          onBack={navigation.goBack}
          footer={ready ? (many ? [picture, pdf] : [pdf, picture]) : undefined}
        >
          <Chips
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'all', label: 'All' },
              { value: 'month', label: 'This month' },
              { value: 'last', label: 'Last month' },
              { value: 'three', label: 'Last 3 months' },
              { value: 'custom', label: 'Choose dates' },
            ]}
          />
          {period === 'custom' && (
            <Card pad={0} style={{ paddingHorizontal: 14 }}>
              <DateField label="From" value={from} onChange={setFrom} />
              <DateField label="To" value={to} onChange={setTo} last />
            </Card>
          )}
          {kinds.length > 1 && (
            <>
              <T w="semi" size={14}>
                What was the money for?
              </T>
              <MultiChips all="Everything" value={only} options={kinds} onChange={setPicked} />
            </>
          )}
          {wrong && (
            <T size={14} color={C.bad} accessibilityLiveRegion="polite">
              The From date is after the To date. Change one of them.
            </T>
          )}
          <Card pad={0} style={{ paddingHorizontal: 14 }}>
            {(hasBills || hasDeal) && !only.length && (
              <Toggle
                label={hasBills ? 'Show bills and returns' : 'Show agreed price'}
                text="Also shows what is still to pay"
                value={money}
                onChange={setMoney}
              />
            )}
            <Toggle
              label="Show my notes"
              text={notes ? `${p.name} will be able to read your notes` : 'Off, because your notes are private'}
              value={notes}
              onChange={setNotes}
              last
            />
          </Card>
          {!wrong &&
            (s.lineCount > 0 ? (
              <>
                <Sub>
                  {many
                    ? `This is what ${p.name} will see. It is long, so PDF is easier to read. As pictures it becomes ${pages.length} parts.`
                    : `This is what ${p.name} will see.`}
                </Sub>
                <Card pad={0} style={{ overflow: 'hidden' }}>
                  <StatementSheet s={s} page={whole} period={isPeriod} madeOn={now} />
                </Card>
              </>
            ) : (
              <Empty
                icon="bill"
                title={mine.length ? 'Nothing to show here' : 'No payments yet'}
                text={
                  mine.length
                    ? 'Choose other dates or categories, or tap All.'
                    : 'Record a payment first. Then you can send it here.'
                }
              />
            ))}
        </Page>
      </View>
      <Sheet open={choose} onClose={() => setChoose(false)} title={`${pages.length} pictures`}>
        <Sub>The phone can share one picture at a time. Send them one by one, or send one PDF.</Sub>
        {pages.map((x) => {
          const a = x.days[0]?.date;
          const z = x.days[x.days.length - 1]?.date;
          return (
            <View key={x.no} style={{ gap: 6 }}>
              <Sub>{a && z ? `${dateLong(a)} to ${dateLong(z)}` : ''}</Sub>
              <Btn
                kind="soft"
                title={`Send picture ${x.no} of ${x.of}`}
                busy={busy === `n${x.no}`}
                onPress={() => sendPicture(x)}
              />
            </View>
          );
        })}
        <Btn title="Send as PDF" busy={busy === 'pdf'} onPress={sendPdf} />
      </Sheet>
    </View>
  );
}
