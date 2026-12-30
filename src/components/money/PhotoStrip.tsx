import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { photoUri } from '../../data/photos';
import { IconBtn, T } from '../../ui';
import { Line, Pic } from '../../icons/Icon';
import { makeStyles } from '../../ui/look';

/** A line of photos. Tap opens one full screen; onRemove adds a cross to each. */
export function PhotoStrip({
  photos,
  onRemove,
  onAdd,
  toUri = photoUri,
}: {
  photos: string[];
  /** where the picture of a name is, for one that is not saved yet */
  toUri?: (name: string) => string;
  onRemove?: (name: string) => void;
  onAdd?: () => void;
}) {
  const s = useStyles();
  const i = useSafeAreaInsets();
  const [full, setFull] = useState<string | null>(null);
  if (!photos.length && !onAdd) return null;
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 10 }}
      >
        {photos.map((p, n) => (
          <View key={p}>
            <Pressable
              onPress={() => setFull(p)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Photo ${n + 1} of ${photos.length}, open full screen`}
            >
              <Image source={{ uri: toUri(p) }} style={s.thumb} />
            </Pressable>
            {onRemove && (
              <Pressable
                onPress={() => onRemove(p)}
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${n + 1}`}
                style={s.remove}
              >
                <View style={s.cross}>
                  <Line name="cross" size={14} color="#FFFFFF" />
                </View>
              </Pressable>
            )}
          </View>
        ))}
        {onAdd && (
          <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel="Add photo" style={[s.thumb, s.add]}>
            <Pic name="camera" size={40} />
            <T size={13}>Add photo</T>
          </Pressable>
        )}
      </ScrollView>
      <Modal
        visible={full !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setFull(null)}
      >
        <View style={s.full}>
          {full !== null && (
            <Image source={{ uri: toUri(full) }} style={{ flex: 1 }} resizeMode="contain" accessibilityLabel="Photo" />
          )}
          <View style={[s.close, { top: i.top + 10 }]}>
            <IconBtn name="cross" label="Close photo" color="#FFFFFF" onPress={() => setFull(null)} />
          </View>
        </View>
      </Modal>
    </>
  );
}
const useStyles = makeStyles((look) => ({
  add: {
    backgroundColor: look.card,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: look.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { width: 104, height: 104, borderRadius: look.round(16), backgroundColor: look.soft },
  remove: { position: 'absolute', top: 0, right: 0, width: 44, height: 44, alignItems: 'flex-end', padding: 6 },
  cross: {
    width: 26,
    height: 26,
    borderRadius: look.round(13),
    backgroundColor: 'rgba(11,21,51,.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: { flex: 1, backgroundColor: '#000' },
  close: { position: 'absolute', right: 12, borderRadius: look.round(22), backgroundColor: 'rgba(11,21,51,.7)' },
}));
