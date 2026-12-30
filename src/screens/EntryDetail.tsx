import React, { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { dateLong, isoDate, rupees, when } from '../data/format';
import { stageOf } from '../data/stages';
import { deleteEntry, useData } from '../data/store';
import type { Entry } from '../data/types';
import { Pic } from '../icons/Icon';
import { categoryIcon } from '../icons/names';
import { Btn, Card, Empty, Head, KV, Menu, Page, say, Sub, T, Tag } from '../ui';
import type { Props } from '../ui/nav';
import { makeStyles } from '../ui/look';
import { PhotoStrip } from '../components/money/PhotoStrip';
import { ReceiptSheet } from '../components/money/ReceiptSheet';
import { dropUnusedPhotos } from '../data/photos';
import { KIND_LABEL } from '../data/ledger';

export function EntryDetail({ navigation, route }: Props<'Entry'>) {
  const s = useStyles();
  const d = useData();
  const [closing, setClosing] = useState<Entry | null>(null);
  const [receipt, setReceipt] = useState(false);
  const [menu, setMenu] = useState(false);
  const lock = useRef(false);
  // While a deleted entry's page slides away it keeps showing what it showed.
  const e = d.entries.find((x) => x.id === route.params.id) ?? closing;
  if (!e)
    return (
      <Page title="Entry" onBack={navigation.goBack}>
        <Empty
          icon="bill"
          title="This entry is gone"
          text="It was deleted."
          action="Go back"
          onAction={navigation.goBack}
        />
      </Page>
    );
  const person = d.people.find((p) => p.id === e.personId);
  const stage = stageOf(d.house, e);
  const edit = () => navigation.navigate('AddEntry', { id: e.id });
  const copy = () => navigation.navigate('AddEntry', { copyOf: e.id });
  const remove = async () => {
    if (lock.current) return;
    lock.current = true;
    setClosing(e);
    try {
      await deleteEntry(e.id);
    } catch {
      lock.current = false;
      setClosing(null);
      Alert.alert('Could not delete', 'The entry is still here. Please try again.');
      return;
    }
    dropUnusedPhotos(e.photos);
    say('Entry deleted');
    navigation.goBack();
  };
  const ask = () =>
    Alert.alert(
      'Delete this entry?',
      `${e.description || e.category}, ${rupees(e.amount)}. ${e.photos.length ? 'Its photos are deleted too. ' : ''}You cannot undo this.`,
      [
        { text: 'Keep it', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: remove },
      ],
    );
  const added = new Date(e.createdAt);
  const repeat = e.kind === 'payment' ? 'Pay again' : 'Copy entry';
  return (
    <Page
      title={KIND_LABEL[e.kind]}
      onBack={navigation.goBack}
      more={() => setMenu(true)}
      footer={
        <>
          <Btn
            title={e.kind === 'payment' ? 'Share receipt' : repeat}
            kind="soft"
            onPress={e.kind === 'payment' ? () => setReceipt(true) : copy}
            busy={!!closing}
            style={{ flex: 1 }}
          />
          <Btn title="Edit" onPress={edit} busy={!!closing} style={{ flex: 1 }} />
        </>
      }
    >
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Pic name={categoryIcon(e.category)} size={68} />
        <T w="bold" size={36} numberOfLines={1} adjustsFontSizeToFit>
          {rupees(e.kind === 'return' ? -e.amount : e.amount)}
        </T>
        <Sub>{[dateLong(e.date), e.method].filter(Boolean).join(' · ')}</Sub>
        {e.kind === 'bill' && <Tag tone="warn">Owed, not spending yet</Tag>}
        {e.kind === 'return' && <Tag tone="ok">Lowers what you owe</Tag>}
      </View>
      <Card pad={2} style={{ paddingHorizontal: 14 }}>
        <KV
          k={{ payment: 'Paid to', bill: 'Bill from', return: 'Returned to' }[e.kind]}
          v={person?.name ?? 'Not named'}
          onPress={person ? () => navigation.navigate('Person', { id: person.id }) : undefined}
        />
        <KV k="For">
          <T w="semi" style={s.value}>
            {e.description || 'None'}
          </T>
        </KV>
        <KV k="Category" v={e.category || 'None'} />
        {stage && <KV k="Stage" v={stage.name} />}
        {e.kind === 'payment' && !e.method && (
          <KV k="Method" onPress={edit}>
            <Tag tone="warn">Missing, choose</Tag>
          </KV>
        )}
        {!!e.upiRef && <KV k="UPI number" v={e.upiRef} />}
        {!!e.note && (
          <KV k="Note">
            <T style={s.value}>{e.note}</T>
          </KV>
        )}
        <KV k="Added on" v={Number.isNaN(added.getTime()) ? 'Not known' : dateLong(isoDate(added))} last />
      </Card>
      {e.photos.length > 0 && (
        <>
          <Head title={e.photos.length === 1 ? 'Photo' : 'Photos'} right="Tap to open" />
          <PhotoStrip photos={e.photos} />
        </>
      )}
      {!!e.history?.length && (
        <>
          <Head title="Changes" right={`${e.history.length} ${e.history.length === 1 ? 'edit' : 'edits'}`} />
          <Card pad={0} style={{ paddingHorizontal: 14 }}>
            {e.history.map((h, i) => (
              <View key={`${h.at}${i}`} style={[s.change, i > 0 && s.line]}>
                <Sub>{when(h.at)}</Sub>
                {h.what.map((w) => (
                  <T key={w.field} size={14} accessibilityLabel={`${w.field} changed from ${w.from} to ${w.to}`}>
                    <T w="semi" size={14}>
                      {w.field}:{' '}
                    </T>
                    {w.from} to {w.to}
                  </T>
                ))}
              </View>
            ))}
          </Card>
        </>
      )}
      <Menu
        open={menu}
        onClose={() => setMenu(false)}
        title={KIND_LABEL[e.kind]}
        items={[
          { icon: 'wallet', title: repeat, sub: 'Starts a new entry from this one', onPress: copy },
          { icon: 'other', title: 'Delete', sub: 'Asks first, then removes it for good', onPress: ask },
        ]}
      />
      {e.kind === 'payment' && (
        <ReceiptSheet
          open={receipt}
          onClose={() => setReceipt(false)}
          entry={e}
          person={person?.name}
          house={d.house.name}
        />
      )}
    </Page>
  );
}
const useStyles = makeStyles((look) => ({
  value: { textAlign: 'right', flexShrink: 1 },
  change: { paddingVertical: 12, gap: 4 },
  line: { borderTopWidth: 1, borderTopColor: look.line },
}));
