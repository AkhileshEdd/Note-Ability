import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../components/Chip';
import { NoteCard } from '../components/NoteCard';
import { nextDate } from '../lib/extract';
import { type Filter, matchesQuery, sortForList } from '../lib/notes';
import { dueNotes } from '../lib/resurface';
import { DAY } from '../lib/time';
import type { Note } from '../lib/types';
import { useNotes } from '../store/NotesProvider';
import { useTheme } from '../theme';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Notes' },
  { key: 'upcoming', label: '📅 Upcoming' },
  { key: 'expiring', label: '⏳ Self-destructing' },
  { key: 'archive', label: 'Archive' },
  { key: 'trash', label: 'Trash' },
];

const EMPTY: Record<Filter, string> = {
  all: 'Nothing here yet. Type a thought above — it saves the moment you press enter.',
  upcoming: 'Write “dentist friday 3pm” or “call Sam tomorrow” in any note and it shows up here.',
  expiring: 'Give a note a lifespan (parking spot, door code, shopping list) and it cleans itself up.',
  archive: 'Notes you mark “Done with it” during Resurface rest here.',
  trash: 'Trash is empty. Deleted and expired notes stay here for 30 days.',
};

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, notes, now, add } = useNotes();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [capture, setCapture] = useState('');
  const [tempCapture, setTempCapture] = useState(false);

  const due = useMemo(() => dueNotes(notes, now), [notes, now]);

  const counts = useMemo(() => {
    const live = notes.filter((n) => n.trashedAt === null);
    return {
      all: live.filter((n) => !n.archived).length,
      upcoming: live.filter((n) => !n.archived && nextDate(n.body, new Date(now))).length,
      expiring: live.filter((n) => n.expiresAt !== null).length,
      archive: live.filter((n) => n.archived).length,
      trash: notes.length - live.length,
    } satisfies Record<Filter, number>;
  }, [notes, now]);

  const visible = useMemo(() => {
    const at = new Date(now);
    let list: Note[];
    switch (filter) {
      case 'all':
        list = sortForList(notes.filter((n) => n.trashedAt === null && !n.archived));
        break;
      case 'upcoming':
        list = notes
          .filter((n) => n.trashedAt === null && !n.archived)
          .map((n) => [n, nextDate(n.body, at)] as const)
          .filter(([, d]) => d !== null)
          .sort((a, b) => a[1]!.getTime() - b[1]!.getTime())
          .map(([n]) => n);
        break;
      case 'expiring':
        list = notes
          .filter((n) => n.trashedAt === null && n.expiresAt !== null)
          .sort((a, b) => a.expiresAt! - b.expiresAt!);
        break;
      case 'archive':
        list = sortForList(notes.filter((n) => n.trashedAt === null && n.archived));
        break;
      case 'trash':
        list = notes.filter((n) => n.trashedAt !== null).sort((a, b) => b.trashedAt! - a.trashedAt!);
        break;
    }
    return list.filter((n) => matchesQuery(n, query));
  }, [notes, filter, query, now]);

  const saveCapture = () => {
    const body = capture.trim();
    if (!body) return;
    add({ body, expiresAt: tempCapture ? Date.now() + DAY : null });
    setCapture('');
  };

  const newNote = () => {
    const note = add({});
    router.push(`/note/${note.id}`);
  };

  if (!ready) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg }]}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel="Settings and backup"
              hitSlop={12}
              style={styles.headerBtn}
            >
              <Text style={{ fontSize: 22, color: t.text }}>⚙︎</Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={visible}
        keyExtractor={(n) => n.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 96 }]}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={[styles.capture, { backgroundColor: t.surface, borderColor: t.border }]}>
              <TextInput
                value={capture}
                onChangeText={setCapture}
                onSubmitEditing={saveCapture}
                placeholder="Dump a thought… (enter saves)"
                placeholderTextColor={t.textMuted}
                returnKeyType="done"
                submitBehavior="submit"
                style={[styles.captureInput, { color: t.text }]}
                accessibilityLabel="Quick capture"
              />
              <Pressable
                onPress={() => setTempCapture((v) => !v)}
                accessibilityRole="switch"
                accessibilityState={{ checked: tempCapture }}
                accessibilityLabel="Make this a self-destructing note that lasts one day"
                hitSlop={6}
                style={[
                  styles.tempToggle,
                  { backgroundColor: tempCapture ? t.timerSoft : 'transparent', borderColor: tempCapture ? t.timer : t.border },
                ]}
              >
                <Text style={{ color: tempCapture ? t.timer : t.textMuted, fontWeight: '700', fontSize: 12 }}>⏳ 24h</Text>
              </Pressable>
              <Pressable
                onPress={saveCapture}
                accessibilityRole="button"
                accessibilityLabel="Save quick note"
                style={[styles.captureBtn, { backgroundColor: capture.trim() ? t.accent : t.surfaceAlt }]}
              >
                <Text style={{ color: capture.trim() ? t.accentText : t.textMuted, fontWeight: '700' }}>Save</Text>
              </Pressable>
            </View>

            {due.length > 0 ? (
              <Pressable
                onPress={() => router.push('/review')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.banner, { backgroundColor: t.accentSoft, opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={[styles.bannerTitle, { color: t.text }]}>
                  🔁 {due.length === 1 ? '1 note is' : `${due.length} notes are`} back for a look
                </Text>
                <Text style={{ color: t.textMuted, fontSize: 13 }}>
                  Old ideas resurface on a schedule so they don't get buried. Tap to review →
                </Text>
              </Pressable>
            ) : null}

            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search"
              placeholderTextColor={t.textMuted}
              style={[styles.search, { backgroundColor: t.surfaceAlt, color: t.text }]}
              accessibilityLabel="Search notes"
              clearButtonMode="while-editing"
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              {FILTERS.map((f) => (
                <Chip
                  key={f.key}
                  label={`${f.label}${counts[f.key] ? ` ${counts[f.key]}` : ''}`}
                  onPress={() => setFilter(f.key)}
                  bg={filter === f.key ? t.text : t.surface}
                  fg={filter === f.key ? t.bg : t.text}
                  border={filter === f.key ? t.text : t.border}
                  accessibilityLabel={`Show ${f.label}`}
                />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          <Text style={[styles.empty, { color: t.textMuted }]}>
            {query ? 'No notes match that search.' : EMPTY[filter]}
          </Text>
        }
        renderItem={({ item }) => <NoteCard note={item} now={now} onPress={() => router.push(`/note/${item.id}`)} />}
      />

      <Pressable
        onPress={newNote}
        accessibilityRole="button"
        accessibilityLabel="New note"
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: t.accent, bottom: insets.bottom + 20, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text style={[styles.fabText, { color: t.accentText }]}>＋</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerBtn: { paddingHorizontal: 8, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16 },
  header: { gap: 12, marginBottom: 12 },
  capture: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingLeft: 14, paddingRight: 6, gap: 6 },
  captureInput: { flex: 1, minWidth: 0, fontSize: 16, minHeight: 52 },
  tempToggle: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, minHeight: 36, justifyContent: 'center' },
  captureBtn: { borderRadius: 10, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  banner: { borderRadius: 14, padding: 14, gap: 4 },
  bannerTitle: { fontSize: 15, fontWeight: '700' },
  search: { borderRadius: 12, paddingHorizontal: 14, minHeight: 44, fontSize: 15 },
  filters: { gap: 8, paddingRight: 8 },
  empty: { textAlign: 'center', fontSize: 15, lineHeight: 22, paddingHorizontal: 24, paddingTop: 40 },
  fab: {
    position: 'absolute',
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  fabText: { fontSize: 30, lineHeight: 34, fontWeight: '400' },
});
