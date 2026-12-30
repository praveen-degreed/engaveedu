import React, { useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dateLong } from '../../data/format';
import { deletePhoto, photoUri } from '../../data/photos';
import { deletePost } from '../../data/store';
import type { Post } from '../../data/types';
import { Card, IconBtn, showError, Sub, T } from '../../ui';
import { useLook } from '../../ui/look';
import { weekday } from '../../data/days';

/** One note from the site with its photos. Tap a photo to see it full screen and swipe to the others. */
export function PostCard({ post: p, stage }: { post: Post; stage?: string }) {
  const look = useLook();
  const [at, setAt] = useState<number | null>(null);
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const one = p.photos.length === 1;
  const remove = () =>
    Alert.alert(
      `Delete ${p.title || 'this note'}?`,
      p.photos.length ? 'Its photos are deleted from this app too. This cannot be undone.' : 'This cannot be undone.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePost(p.id);
            } catch (e) {
              return showError('Could not delete', e);
            }
            for (const x of p.photos)
              try {
                deletePhoto(x);
              } catch {
                /* the note is gone; a leftover file does no harm */
              }
          },
        },
      ],
    );
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T w="semi" size={16}>
            {p.title || 'Site photo'}
          </T>
          <Sub>{[`${weekday(p.date)}, ${dateLong(p.date)}`, stage].filter(Boolean).join(' · ')}</Sub>
        </View>
        <IconBtn name="cross" label={`Delete ${p.title || 'note'}`} color={look.sub} onPress={remove} />
      </View>
      {!!p.note && <T>{p.note}</T>}
      {p.photos.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {p.photos.map((x, i) => (
            <Pressable
              key={x}
              onPress={() => setAt(i)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Open photo ${i + 1} of ${p.photos.length}`}
              style={{ width: one ? '100%' : '48.5%' }}
            >
              <Image
                source={{ uri: photoUri(x) }}
                style={{
                  width: '100%',
                  height: one ? 210 : 130,
                  borderRadius: look.round(16),
                  backgroundColor: look.soft,
                }}
                resizeMode="cover"
                resizeMethod="resize"
              />
            </Pressable>
          ))}
        </View>
      )}
      <Modal
        visible={at !== null}
        transparent={false}
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setAt(null)}
      >
        {at !== null && (
          <View style={{ flex: 1, backgroundColor: '#000' }}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: at * width, y: 0 }}
            >
              {p.photos.map((x, i) => (
                <Image
                  key={x}
                  source={{ uri: photoUri(x) }}
                  style={{ width, height }}
                  resizeMode="contain"
                  accessibilityLabel={`Photo ${i + 1} of ${p.photos.length}`}
                />
              ))}
            </ScrollView>
            <View
              style={{
                position: 'absolute',
                top: inset.top + 8,
                right: 12,
                borderRadius: look.round(22),
                backgroundColor: 'rgba(11,21,51,.75)',
              }}
            >
              <IconBtn name="cross" label="Close photo" color="#FFFFFF" onPress={() => setAt(null)} />
            </View>
          </View>
        )}
      </Modal>
    </Card>
  );
}
