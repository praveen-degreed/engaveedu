import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Linking, View } from 'react-native';
import { today } from '../data/format';
import { deletePhoto, getPhoto, photoUri } from '../data/photos';
import { stagesOf } from '../data/stages';
import { addPost, useData } from '../data/store';
import { Btn, Card, Chips, Field, Head, IconBtn, Page, Sub } from '../ui/kit';
import { useLeaveGuard } from '../ui/leave';
import type { Props } from '../ui/nav';
import { C } from '../ui/theme';
import { DateField } from './parts/people/DateField';
import { showError } from './parts/people/bits';

const drop = (names: string[]) => {
  for (const x of names)
    try {
      deletePhoto(x);
    } catch {
      /* a leftover file does no harm */
    }
};
export function AddPost({ navigation, route }: Props<'AddPost'>) {
  const { house } = useData();
  const stages = stagesOf(house);
  const [stage, setStage] = useState(route.params?.stageId ?? house.stage ?? '');
  const [start] = useState(stage);
  const stageId = stages.some((s) => s.id === stage) ? stage : '';
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useLeaveGuard(!!title.trim() || !!note.trim() || photos.length > 0);
  // Photos are copied into the app when taken. If the post is never saved, those copies are removed.
  const unsaved = useRef<string[]>([]);
  useEffect(() => () => drop(unsaved.current), []);
  const keep = (list: string[]) => {
    unsaved.current = list;
    setPhotos(list);
  };
  const add = async (from: 'camera' | 'gallery') => {
    try {
      const r = await getPhoto(from);
      if ('name' in r) {
        keep([...unsaved.current, r.name]);
        setError('');
      } else if (r.problem === 'denied')
        Alert.alert(
          'Camera is not allowed',
          'Allow the camera for EngaVeedu in your phone settings, or choose a photo from the gallery.',
          [
            { text: 'Not now', style: 'cancel' },
            {
              text: 'Open settings',
              onPress: () => {
                Linking.openSettings().catch(() => {});
              },
            },
          ],
        );
    } catch (e) {
      showError('Could not add the photo', e);
    }
  };
  const save = async () => {
    if (!title.trim() && !note.trim() && !photos.length) return setError('Type a title, or add a note or a photo.');
    setBusy(true);
    try {
      await addPost({ title: title.trim(), note: note.trim(), date, photos, isStage: false, stageId: stageId || null });
      unsaved.current = [];
      close();
    } catch (e) {
      setBusy(false);
      showError('Not saved. Your post is still here', e);
    }
  };
  return (
    <Page
      title="Add photo or note"
      onBack={navigation.goBack}
      footer={<Btn title="Save" busy={busy} onPress={save} style={{ flex: 1 }} />}
    >
      <Field
        label="Title"
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          setError('');
        }}
        placeholder="What happened today?"
        error={error || undefined}
      />
      <Field label="Note (optional)" value={note} onChangeText={setNote} multiline placeholder="Anything to remember" />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <DateField label="Date" value={date} onChange={setDate} last />
      </Card>
      {stages.length > 0 && (
        <>
          <Head title="Stage of the house" />
          <Chips
            value={stageId}
            onChange={setStage}
            options={[
              ...[...stages]
                .sort((a, b) => Number(b.id === start) - Number(a.id === start))
                .map((s) => ({ value: s.id, label: s.name })),
              { value: '', label: 'No stage' },
            ]}
          />
        </>
      )}
      <Head title="Photos" right="optional" />
      {photos.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {photos.map((x, i) => (
            <View key={x} style={{ width: '47%' }}>
              <Image
                source={{ uri: photoUri(x) }}
                style={{ width: '100%', height: 130, borderRadius: 16, backgroundColor: C.soft }}
                resizeMethod="resize"
                accessibilityLabel={`Photo ${i + 1}`}
              />
              <View
                style={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  borderRadius: 22,
                  backgroundColor: 'rgba(11,21,51,.75)',
                }}
              >
                <IconBtn
                  name="cross"
                  label={`Remove photo ${i + 1}`}
                  color="#fff"
                  onPress={() => {
                    keep(photos.filter((y) => y !== x));
                    drop([x]);
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Btn kind="soft" title="Take photo" onPress={() => add('camera')} style={{ flex: 1 }} />
        <Btn kind="soft" title="From gallery" onPress={() => add('gallery')} style={{ flex: 1 }} />
      </View>
      <Sub>Photos are kept only on this phone.</Sub>
    </Page>
  );
}
