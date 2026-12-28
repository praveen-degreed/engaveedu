import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dateLong, dateShort } from '../data/format';
import { deletePhoto, photoUri } from '../data/photos';
import { deletePost, useData } from '../data/store';
import type { Post } from '../data/types';
import { Pic } from '../icons/Icon';
import { Card, Empty, IconBtn, Page, Sub, T, Tile } from '../ui/kit';
import type { Nav } from '../ui/nav';
import { C } from '../ui/theme';
import { showError } from './parts/people/bits';
import { weekday } from './parts/people/statement';

export function Site() {
  const nav = useNavigation<Nav>(); const { posts } = useData(); const [view, setView] = useState<{ photos: string[]; at: number } | null>(null);
  const { width, height } = useWindowDimensions(); const inset = useSafeAreaInsets(); const add = () => nav.navigate('AddPost');
  const stages = posts.filter((p) => p.isStage).reverse(); const days = [...new Set(posts.map((p) => p.date))];
  const remove = (p: Post) => Alert.alert(`Delete ${p.title || 'this post'}?`, p.photos.length ? 'Its photos are deleted from this app too. This cannot be undone.' : 'This cannot be undone.', [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => {
    try { await deletePost(p.id); } catch (e) { return showError('Could not delete', e); }
    for (const x of p.photos) try { deletePhoto(x); } catch { /* the post is gone; a leftover file does no harm */ }
  } }]);
  if (!posts.length) return <Page title="Site" tab action="+ Post" onAction={add}><Empty icon="site" title="No site posts yet" text="Keep photos and notes of the work, day by day. Mark when a new stage starts, like roof or plastering." action="Add the first post" onAction={add} /></Page>;
  return <Page title="Site" tab action="+ Post" onAction={add}>
    {stages.length > 0 && <Card pad={8}><ScrollView horizontal showsHorizontalScrollIndicator={false}>{stages.map((p, i) => { const now = i === stages.length - 1; return <View key={p.id} style={{ width: 104, alignItems: 'center', gap: 2, padding: 6 }} accessible accessibilityLabel={`${p.title}, ${dateLong(p.date)}${now ? ', current stage' : ', done'}`}><Pic name={now ? 'site' : 'check'} size={44} /><T w="semi" size={13} color={now ? C.blue : C.ink} numberOfLines={2} style={{ textAlign: 'center' }}>{p.title}</T><Sub>{dateShort(p.date)}</Sub></View>; })}</ScrollView></Card>}
    {days.map((d) => <React.Fragment key={d}><Sub style={{ marginBottom: -6 }}>{`${weekday(d)}, ${dateLong(d)}`}</Sub>{posts.filter((p) => p.date === d).map((p) => <Card key={p.id} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{p.isStage && <Tile name="site" />}<View style={{ flex: 1 }}><T w="semi" size={16}>{p.title || 'Site photo'}</T>{p.isStage && <Sub color={C.blue}>New stage started</Sub>}</View><IconBtn name="cross" label={`Delete ${p.title || 'post'}`} color={C.sub} onPress={() => remove(p)} /></View>
      {!!p.note && <T>{p.note}</T>}
      {p.photos.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{p.photos.map((x, i) => <Pressable key={x} onPress={() => setView({ photos: p.photos, at: i })} accessibilityRole="imagebutton" accessibilityLabel={`Open photo ${i + 1} of ${p.photos.length}`} style={{ width: p.photos.length === 1 ? '100%' : '48.5%' }}><Image source={{ uri: photoUri(x) }} style={{ width: '100%', height: p.photos.length === 1 ? 210 : 130, borderRadius: 16, backgroundColor: C.soft }} resizeMode="cover" resizeMethod="resize" /></Pressable>)}</View>}
    </Card>)}</React.Fragment>)}
    <Modal visible={!!view} transparent={false} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setView(null)}>{view && <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: view.at * width, y: 0 }}>{view.photos.map((x, i) => <Image key={x} source={{ uri: photoUri(x) }} style={{ width, height }} resizeMode="contain" accessibilityLabel={`Photo ${i + 1} of ${view.photos.length}`} />)}</ScrollView>
      <View style={{ position: 'absolute', top: inset.top + 8, right: 12, borderRadius: 22, backgroundColor: 'rgba(11,21,51,.75)' }}><IconBtn name="cross" label="Close photo" color="#fff" onPress={() => setView(null)} /></View></View>}</Modal>
  </Page>;
}
