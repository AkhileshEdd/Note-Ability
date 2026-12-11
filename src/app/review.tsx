import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, haptic, IconButton, type IconName, PressableScale } from '../components/ui';
import { displayTitle } from '../lib/extract';
import { dueNotes, intervalFor } from '../lib/resurface';
import { DAY, formatAgo } from '../lib/time';
import type { Note, ReviewAction } from '../lib/types';
import { useNotes } from '../store/NotesProvider';
import { fonts, radius, type Theme, type as typeStyles, useTheme } from '../theme';

const SWIPE = 110;
const native = Platform.OS !== 'web';
// A drag on web would otherwise start a text selection instead of a swipe.
const noSelect = Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : null;

export default function Review() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { notes, now, review } = useNotes();
  const due = useMemo(() => dueNotes(notes, now), [notes, now]);
  const [reviewed, setReviewed] = useState(0);
  const total = reviewed + due.length;
  const top = due[0];

  const pan = useState(() => new Animated.ValueXY())[0];
  const busy = useRef(false);

  const decide = (action: ReviewAction, dir: -1 | 0 | 1) => {
    const note = top;
    if (!note || busy.current) return;
    busy.current = true;
    if (action === 'keep') haptic.success();
    else haptic.soft();
    Animated.timing(pan, {
      toValue: { x: dir * 520, y: dir === 0 ? -700 : 40 },
      duration: 260,
      useNativeDriver: native,
    }).start(() => {
      review(note.id, action);
      setReviewed((r) => r + 1);
      pan.setValue({ x: 0, y: 0 });
      busy.current = false;
    });
  };
  // Rebuilt each render so the handlers always see the current card; cheap, and a
  // drag in progress is unaffected because the drag itself does not re-render.
  // PanResponder only stores these handlers; the `busy` ref is read when a gesture ends, not during render.
  // eslint-disable-next-line react-hooks/refs
  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > SWIPE || g.vx > 0.8) decide('keep', 1);
      else if (g.dx < -SWIPE || g.vx < -0.8) decide('snooze', -1);
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: native, bounciness: 8 }).start();
    },
  });

  if (!top) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg, paddingTop: insets.top }]}>
        <LinearGradient colors={[t.accent, '#F7A65B']} style={styles.doneOrb}>
          <Ionicons name="leaf" size={40} color="#FFFFFF" />
        </LinearGradient>
        <Text style={[typeStyles.display, { color: t.ink, textAlign: 'center', fontSize: 40 }]}>
          All caught <Text style={{ fontFamily: fonts.serifItalic, color: t.accent }}>up</Text>
        </Text>
        <Text style={[typeStyles.body, { color: t.muted, textAlign: 'center' }]}>
          {reviewed > 0
            ? `You revisited ${reviewed} ${reviewed === 1 ? 'note' : 'notes'}. The keepers will come back later, a little less often each time.`
            : 'Nothing is due. Notes come back the day after you write them.'}
        </Text>
        <Button label="Back to notes" variant="ink" onPress={() => router.back()} style={{ alignSelf: 'stretch', marginTop: 12 }} />
      </View>
    );
  }

  const rotate = pan.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-14deg', '0deg', '14deg'] });
  const keepOpacity = pan.x.interpolate({ inputRange: [20, SWIPE], outputRange: [0, 1], extrapolate: 'clamp' });
  const laterOpacity = pan.x.interpolate({ inputRange: [-SWIPE, -20], outputRange: [1, 0], extrapolate: 'clamp' });
  // The card behind rises to meet you as you drag the top one away.
  const nextScale = pan.x.interpolate({ inputRange: [-200, 0, 200], outputRange: [1, 0.93, 1], extrapolate: 'clamp' });
  const nextY = pan.x.interpolate({ inputRange: [-200, 0, 200], outputRange: [0, 40, 0], extrapolate: 'clamp' });

  const stage = top.resurface?.stage ?? 0;
  const nextWait = Math.round(intervalFor(stage + 1) / DAY);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 6 }}>
      <View style={styles.header}>
        <IconButton icon="close" label="Close review" onPress={() => router.back()} />
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <Text style={[typeStyles.eyebrow, { color: t.muted }]}>
            {Math.min(reviewed + 1, total)} of {total}
          </Text>
          <View style={styles.dots}>
            {Array.from({ length: Math.min(total, 12) }).map((_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i < reviewed ? t.accent : i === reviewed ? t.ink : t.fillStrong }]} />
            ))}
          </View>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.stage}>
        {due[2] ? <Card note={due[2]} now={now} t={t} style={{ transform: [{ scale: 0.86 }, { translateY: 78 }], opacity: 0.45 }} /> : null}
        {due[1] ? (
          <Card note={due[1]} now={now} t={t} style={{ transform: [{ translateY: nextY }, { scale: nextScale }], opacity: 0.8 }} />
        ) : null}
        <Animated.View
          {...responder.panHandlers}
          style={[StyleSheet.absoluteFill, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] }]}
        >
          <Card note={top} now={now} t={t} onOpen={() => router.push(`/note/${top.id}`)} />
          <Animated.View style={[styles.stamp, styles.stampKeep, { borderColor: t.green, opacity: keepOpacity }]}>
            <Text style={[styles.stampText, { color: t.green }]}>Keep</Text>
          </Animated.View>
          <Animated.View style={[styles.stamp, styles.stampLater, { borderColor: t.amber, opacity: laterOpacity }]}>
            <Text style={[styles.stampText, { color: t.amber }]}>Later</Text>
          </Animated.View>
        </Animated.View>
      </View>

      <Text style={[typeStyles.caption, { color: t.faint, textAlign: 'center', marginBottom: 18 }]}>
        Swipe right to keep · left for tomorrow
      </Text>

      <View style={[styles.actions, { paddingBottom: insets.bottom + 18 }]}>
        <RoundAction icon="time-outline" label="Later" onPress={() => decide('snooze', -1)} t={t} />
        <RoundAction icon="archive-outline" label="Done" onPress={() => decide('done', 0)} t={t} />
        <RoundAction icon="heart" label={`Keep · ${nextWait}d`} onPress={() => decide('keep', 1)} t={t} big />
        <RoundAction icon="notifications-off-outline" label="Silence" onPress={() => decide('stop', 0)} t={t} />
      </View>
    </View>
  );
}

