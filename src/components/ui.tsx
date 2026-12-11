/**
 * Small design-system primitives shared by every screen.
 */
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  type LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  type PressableProps,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, radius, type Theme, type as typeStyles, useTheme } from '../theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// ------------------------------------------------------------------ haptics

export const haptic = {
  tap: () => Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {}),
  soft: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  success: () =>
    Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
};

// ------------------------------------------------------------------ glass

/**
 * Frosted material. iOS and web blur what is behind; Android draws a dense
 * translucent surface instead, which is cheaper and looks the same at a glance.
 */
export function Glass({ style, children, intensity = 40 }: { style?: StyleProp<ViewStyle>; children?: ReactNode; intensity?: number }) {
  const t = useTheme();
  const border = { borderColor: t.hairline, borderWidth: StyleSheet.hairlineWidth };
  if (Platform.OS === 'android') {
    return <View style={[{ backgroundColor: t.dark ? 'rgba(30,28,25,0.97)' : 'rgba(255,255,255,0.97)' }, border, style]}>{children}</View>;
  }
  return (
    <BlurView
      intensity={intensity}
      tint={t.dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
      style={[{ backgroundColor: t.glass, overflow: 'hidden' }, border, style]}
    >
      {children}
    </BlurView>
  );
}

// ------------------------------------------------------------------ pressable with spring

type ScaleProps = PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: ReactNode; hapticOnPress?: boolean };

