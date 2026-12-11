import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { displayTitle, nextDate, parseChecklist } from '../lib/extract';
import { formatAgo, formatRemaining, formatWhen } from '../lib/time';
import type { Note } from '../lib/types';
import { fonts, radius, type as typeStyles, useTheme } from '../theme';
import { Pill, PressableScale } from './ui';

type Props = { note: Note; now: number; onPress: () => void };

const CHECK_LINE = /^\s*[-*]\s*\[( |x|X)\]/;

export function NoteCard({ note, now, onPress }: Props) {
  const t = useTheme();
  const title = displayTitle(note);
  const tint = t.noteColors[note.color ?? 'paper'].bg;
  const isPaper = (note.color ?? 'paper') === 'paper';

  const lines = note.body.split('\n').map((l) => l.trim());
  const preview = lines
    .filter((l) => l && !CHECK_LINE.test(l))
    .filter((l) => l.replace(/^#+\s*/, '') !== title)
    .slice(0, 5)
    .join('\n');
  const checklist = parseChecklist(note.body);
  const done = checklist.filter((c) => c.done).length;
  const live = note.trashedAt === null;
  const upcoming = live ? nextDate(note.body, new Date(now)) : null;
  const expiring = live && note.expiresAt !== null;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open note ${title}`}
      style={[
        styles.card,
        { backgroundColor: tint },
        isPaper ? t.shadow : null,
        t.dark || !isPaper ? { borderWidth: StyleSheet.hairlineWidth, borderColor: t.hairline } : null,
      ]}
    >
      {expiring || upcoming ? (
        <View style={styles.pills}>
          {expiring ? (
            <Pill icon="hourglass-outline" label={formatRemaining(note.expiresAt! - now)} fg={t.amber} bg={t.amberWash} />
          ) : null}
          {upcoming ? <Pill icon="calendar-outline" label={formatWhen(upcoming)} fg={t.blue} bg={t.blueWash} /> : null}
        </View>
      ) : null}

      <View style={styles.titleRow}>
        <Text style={[typeStyles.cardTitle, { color: t.ink, flex: 1 }]} numberOfLines={3}>
          {title}
        </Text>
        {note.pinned ? <Ionicons name="pin" size={14} color={t.accent} style={{ marginTop: 4 }} /> : null}
      </View>

      {preview ? (
        <Text style={[styles.preview, { color: t.inkSoft }]} numberOfLines={5}>
          {preview}
        </Text>
      ) : null}

      {checklist.length > 0 ? (
        <View style={{ gap: 6 }}>
          {checklist.slice(0, 3).map((c) => (
            <View key={c.line} style={styles.checkRow}>
              <Ionicons
                name={c.done ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={c.done ? t.green : t.faint}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.checkText,
                  { color: c.done ? t.muted : t.inkSoft, textDecorationLine: c.done ? 'line-through' : 'none' },
                ]}
              >
                {c.text}
              </Text>
            </View>
          ))}
          <View style={[styles.track, { backgroundColor: t.fill }]}>
            <View style={[styles.fill, { backgroundColor: t.green, width: `${(done / checklist.length) * 100}%` }]} />
          </View>
          <Text style={[typeStyles.caption, { color: t.muted }]}>
            {done}/{checklist.length} done{checklist.length > 3 ? ` · ${checklist.length - 3} more` : ''}
          </Text>
        </View>
      ) : null}

      <Text style={[typeStyles.caption, { color: t.faint }]}>{formatAgo(now - note.updatedAt)}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: 16, gap: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  titleRow: { flexDirection: 'row', gap: 6 },
  preview: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkText: { fontFamily: fonts.regular, fontSize: 14, flex: 1 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 2 },
  fill: { height: 4, borderRadius: 2 },
});