function Card({ note, now, t, style, onOpen }: { note: Note; now: number; t: Theme; style?: object; onOpen?: () => void }) {
  const tint = t.noteColors[note.color ?? 'paper'].bg;
  const stage = note.resurface?.stage ?? 0;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.card, { backgroundColor: tint, borderColor: t.hairline }, t.shadowLg, noSelect, style]}
    >
      <View style={styles.cardTop}>
        <View style={[styles.ageChip, { backgroundColor: t.fill }]}>
          <Ionicons name="sparkles" size={12} color={t.accent} />
          <Text style={[typeStyles.caption, { color: t.inkSoft }]}>
            Written {formatAgo(now - note.createdAt)}
            {stage > 0 ? ` · kept ${stage}×` : ''}
          </Text>
        </View>
      </View>
      <Text style={[typeStyles.title, { color: t.ink, fontSize: 36, lineHeight: 40 }]} numberOfLines={4}>
        {displayTitle(note)}
      </Text>
      <Text style={[typeStyles.body, { color: t.inkSoft, flex: 1 }]} numberOfLines={12}>
        {note.body}
      </Text>
      {onOpen ? (
        <Pressable onPress={onOpen} accessibilityRole="button" hitSlop={10} style={styles.open}>
          <Text style={[typeStyles.label, { color: t.accent }]}>Open note</Text>
          <Ionicons name="arrow-forward" size={14} color={t.accent} />
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

function RoundAction({ icon, label, onPress, t, big }: { icon: IconName; label: string; onPress: () => void; t: Theme; big?: boolean }) {
  const size = big ? 72 : 56;
  return (
    <View style={styles.roundWrap}>
      <PressableScale
        onPress={onPress}
        scaleTo={0.88}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[
          { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
          big ? { backgroundColor: t.accent } : { backgroundColor: t.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.hairline },
          big ? t.shadowLg : t.shadow,
        ]}
      >
        <Ionicons name={icon} size={big ? 30 : 22} color={big ? t.onAccent : t.ink} />
      </PressableScale>
      <Text style={[typeStyles.caption, { color: big ? t.ink : t.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },
  doneOrb: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  stage: { flex: 1, marginHorizontal: 22, marginTop: 22, marginBottom: 64 },
  card: { borderRadius: 32, padding: 26, gap: 14, borderWidth: StyleSheet.hairlineWidth },
  cardTop: { flexDirection: 'row' },
  ageChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 28, borderRadius: radius.pill },
  open: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  stamp: { position: 'absolute', top: 30, borderWidth: 3, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2 },
  stampKeep: { left: 26, transform: [{ rotate: '-12deg' }] },
  stampLater: { right: 26, transform: [{ rotate: '12deg' }] },
  stampText: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: 2, textTransform: 'uppercase' },
  actions: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-end', paddingHorizontal: 12 },
  roundWrap: { alignItems: 'center', gap: 8, minWidth: 64 },
});
