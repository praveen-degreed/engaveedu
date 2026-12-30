import React from 'react';
import { View, ViewStyle } from 'react-native';
import { makeStyles } from './look';

export function Card({ children, style, pad = 14 }: { children: React.ReactNode; style?: ViewStyle; pad?: number }) {
  const s = useStyles();
  return <View style={[s.card, { padding: pad }, style]}>{children}</View>;
}

const useStyles = makeStyles((look) => ({
  card: {
    backgroundColor: look.card,
    borderRadius: look.cardCorner,
  },
}));
