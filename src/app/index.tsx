import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NoteCard } from '../components/NoteCard';
import { ResurfaceHero } from '../components/ResurfaceHero';
import { Glass, haptic, IconButton, PressableScale, Segmented } from '../components/ui';
import { nextDate, parseChecklist } from '../lib/extract';
import { type Filter, matchesQuery, sortForList } from '../lib/notes';
import { dueNotes } from '../lib/resurface';
import { DAY } from '../lib/time';
import type { Note } from '../lib/types';
import { useNotes } from '../store/NotesProvider';
import { fonts, noOutline, radius, type as typeStyles, useTheme } from '../theme';

const TITLES: Record<Filter, string> = {
  all: 'Notes',
  upcoming: 'Upcoming',
  expiring: 'Fleeting',
  archive: 'Archive',
  trash: 'Trash',
};

const EMPTY: Record<Filter, { icon: 'leaf-outline' | 'calendar-outline' | 'hourglass-outline' | 'archive-outline' | 'trash-outline'; title: string; text: string }> = {
  all: {
    icon: 'leaf-outline',
    title: 'A quiet page',
    text: 'Type a thought in the bar below. It saves the moment you press enter.',
  },
  upcoming: {
    icon: 'calendar-outline',
    title: 'Nothing on the horizon',
    text: 'Write “dentist friday 3pm” or “call Sam tomorrow” in any note and it lands here.',
  },
  expiring: {
    icon: 'hourglass-outline',
    title: 'No fleeting notes',
    text: 'Give a note a lifespan (a parking spot, a door code) and it tidies itself away.',
  },
  archive: {
    icon: 'archive-outline',
    title: 'Archive is empty',
    text: 'Notes you mark as done while resurfacing rest here.',
  },
  trash: {
    icon: 'trash-outline',
    title: 'Trash is empty',
    text: 'Deleted and expired notes wait here for 30 days.',
  },
};