/** A Pressable that sinks slightly under the finger, like iOS controls. */
export function PressableScale({ style, scaleTo = 0.97, children, onPressIn, onPressOut, onPress, hapticOnPress, ...rest }: ScaleProps) {
  const scale = useState(() => new Animated.Value(1))[0];
  const to = (v: number) =>
    Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: v === 1 ? 6 : 0 }).start();
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        if (hapticOnPress) haptic.tap();
        onPress?.(e);
      }}
      onPressIn={(e) => {
        to(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

// ------------------------------------------------------------------ buttons

export function IconButton({
  icon,
  onPress,
  label,
  size = 40,
  variant = 'fill',
  color,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  variant?: 'fill' | 'glass' | 'plain' | 'accent';
  color?: string;
}) {
  const t = useTheme();
  const bg = variant === 'fill' ? t.fill : variant === 'accent' ? t.accent : 'transparent';
  const fg = color ?? (variant === 'accent' ? t.onAccent : t.ink);
  const inner = <Ionicons name={icon} size={Math.round(size * 0.5)} color={fg} />;
  const shape = { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} scaleTo={0.9} hapticOnPress>
      {variant === 'glass' ? <Glass style={shape}>{inner}</Glass> : <View style={[shape, { backgroundColor: bg }]}>{inner}</View>}
    </PressableScale>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'danger' | 'ink';
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const c = {
    primary: { bg: t.accent, fg: t.onAccent },
    ink: { bg: t.ink, fg: t.bg },
    secondary: { bg: t.fill, fg: t.ink },
    danger: { bg: t.fill, fg: t.danger },
  }[variant];
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" hapticOnPress style={[styles.button, { backgroundColor: c.bg }, style]}>
      {icon ? <Ionicons name={icon} size={18} color={c.fg} /> : null}
      <Text style={[typeStyles.label, { color: c.fg, fontSize: 15 }]}>{label}</Text>
    </PressableScale>
  );
}

/** Rounded pill with optional icon, used for metadata and choices. */
export function Pill({
  label,
  icon,
  fg,
  bg,
  onPress,
  selected,
  accessibilityLabel,
}: {
  label: string;
  icon?: IconName;
  fg: string;
  bg: string;
  onPress?: () => void;
  selected?: boolean;
  accessibilityLabel?: string;
}) {
  const content = (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={13} color={fg} /> : null}
      <Text style={[typeStyles.caption, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <PressableScale
      onPress={onPress}
      hapticOnPress
      accessibilityRole="button"
      accessibilityState={selected !== undefined ? { selected } : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      scaleTo={0.94}
    >
      {content}
    </PressableScale>
  );
}

// ------------------------------------------------------------------ segmented tabs

/** Horizontally scrolling tabs with a sliding ink capsule behind the active one. */
export function Segmented<K extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: K; label: string; count?: number }[];
  value: K;
  onChange: (k: K) => void;
}) {
  const t = useTheme();
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const x = useState(() => new Animated.Value(0))[0];
  const w = useState(() => new Animated.Value(0))[0];
  const first = useRef(true);

  useEffect(() => {
    const l = layouts[value];
    if (!l) return;
    if (first.current) {
      x.setValue(l.x);
      w.setValue(l.width);
      first.current = false;
      return;
    }
    Animated.parallel([
      Animated.spring(x, { toValue: l.x, useNativeDriver: false, speed: 18, bounciness: 4 }),
      Animated.spring(w, { toValue: l.width, useNativeDriver: false, speed: 18, bounciness: 4 }),
    ]).start();
  }, [value, layouts, x, w]);

  const onLayout = (k: K) => (e: LayoutChangeEvent) => {
    const { x: lx, width } = e.nativeEvent.layout;
    setLayouts((prev) => (prev[k]?.x === lx && prev[k]?.width === width ? prev : { ...prev, [k]: { x: lx, width } }));
  };

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segWrap}>
      <View style={styles.segRow}>
        {layouts[value] ? <Animated.View style={[styles.segThumb, { backgroundColor: t.ink, left: x, width: w }]} /> : null}
        {items.map((it) => {
          const active = it.key === value;
          return (
            <Pressable
              key={it.key}
              onLayout={onLayout(it.key)}
              onPress={() => {
                haptic.tap();
                onChange(it.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Show ${it.label}`}
              style={styles.segItem}
            >
              <Text style={[typeStyles.label, { color: active ? t.bg : t.inkSoft }]}>{it.label}</Text>
              {it.count ? (
                <Text style={[typeStyles.caption, { color: active ? t.bg : t.faint, opacity: active ? 0.7 : 1 }]}>{it.count}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

// ------------------------------------------------------------------ bottom sheet

export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const y = useState(() => new Animated.Value(600))[0];
  const fade = useState(() => new Animated.Value(0))[0];
  const [mounted, setMounted] = useState(visible);
  // Mount as soon as we are asked to show (adjusting state during render, not in an effect).
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(y, { toValue: 0, useNativeDriver: Platform.OS !== 'web', speed: 16, bounciness: 3 }),
        Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(y, { toValue: 600, duration: 220, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' }),
      ]).start(() => setMounted(false));
    }
  }, [visible, mounted, y, fade]);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,6,4,0.42)', opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          t.shadowLg,
          { backgroundColor: t.elevated, paddingBottom: insets.bottom + 20, transform: [{ translateY: y }] },
        ]}
      >
        <View style={[styles.grabber, { backgroundColor: t.fillStrong }]} />
        {title ? (
          <View style={styles.sheetHeader}>
            <Text style={[typeStyles.title, { color: t.ink, fontSize: 28 }]}>{title}</Text>
            <IconButton icon="close" label="Close" onPress={onClose} size={34} />
          </View>
        ) : null}
        <ScrollView contentContainerStyle={{ gap: 22 }} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

export function SectionLabel({ children, t, right }: { children: string; t: Theme; right?: ReactNode }) {
  return (
    <View style={styles.sectionLabel}>
      <Text style={[typeStyles.eyebrow, { color: t.muted }]}>{children}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radius.lg,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  segWrap: { paddingHorizontal: 20 },
  segRow: { flexDirection: 'row', gap: 4 },
  segThumb: { position: 'absolute', top: 0, bottom: 0, borderRadius: radius.pill },
  segItem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 15, height: 38 },
  sheet: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    maxHeight: '86%',
    borderRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  grabber: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginBottom: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  sectionLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
});

export { fonts };
