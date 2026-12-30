import React, { createContext, useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { dateLong, dateShort, rupees } from '../../data/format';
import { T } from '../../ui';
import { LookOf } from '../../ui/look';
import { PAPER, PAPER_BAND } from '../../ui/looks';
import { lineInfo, onlyText, periodText, type Statement, type StatementPage, totals } from '../../reports/statement';
import { weekday } from '../../data/days';

/** How much larger than on a phone everything is drawn. */
const Scale = createContext(1);
function X({ size = 12, ...p }: React.ComponentProps<typeof T>) {
  return <T {...p} size={size * useContext(Scale)} allowFontScaling={false} />;
}

/** The white statement itself: shown on screen and turned into a picture. k scales every size, so a picture is 1080 pixels wide on any phone. */
export function StatementSheet({
  s,
  page,
  period,
  k = 1,
  madeOn,
}: {
  s: Statement;
  page: StatementPage;
  period: boolean;
  k?: number;
  madeOn: string;
}) {
  const cell = { paddingVertical: 6 * k };
  const col = { date: { width: 54 * k }, amount: { width: 74 * k }, so: { width: 78 * k } };
  const right = { textAlign: 'right' } as const;
  const first = page.no === 1;
  const end = page.no === page.of;
  return (
    <LookOf look={PAPER}>
      <Scale.Provider value={k}>
        <View style={{ backgroundColor: PAPER.card, padding: 14 * k }}>
          <View style={{ flexDirection: 'row', gap: 8 * k }}>
            <X w="bold" size={18} style={{ flex: 1 }}>{`Payments to ${s.person}`}</X>
            {page.of > 1 && <X w="semi" size={13} color={PAPER.accent}>{`${page.no} of ${page.of}`}</X>}
          </View>
          {!!s.house && <X size={13} color={PAPER.sub}>{`House: ${s.house}`}</X>}
          <X size={13} color={PAPER.sub}>
            {periodText(s)}
          </X>
          {s.only.length > 0 && (
            <X w="semi" size={13}>
              {onlyText(s)}
            </X>
          )}
          <View
            style={[
              st.row,
              {
                gap: 6 * k,
                backgroundColor: PAPER_BAND.bg,
                borderRadius: 6 * k,
                padding: 6 * k,
                marginTop: 10 * k,
                marginHorizontal: -6 * k,
              },
            ]}
          >
            <X w="semi" color={PAPER_BAND.ink} size={11} style={col.date}>
              Date
            </X>
            <X w="semi" color={PAPER_BAND.ink} size={11} style={{ flex: 1 }}>
              For
            </X>
            <X w="semi" color={PAPER_BAND.ink} size={11} style={[col.amount, right]}>
              Amount
            </X>
            <X w="semi" color={PAPER_BAND.ink} size={11} style={[col.so, right]}>
              Paid so far
            </X>
          </View>
          {(first ? period && page.carried > 0 : true) && (
            <View style={[st.row, cell, { gap: 6 * k }]}>
              <X w="semi" style={{ flex: 1 }}>
                {first ? 'Paid before this period' : `From picture ${page.no - 1}`}
              </X>
              <X w="semi" style={right}>
                {rupees(page.carried)}
              </X>
            </View>
          )}
          {page.days.map((d, di) => (
            <View key={`${d.date}${di}`} style={{ borderTopWidth: 1, borderTopColor: PAPER.edge }}>
              {d.lines.map((l, i) => (
                <View key={l.id} style={[st.row, cell, { gap: 6 * k }]}>
                  <View style={col.date}>
                    {i === 0 && (
                      <>
                        <X w="semi">{dateShort(d.date)}</X>
                        <X size={10} color={PAPER.sub}>{`${weekday(d.date)} ${d.date.slice(0, 4)}`}</X>
                      </>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <X>{l.what}</X>
                    {!!lineInfo(l) && (
                      <X size={10} color={PAPER.sub}>
                        {lineInfo(l)}
                      </X>
                    )}
                    {!!l.note && <X size={10} color={PAPER.sub}>{`Note: ${l.note}`}</X>}
                  </View>
                  <X
                    w={l.kind === 'payment' ? 'semi' : 'medium'}
                    color={l.kind === 'payment' ? PAPER.ink : PAPER.sub}
                    style={[col.amount, right]}
                  >
                    {rupees(l.kind === 'return' ? -l.amount : l.amount)}
                  </X>
                  <X color={PAPER.sub} style={[col.so, right]}>
                    {l.running === null ? '' : rupees(l.running)}
                  </X>
                </View>
              ))}
              {d.showTotal && (
                <View style={[st.row, { gap: 6 * k, backgroundColor: PAPER.ground, paddingVertical: 4 * k }]}>
                  <View style={col.date} />
                  <X w="semi" style={{ flex: 1 }}>{`Paid on ${dateShort(d.date)}`}</X>
                  <X w="bold" style={[col.amount, right]}>
                    {rupees(d.paid)}
                  </X>
                  <View style={col.so} />
                </View>
              )}
            </View>
          ))}
          {end ? (
            <View style={{ borderTopWidth: 2, borderTopColor: PAPER_BAND.bg, marginTop: 4 * k, paddingTop: 6 * k }}>
              {totals(s, period).map((t, ti) => (
                <View key={ti} style={[st.row, { gap: 8 * k, paddingVertical: 3 * k }]}>
                  <X w={t.strong ? 'bold' : 'medium'} size={t.strong ? 15 : 13} style={{ flex: 1 }}>
                    {t.label}
                  </X>
                  <X w={t.strong ? 'bold' : 'semi'} size={t.strong ? 15 : 13}>
                    {t.value}
                  </X>
                </View>
              ))}
            </View>
          ) : (
            <X w="semi" color={PAPER.accent} style={{ marginTop: 8 * k }}>{`Continued in picture ${page.no + 1}`}</X>
          )}
          <X
            size={10}
            color={PAPER.sub}
            style={{ marginTop: 10 * k }}
          >{`Made on ${dateLong(madeOn)} with EngaVeedu`}</X>
        </View>
      </Scale.Provider>
    </LookOf>
  );
}
const st = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'flex-start' } });
