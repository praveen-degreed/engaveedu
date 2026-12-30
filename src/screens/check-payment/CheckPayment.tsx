import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { readText } from '../../../modules/read-text';
import { today } from '../../data/format';
import { takePicture } from '../../data/received';
import { getHouses, readHouse } from '../../data/store';
import { readPayment, type PaymentRead } from '../../payments/readPayment';
import { Empty, Page, Sub } from '../../ui';
import type { Props } from '../../ui/nav';
import { useLook } from '../../ui/look';
import type { HouseData } from './check';
import { CheckForm } from './CheckForm';

type State = { picture: string; read: PaymentRead; houses: HouseData[] } | 'reading' | 'gone';

/** Opened when a payment screenshot is shared with the app. Nothing is saved before the person says so. */
export function CheckPayment(props: Props<'CheckPayment'>) {
  const look = useLook();
  const { navigation, route } = props;
  const [state, setState] = useState<State>('reading');
  const started = useRef(false);
  const given = route.params.picture;
  useEffect(() => {
    if (started.current) return; // the sent picture can be taken only once
    started.current = true;
    void (async () => {
      try {
        const picture = given ?? (await takePicture());
        // A picture that cannot be read is still kept as proof, and the person fills in the rest.
        const lines = await readText(picture).catch(() => []);
        const houses: HouseData[] = [];
        for (const h of getHouses().list) houses.push({ id: h.id, data: await readHouse(h.id) });
        setState({ picture, read: readPayment(lines, today()), houses });
      } catch {
        setState('gone');
      }
    })();
  }, [given]);

  if (state === 'reading')
    return (
      <Page title="Check payment" close onBack={navigation.goBack}>
        <View style={{ alignItems: 'center', gap: 14, paddingTop: 90 }}>
          <ActivityIndicator size="large" color={look.accent} />
          <Sub>Reading your picture</Sub>
        </View>
      </Page>
    );
  if (state === 'gone')
    return (
      <Page title="Check payment" close onBack={navigation.goBack}>
        <Empty
          icon="camera"
          title="The picture did not arrive"
          text="Nothing was saved. Share it again from your payment app."
          action="Close"
          onAction={navigation.goBack}
        />
      </Page>
    );
  return <CheckForm {...props} {...state} />;
}
