import React, { useMemo } from 'react';
import { View } from 'react-native';
import { dateShort, rupees } from '../data/format';
import { groupTotals } from '../data/ledger';
import { stageTotals } from '../data/stages';
import { useData } from '../data/store';
import { Pic } from '../icons/Icon';
import { categoryIcon } from '../icons/names';
import { Btn, Card, Empty, Head, Page, Row, Sub, T } from '../ui';
import type { Props } from '../ui/nav';
import { stagePic, stageText } from '../components/house/look';
import { PostCard } from '../components/house/PostCard';
import { EntryRow } from '../components/money/EntryRow';

/** One stage: what it cost, on what, its photos and its entries. */
export function Stage({ navigation, route }: Props<'Stage'>) {
  const d = useData();
  const { id } = route.params;
  const x = useMemo(() => stageTotals(d).list.find((s) => s.stage.id === id), [d, id]);
  const mine = useMemo(() => d.entries.filter((e) => e.stageId === id), [d.entries, id]);
  const cats = useMemo(() => groupTotals(mine, (e) => e.category), [mine]);
  const names = useMemo(() => new Map(d.people.map((p) => [p.id, p.name])), [d.people]);
  if (!x)
    return (
      <Page title="Stage" onBack={navigation.goBack}>
        <Empty icon="site" title="Not found" text="This stage was removed." />
      </Page>
    );
  const posts = d.posts.filter((p) => p.stageId === id);
  const open = (e: string) => navigation.navigate('Entry', { id: e });
  return (
    <Page
      title={x.stage.name}
      onBack={navigation.goBack}
      more={() => navigation.navigate('EditStages')}
      footer={
        <>
          <Btn
            title="Add photo"
            kind="soft"
            onPress={() => navigation.navigate('AddPost', { stageId: id })}
            style={{ flex: 1 }}
          />
          <Btn
            title="Add payment"
            onPress={() => navigation.navigate('AddEntry', { stageId: id })}
            style={{ flex: 1 }}
          />
        </>
      }
    >
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Pic name={stagePic(x.stage.name)} size={68} />
        <T w="bold" size={34} numberOfLines={1} adjustsFontSizeToFit>
          {rupees(x.spent)}
        </T>
        <Sub>{stageText(x)}</Sub>
      </View>
      {cats.length > 1 && (
        <>
          <Head title="What the money was for" />
          <Card pad={2} style={{ paddingHorizontal: 14 }}>
            {cats.map((c, i) => (
              <Row
                key={c.key}
                icon={categoryIcon(c.key)}
                title={c.key || 'No category'}
                value={rupees(c.total)}
                last={i === cats.length - 1}
              />
            ))}
          </Card>
        </>
      )}
      {posts.length > 0 && (
        <>
          <Head title="Notes and photos" />
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </>
      )}
      <Head title="Entries" right={String(mine.length)} />
      {mine.length ? (
        <Card pad={2} style={{ paddingHorizontal: 14 }}>
          {mine.map((e, i) => (
            <EntryRow
              key={e.id}
              entry={e}
              when={dateShort(e.date)}
              person={names.get(e.personId ?? '')}
              onOpen={open}
              last={i === mine.length - 1}
            />
          ))}
        </Card>
      ) : (
        <Card>
          <Sub>Nothing in this stage yet.</Sub>
        </Card>
      )}
    </Page>
  );
}
