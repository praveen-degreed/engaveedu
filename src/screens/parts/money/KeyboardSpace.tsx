import React, { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
/** Put last inside a Sheet that has a text box: it lifts the sheet above the keyboard. */
export function KeyboardSpace() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const b = Keyboard.addListener('keyboardDidHide', () => setH(0));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return <View style={{ height: h }} />;
}
