import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { displayTitle } from '../lib/extract';
import { dueNotes, intervalFor } from '../lib/resurface';
import { DAY, formatAgo } from '../lib/time';
import type { ReviewAction } from '../lib/types';
import { useNotes } from '../store/NotesProvider';
import { useTheme } from '../theme';

export default function Review() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { notes, now, review } = useNotes();
  const due = useMemo(() => dueNotes(notes, now), [notes, now]);
  const [reviewed, setReviewed] = useState(0);
  const total = reviewed + due.length;
  const note = due[0];

  if (!note) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg }]}>
        <Text style={styles.doneEmoji}>🌱</Text>
        <Text style={[styles.doneTitle, { color: t.text }]}>All caught up</Text>
        <Text style={[styles.doneText, { color: t.textMuted }]}>
          {reviewed > 0
            ? `You looked back at ${reviewed} ${reviewed === 1 ? 'note' : 'notes'}. The ones you kept will come back later, less often each time.`
            : 'Nothing is due. New notes come back the day after you write them.'}
        </Text>
        <Pressable onPress={() => router.back()} style={[styles.primary, { backgroundColor: t.accent }]} accessibilityRole="button">
          <Text style={[styles.primaryText, { color: t.accentText }]}>Back to notes</Text>
        </Pressable>
      </View>
    );
  }

  const act = (a: ReviewAction) => {
    review(note.id, a);
    setReviewed((r) => r + 1);
  };

  const stage = note.resurface?.stage ?? 0;
  const nextWaitDays = Math.round(intervalFor(stage + 1) / DAY);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={styles.progressWrap}>
        <Text style={{ color: t.textMuted, fontWeight: '600' }}>
          {reviewed + 1} of {total}
        </Text>
        <View style={[styles.progressTrack, { backgroundColor: t.surfaceAlt }]}>
          <View style={[styles.progressFill, { backgroundColor: t.accent, width: `${(reviewed / total) * 100}%` }]} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.cardWrap}>
        <Pressable
          onPress={() => router.push(`/note/${note.id}`)}
          accessibilityRole="button"
          accessibilityHint="Opens the note to edit"
          style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}
        >
          <Text style={{ color: t.textMuted, fontSize: 13 }}>
            Written {formatAgo(now - note.createdAt)}
            {stage > 0 ? ` · kept ${stage} ${stage === 1 ? 'time' : 'times'}` : ''}
          </Text>
          <Text style={[styles.cardTitle, { color: t.text }]}>{displayTitle(note)}</Text>
          <Text style={[styles.cardBody, { color: t.text }]}>{note.body}</Text>
          <Text style={{ color: t.accent, fontWeight: '600' }}>Tap to edit</Text>
        </Pressable>
        <Text style={[styles.question, { color: t.textMuted }]}>Is this still worth keeping?</Text>
      </ScrollView>

      <View style={[styles.actions, { paddingBottom: insets.bottom + 16, borderTopColor: t.border, backgroundColor: t.bg }]}>
        <Pressable onPress={() => act('keep')} style={[styles.primary, { backgroundColor: t.accent }]} accessibilityRole="button">
          <Text style={[styles.primaryText, { color: t.accentText }]}>Still useful · see again in {nextWaitDays}d</Text>
        </Pressable>
        <View style={styles.secondaryRow}>
          <Secondary label="Not now" sub="tomorrow" onPress={() => act('snooze')} t={t} />
          <Secondary label="Done with it" sub="archive" onPress={() => act('done')} t={t} />
          <Secondary label="Keep quiet" sub="stop resurfacing" onPress={() => act('stop')} t={t} />
        </View>
      </View>
    </View>
  );
}

function Secondary({
  label,
  sub,
  onPress,
  t,
}: {
  label: string;
  sub: string;
  onPress: () => void;
  t: ReturnType<typeof useTheme>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${sub}`}
      style={({ pressed }) => [styles.secondary, { borderColor: t.border, backgroundColor: t.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 14 }}>{label}</Text>
      <Text style={{ color: t.textMuted, fontSize: 11 }}>{sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  doneEmoji: { fontSize: 48 },
  doneTitle: { fontSize: 22, fontWeight: '800' },
  doneText: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 8 },
  progressWrap: { paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6 },
  cardWrap: { padding: 16, gap: 12 },
  card: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 10 },
  cardTitle: { fontSize: 22, fontWeight: '800' },
  cardBody: { fontSize: 16, lineHeight: 24 },
  question: { textAlign: 'center', fontSize: 15 },
  actions: { paddingHorizontal: 16, paddingTop: 12, gap: 10, borderTopWidth: 1 },
  primary: { borderRadius: 14, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  primaryText: { fontSize: 16, fontWeight: '700' },
  secondaryRow: { flexDirection: 'row', gap: 8 },
  secondary: { flex: 1, borderRadius: 12, borderWidth: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', padding: 6 },
});