const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** Rough card height so the two masonry columns come out even. */
function weight(n: Note, now: number): number {
  const checks = parseChecklist(n.body).length;
  const pills = (n.expiresAt !== null ? 1 : 0) + (nextDate(n.body, new Date(now)) ? 1 : 0);
  return 3 + Math.min(n.body.length, 220) / 45 + Math.min(checks, 3) * 1.2 + (checks ? 2 : 0) + (pills ? 1.3 : 0) + n.title.length / 18;
}

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, notes, now, add } = useNotes();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [capture, setCapture] = useState('');
  const [fleeting, setFleeting] = useState(false);
  const scrollY = useState(() => new Animated.Value(0))[0];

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
        list = notes.filter((n) => n.trashedAt === null && n.expiresAt !== null).sort((a, b) => a.expiresAt! - b.expiresAt!);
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

  const columns = useMemo(() => {
    const cols: [Note[], Note[]] = [[], []];
    const h = [0, 0];
    for (const n of visible) {
      const c = h[0] <= h[1] ? 0 : 1;
      cols[c].push(n);
      h[c] += weight(n, now);
    }
    return cols;
  }, [visible, now]);

  const hasText = capture.trim().length > 0;

  const onPrimary = () => {
    if (hasText) {
      add({ body: capture.trim(), expiresAt: fleeting ? Date.now() + DAY : null });
      setCapture('');
      haptic.success();
      return;
    }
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

  const compactOpacity = scrollY.interpolate({ inputRange: [70, 110], outputRange: [0, 1], extrapolate: 'clamp' });
  const empty = EMPTY[filter];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Animated.ScrollView
        keyboardShouldPersistTaps="handled"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: Platform.OS !== 'web' })}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 120 }}
      >
        {/* Large title */}
        <View style={styles.hero}>
          <View style={styles.topRow}>
            <Text style={[typeStyles.eyebrow, { color: t.muted }]}>{WEEKDAY.format(new Date(now))}</Text>
            <IconButton icon="options-outline" label="Settings and backup" onPress={() => router.push('/settings')} size={38} />
          </View>
          <Text style={[typeStyles.display, { color: t.ink }]} accessibilityRole="header">
            {TITLES[filter]}
            {filter === 'all' ? <Text style={{ color: t.accent }}>.</Text> : null}
          </Text>
        </View>

        <View style={[styles.search, { backgroundColor: t.fill }]}>
          <Ionicons name="search" size={17} color={t.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search your notes"
            placeholderTextColor={t.faint}
            style={[styles.searchInput, { color: t.ink }, noOutline]}
            accessibilityLabel="Search notes"
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={t.faint} />
            </Pressable>
          ) : null}
        </View>

        {filter === 'all' && due.length > 0 && !query ? (
          <View style={styles.pad}>
            <ResurfaceHero due={due} onPress={() => router.push('/review')} />
          </View>
        ) : null}

        <View style={{ marginTop: 18, marginBottom: 14 }}>
          <Segmented
            value={filter}
            onChange={setFilter}
            items={[
              { key: 'all', label: 'All', count: counts.all },
              { key: 'upcoming', label: 'Upcoming', count: counts.upcoming },
              { key: 'expiring', label: 'Fleeting', count: counts.expiring },
              { key: 'archive', label: 'Archive', count: counts.archive },
              { key: 'trash', label: 'Trash', count: counts.trash },
            ]}
          />
        </View>

        {visible.length === 0 ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: t.fill }]}>
              <Ionicons name={query ? 'search' : empty.icon} size={30} color={t.muted} />
            </View>
            <Text style={[typeStyles.title, { color: t.ink, fontSize: 28, textAlign: 'center' }]}>
              {query ? 'No matches' : empty.title}
            </Text>
            <Text style={[typeStyles.small, { color: t.muted, textAlign: 'center' }]}>
              {query ? 'Try fewer or different words.' : empty.text}
            </Text>
          </View>
        ) : (
          <View style={styles.masonry}>
            {columns.map((col, ci) => (
              <View key={ci} style={styles.column}>
                {col.map((n) => (
                  <NoteCard key={n.id} note={n} now={now} onPress={() => router.push(`/note/${n.id}`)} />
                ))}
              </View>
            ))}
          </View>
        )}
      </Animated.ScrollView>

      {/* Compact title that fades in on scroll */}
      <Animated.View pointerEvents="none" style={[styles.compact, { opacity: compactOpacity }]}>
        <Glass style={[styles.compactBar, { paddingTop: insets.top }]} intensity={60}>
          <Text style={[typeStyles.label, { color: t.ink, fontSize: 16 }]}>{TITLES[filter]}</Text>
        </Glass>
      </Animated.View>

      {/* Capture dock */}
      <LinearGradient
        pointerEvents="none"
        colors={[t.dark ? 'rgba(12,11,10,0)' : 'rgba(245,242,236,0)', t.bg]}
        style={[styles.fade, { height: insets.bottom + 110 }]}
      />
      <View style={[styles.dockWrap, { bottom: insets.bottom + 14 }]}>
        <Glass style={[styles.dock, t.shadowLg]} intensity={70}>
          <TextInput
            value={capture}
            onChangeText={setCapture}
            onSubmitEditing={onPrimary}
            placeholder={fleeting ? 'A fleeting thought (24h)…' : 'Capture a thought…'}
            placeholderTextColor={t.faint}
            returnKeyType="done"
            submitBehavior="submit"
            style={[styles.dockInput, { color: t.ink }, noOutline]}
            accessibilityLabel="Quick capture"
          />
          <Pressable
            onPress={() => {
              haptic.tap();
              setFleeting((v) => !v);
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: fleeting }}
            accessibilityLabel="Fleeting: the note self-destructs after 24 hours"
            hitSlop={6}
            style={[styles.fleet, { backgroundColor: fleeting ? t.amberWash : 'transparent' }]}
          >
            <Ionicons name="hourglass-outline" size={18} color={fleeting ? t.amber : t.muted} />
          </Pressable>
          <PressableScale
            onPress={onPrimary}
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel={hasText ? 'Save quick note' : 'New note'}
            style={[styles.primary, { backgroundColor: hasText ? t.accent : t.ink }]}
          >
            <Ionicons name={hasText ? 'arrow-up' : 'add'} size={24} color={hasText ? t.onAccent : t.bg} />
          </PressableScale>
        </Glass>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { paddingHorizontal: 20, marginBottom: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  pad: { paddingHorizontal: 16 },
  search: {
    marginHorizontal: 20,
    marginBottom: 18,
    height: 44,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 16, height: 44 },
  masonry: { flexDirection: 'row', paddingHorizontal: 16, gap: 12 },
  column: { flex: 1, gap: 12 },
  empty: { alignItems: 'center', paddingHorizontal: 40, paddingTop: 48, gap: 10 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  compact: { position: 'absolute', top: 0, left: 0, right: 0 },
  compactBar: { alignItems: 'center', justifyContent: 'center', paddingBottom: 12, borderWidth: 0 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dockWrap: { position: 'absolute', left: 16, right: 16 },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    paddingLeft: 20,
    paddingRight: 6,
    height: 62,
    gap: 4,
  },
  dockInput: { flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 16, height: 50 },
  fleet: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  primary: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
