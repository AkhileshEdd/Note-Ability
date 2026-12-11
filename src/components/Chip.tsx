import { Pressable, StyleSheet, Text } from 'react-native';

type Props = {
  label: string;
  onPress?: () => void;
  bg: string;
  fg: string;
  selected?: boolean;
  border?: string;
  accessibilityLabel?: string;
};

export function Chip({ label, onPress, bg, fg, border, accessibilityLabel }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: bg, borderColor: border ?? bg, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.text, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 12,
    minHeight: 32,
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    maxWidth: 260,
  },
  text: { fontSize: 13, fontWeight: '600' },
});
