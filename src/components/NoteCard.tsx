import { Pressable, StyleSheet, Text, View } from 'react-native';

import { displayTitle, nextDate, parseChecklist } from '../lib/extract';
import { formatRemaining, formatWhen } from '../lib/time';
import type { Note } from '../lib/types';
import { useTheme } from '../theme';

type Props = { note: Note; now: number; onPress: () => void };

export function NoteCard({ note, now, onPress }: Props) {
  const t = useTheme();
  const title = displayTitle(note);
  const preview = note.body
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => l !== title && l.replace(/^#+\s*/, '') !== title)
    .slice(0, 3)
    .join('\n');
  const checklist = parseChecklist(note.body);
  const done = checklist.filter((c) => c.done).length;
  const upcoming = note.trashedAt === null ? nextDate(note.body, new Date(now)) : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open note ${title}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: t.surface, borderColor: note.pinned ? t.accent : t.border, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={[styles.title, { color: t.text }]} numberOfLines={1}>
        {note.pinned ? '📌 ' : ''}
        {title}
      </Text>
      {preview ? (
        <Text style={[styles.preview, { color: t.textMuted }]} numberOfLines={3}>
          {preview}
        </Text>
      ) : null}
      <View style={styles.meta}>
        {note.expiresAt !== null && note.trashedAt === null ? (
          <Badge text={`⏳ ${formatRemaining(note.expiresAt - now)}`} bg={t.timerSoft} fg={t.timer} />
        ) : null}
        {upcoming ? <Badge text={`📅 ${formatWhen(upcoming)}`} bg={t.dateSoft} fg={t.date} /> : null}
        {checklist.length > 0 ? (
          <Badge text={`☑ ${done}/${checklist.length}`} bg={t.surfaceAlt} fg={t.textMuted} />
        ) : null}
      </View>
    </Pressable>
  );
}

function Badge({ text, bg, fg }: { text: string; bg: string; fg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 6 },
  title: { fontSize: 16, fontWeight: '700' },
  preview: { fontSize: 14, lineHeight: 20 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '600' },
});
