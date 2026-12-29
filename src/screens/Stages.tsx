import React, { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { today } from '../data/format';
import { stagesOf, startStage, stageTotals, suggestStages } from '../data/stages';
import { getData, newId, saveHouse, useData } from '../data/store';
import type { Stage } from '../data/types';
import { Btn, Card, Field, Page, Row, Sheet, Sub } from '../ui/kit';
import type { Props } from '../ui/nav';
import { stagePic, stageText } from './parts/house/look';
import { KeyboardSpace } from './parts/money/KeyboardSpace';
import { cleanName, sameName, saveFailed } from './parts/money/util';
import { DateField } from './parts/people/DateField';

/** The stages of this house in building order. The first time, a list is suggested and nothing is saved until the person agrees. */
export function Stages({ navigation }: Props<'Stages'>) {
  const d = useData();
  const saved = stagesOf(d.house);
  const [draft, setDraft] = useState(() => (saved.length ? null : suggestStages(d.posts, newId)));
  const stages = draft?.stages ?? saved;
  const now = draft ? draft.stage : d.house.stage;
  const own = !!draft && d.posts.some((p) => p.isStage);
  const [open, setOpen] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [from, setFrom] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const views = stageTotals({ ...d, house: { ...d.house, stages, stage: now } }).list;
  const clean = cleanName(name);
  const at = stages.findIndex((s) => s.id === id);
  const error = !clean
    ? 'Type a name for the stage.'
    : stages.some((s) => s.id !== id && sameName(s.name, clean))
      ? 'You already have a stage with this name.'
      : undefined;
  /** While the list is only suggested, changes stay on this screen. */
  const put = async (next: Stage[], current: string | undefined) => {
    if (draft) {
      setDraft({ stages: next, stage: current ?? '' });
      return true;
    }
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      await saveHouse({ stages: next, stage: current });
      return true;
    } catch {
      saveFailed();
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const show = (s?: Stage) => {
    setId(s?.id ?? null);
    setName(s?.name ?? '');
    setFrom(s?.from ?? '');
    setTried(false);
    setOpen(true);
  };
  const save = async () => {
    setTried(true);
    if (error) return;
    const next = id
      ? stages.map((s) => (s.id === id ? { ...s, name: clean, from } : s))
      : [...stages, { id: newId(), name: clean, from: '' }];
    if (await put(next, now)) setOpen(false);
  };
  const build = async () => {
    const named = stages.map((s) => (s.id === id && !error ? { ...s, name: clean, from } : s));
    if (await put(startStage(named, id!, today()), id!)) setOpen(false);
  };
  const move = (by: number) => {
    const next = [...stages];
    const [s] = next.splice(at, 1);
    next.splice(at + by, 0, s);
    void put(next, now);
  };
  const remove = () => {
    const used = draft ? 0 : d.entries.filter((e) => e.stageId === id).length;
    Alert.alert(
      `Remove ${stages[at].name}?`,
      used
        ? `${used} ${used === 1 ? 'entry stays' : 'entries stay'} in the app, but will have no stage.`
        : 'No entry uses it. You can add it again later.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            if (
              await put(
                stages.filter((s) => s.id !== id),
                now === id ? undefined : now,
              )
            )
              setOpen(false);
          },
        },
      ],
    );
  };
  const use = async () => {
    if (!draft || lock.current) return;
    if (stages.length && !stages.some((s) => s.id === now))
      return Alert.alert(
        'Which stage are you building now?',
        'Tap that stage in the list, then tap We are building this now.',
      );
    lock.current = true;
    setBusy(true);
    try {
      const { stages: list, stage } = draft;
      await saveHouse({ stages: stage ? startStage(list, stage, today()) : list, stage: stage || undefined });
      if (getData().entries.some((e) => !e.stageId)) navigation.replace('NoStage');
      else navigation.goBack();
    } catch {
      saveFailed();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Page
      title="Stages of your house"
      onBack={navigation.goBack}
      action="+ Add"
      onAction={() => show()}
      footer={draft ? <Btn title="Use these stages" onPress={use} busy={busy} style={{ flex: 1 }} /> : undefined}
    >
      <Sub>
        {draft
          ? `${own ? 'This list starts from the stages you noted before. ' : ''}${now ? 'Tap a stage to rename it, remove it, or say that you are building it now.' : 'Tap the stage you are building now. You can also rename or remove any of them.'} Nothing is saved until you tap Use these stages.`
          : 'New payments go into the stage you are building now. Tap a stage to change it.'}
      </Sub>
      <Card pad={2} style={{ paddingHorizontal: 14 }}>
        {views.map((x, i) => (
          <Row
            key={x.stage.id}
            icon={stagePic(x.stage.name)}
            title={`${i + 1}. ${x.stage.name}`}
            sub={stageText(x)}
            tag={x.state === 'now' ? { tone: 'ok', text: 'Now' } : undefined}
            onPress={() => show(x.stage)}
            last={i === views.length - 1}
          />
        ))}
        {!views.length && (
          <View style={{ padding: 14 }}>
            <Sub>No stages. Tap Add to make one.</Sub>
          </View>
        )}
      </Card>
      <Sheet open={open} onClose={() => setOpen(false)} title={id ? 'Change stage' : 'New stage'}>
        {!!id && id !== now && <Btn title="We are building this now" onPress={build} busy={busy} />}
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={30}
          placeholder="Like Plastering"
          autoCapitalize="sentences"
          error={tried ? error : undefined}
        />
        {!!id &&
          (from ? (
            <Card pad={0} style={{ paddingHorizontal: 14 }}>
              <DateField label="Started on" value={from} onChange={setFrom} last />
            </Card>
          ) : (
            <Btn title="Add the start date" kind="soft" onPress={() => setFrom(today())} />
          ))}
        <Btn title="Save" kind={id && id !== now ? 'soft' : 'main'} onPress={save} busy={busy} />
        {!!id && (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {at > 0 && <Btn title="Move up" kind="soft" onPress={() => move(-1)} busy={busy} style={{ flex: 1 }} />}
            {at < stages.length - 1 && (
              <Btn title="Move down" kind="soft" onPress={() => move(1)} busy={busy} style={{ flex: 1 }} />
            )}
          </View>
        )}
        {!!id && <Btn title="Remove" kind="danger" onPress={remove} busy={busy} />}
        <KeyboardSpace />
      </Sheet>
    </Page>
  );
}
