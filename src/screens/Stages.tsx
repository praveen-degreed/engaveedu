import React, { useMemo, useState } from 'react';
import { rupees } from '../data/format';
import { stageOf, stageTotals } from '../data/stages';
import { useData } from '../data/store';
import { Btn, Card, Head, Page, Row, Sub, T } from '../ui';
import type { Props } from '../ui/nav';
import { stagePic, stageText } from '../components/house/look';
import { PostCard } from '../components/house/PostCard';
import { PhotoStrip } from '../components/money/PhotoStrip';

const FIRST = 5;
/** What each stage cost, and the notes and photos from the site. Opened from the stage card on Home. */
export function Stages({ navigation: nav }: Props<'Stages'>) {
  const d = useData();
  const [all, setAll] = useState(false);
  const { list, none } = useMemo(() => stageTotals(d), [d]);
  const now = list.find((x) => x.state === 'now');
  const post = () => nav.navigate('AddPost', now ? { stageId: now.stage.id } : undefined);
  // Newest first, as a house is looked at: what is being built, then what is behind it.
  const done = list.filter((x) => x.state === 'done').reverse();
  const later = list.filter((x) => x.state === 'later');
  const posts = all ? d.posts : d.posts.slice(0, FIRST);
  return (
    <Page
      title="Stages"
      onBack={nav.goBack}
      action={list.length ? 'Change' : undefined}
      onAction={() => nav.navigate('EditStages')}
    >
      {!list.length ? (
        <Card style={{ gap: 12 }}>
          <T w="semi" size={17}>
            Follow your house stage by stage
          </T>
          <Sub>
            See what each stage cost, with its photos. Tell the app the stages of your house and which one is being
            built now.
          </Sub>
          <Btn title="Set up the stages" onPress={() => nav.navigate('EditStages')} />
        </Card>
      ) : now ? (
        <Card style={{ gap: 8 }}>
          <Row
            icon={stagePic(now.stage.name)}
            title={`Now: ${now.stage.name}`}
            sub={now.stage.from ? stageText(now).replace('Building now · from', 'Since') : 'Building now'}
            onPress={() => nav.navigate('Stage', { id: now.stage.id })}
            last
          />
          <T w="bold" size={26}>
            {rupees(now.spent)}
          </T>
          <PhotoStrip photos={now.photos.slice(0, 8)} onAdd={post} />
        </Card>
      ) : (
        <Card style={{ gap: 12 }}>
          <T w="semi" size={17}>
            Which stage is being built now?
          </T>
          <Btn title="Choose the stage" onPress={() => nav.navigate('EditStages')} />
        </Card>
      )}
      {list.length > 0 && none.count > 0 && (
        <Card pad={2} style={{ paddingHorizontal: 14 }}>
          <Row
            icon="bill"
            title="No stage yet"
            sub={`${none.count} ${none.count === 1 ? 'payment' : 'payments'}. Tap to choose`}
            value={rupees(none.spent)}
            onPress={() => nav.navigate('NoStage')}
            last
          />
        </Card>
      )}
      {[['Finished stages', done] as const, ['Coming next', later] as const].map(
        ([title, group]) =>
          group.length > 0 && (
            <React.Fragment key={title}>
              <Head title={title} />
              <Card pad={2} style={{ paddingHorizontal: 14 }}>
                {group.map((x, i) => (
                  <Row
                    key={x.stage.id}
                    icon={stagePic(x.stage.name)}
                    title={x.stage.name}
                    sub={stageText(x)}
                    value={x.spent > 0 ? rupees(x.spent) : undefined}
                    onPress={() => nav.navigate('Stage', { id: x.stage.id })}
                    last={i === group.length - 1}
                  />
                ))}
              </Card>
            </React.Fragment>
          ),
      )}
      <Head title="Site notes and photos" right="+ Add" onRight={post} />
      {posts.map((p) => (
        <PostCard key={p.id} post={p} stage={stageOf(d.house, p)?.name} />
      ))}
      {!d.posts.length && (
        <Card>
          <Sub>Nothing yet. Add a photo or a note when something changes on the site.</Sub>
        </Card>
      )}
      {posts.length < d.posts.length && (
        <Btn kind="soft" title={`Show all ${d.posts.length}`} onPress={() => setAll(true)} />
      )}
    </Page>
  );
}
