import { Ionicons } from '@expo/vector-icons';
import * as IntentLauncher from 'expo-intent-launcher';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Glass, haptic, IconButton, type IconName, Pill, PressableScale, SectionLabel, Sheet } from '../../components/ui';
import {
  backlinks,
  detectSmartActions,
  displayTitle,
  extractLinks,
  findByTitle,
  parseChecklist,
  type SmartAction,
  toggleChecklistLine,
} from '../../lib/extract';
import { LIFESPANS } from '../../lib/lifespan';
import { startResurface } from '../../lib/resurface';
import { formatAgo, formatRemaining, formatWhen } from '../../lib/time';
import { NOTE_COLORS } from '../../lib/types';
import { useNotes } from '../../store/NotesProvider';
import { fonts, noOutline, radius, type Theme, type as typeStyles, useTheme } from '../../theme';

export default function NoteScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes, now, update, trash, restore, destroy, discardIfEmpty, add } = useNotes();
  const note = notes.find((n) => n.id === id);

  const body = note?.body ?? '';
  const [sheet, setSheet] = useState(false);
  // Cursor position, as last reported by the text field. Null until it reports one,
  // in which case inserts go at the end of the note.
  const selection = useRef<{ start: number; end: number } | null>(null);
  const bodyRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Leaving a brand-new note without typing anything should not leave a blank note behind.
  // The store's functions change identity on every edit, so read the latest one through a ref
  // and run the cleanup only when this screen really goes away.
  const discardRef = useRef(discardIfEmpty);
  useEffect(() => {
    discardRef.current = discardIfEmpty;
  });
  useEffect(() => () => discardRef.current(id), [id]);

  const actions = useMemo(() => detectSmartActions(body, new Date(now)), [body, now]);
  const checklist = useMemo(() => parseChecklist(body), [body]);
  const links = useMemo(() => extractLinks(body), [body]);
  const linkedFrom = useMemo(() => (note ? backlinks(notes, note) : []), [notes, note]);

  if (!note) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg }]}>
        <Text style={[typeStyles.small, { color: t.muted }]}>This note no longer exists.</Text>
        <Button label="Back" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  const inTrash = note.trashedAt !== null;
  const tint = t.noteColors[note.color ?? 'paper'].bg;
  const pageBg = (note.color ?? 'paper') === 'paper' ? t.bg : tint;

  const setBodyAndSave = (next: string) => {
    update(note.id, { body: next });
  };

  const insert = (snippet: string, cursorBack = 0) => {
    haptic.tap();
    const sel = selection.current ?? { start: body.length, end: body.length };
    const start = Math.min(sel.start, body.length);
    const end = Math.min(Math.max(sel.end, start), body.length);
    const atLineStart = start === 0 || body[start - 1] === '\n';
    const text = snippet.startsWith('- [ ]') && !atLineStart ? `\n${snippet}` : snippet;
    const next = body.slice(0, start) + text + body.slice(end);
    const pos = start + text.length - cursorBack;
    selection.current = { start: pos, end: pos };
    setBodyAndSave(next);
    bodyRef.current?.focus();
    setTimeout(() => bodyRef.current?.setSelection?.(pos, pos), 0);
  };

  const runAction = async (a: SmartAction) => {
    haptic.tap();
    try {
      if (a.kind === 'link') await Linking.openURL(a.url);
      if (a.kind === 'phone') await Linking.openURL(`tel:${a.tel}`);
      if (a.kind === 'email') await Linking.openURL(`mailto:${a.address}`);
      if (a.kind === 'date') await addToCalendar(a.date, displayTitle(note), body);
    } catch {
      Alert.alert('Could not open', 'No app on this phone can handle that.');
    }
  };

  const openLink = (linkTitle: string) => {
    const target = findByTitle(notes, linkTitle) ?? add({ title: linkTitle });
    router.push(`/note/${target.id}`);
  };

  const moveToTrash = () => {
    setSheet(false);
    trash(note.id);
    haptic.soft();
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: pageBg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} variant="glass" />
        <View style={{ flex: 1 }} />
        {!inTrash ? (
          <>
            <IconButton
              icon={note.pinned ? 'pin' : 'pin-outline'}
              label={note.pinned ? 'Unpin' : 'Pin'}
              color={note.pinned ? t.accent : undefined}
              onPress={() => update(note.id, { pinned: !note.pinned })}
              variant="glass"
            />
            <IconButton icon="ellipsis-horizontal" label="Note options" onPress={() => setSheet(true)} variant="glass" />
          </>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]} keyboardShouldPersistTaps="handled">
        {inTrash ? (
          <View style={[styles.trashCard, { backgroundColor: t.fill }]}>
            <Ionicons name="trash-outline" size={20} color={t.muted} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typeStyles.label, { color: t.ink }]}>In Trash</Text>
              <Text style={[typeStyles.caption, { color: t.muted }]}>Deleted for good 30 days after it was trashed.</Text>
            </View>
            <Pressable
              onPress={() => {
                haptic.success();
                restore(note.id);
              }}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={[typeStyles.label, { color: t.accent }]}>Restore</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.meta}>
          <Text style={[typeStyles.caption, { color: t.muted }]}>Edited {formatAgo(now - note.updatedAt)}</Text>
          {note.expiresAt !== null && !inTrash ? (
            <Pill
              icon="hourglass-outline"
              label={formatRemaining(note.expiresAt - now)}
              fg={t.amber}
              bg={t.amberWash}
              onPress={() => setSheet(true)}
              accessibilityLabel="Change lifespan"
            />
          ) : null}
          {note.resurface && !inTrash ? (
            <Pill
              icon="sparkles"
              label={note.resurface.nextAt <= now ? 'Resurfacing now' : `Back ${formatWhen(new Date(note.resurface.nextAt))}`}
              fg={t.accent}
              bg={t.accentWash}
              onPress={() => setSheet(true)}
              accessibilityLabel="Change resurfacing"
            />
          ) : null}
        </View>

        <TextInput
          value={note.title}
          onChangeText={(v) => update(note.id, { title: v })}
          placeholder="Title"
          placeholderTextColor={t.faint}
          editable={!inTrash}
          // Web textareas reserve two rows; a single-line input reads better there.
          multiline={Platform.OS !== 'web'}
          style={[styles.title, { color: t.ink }, noOutline]}
          accessibilityLabel="Title"
        />
        <TextInput
          ref={bodyRef}
          value={body}
          onChangeText={setBodyAndSave}
          onSelectionChange={(e) => (selection.current = e.nativeEvent.selection)}
          placeholder={'Start writing…\n\nTry “Call Priya tomorrow at 4pm”, a link, a phone number, “- [ ] task”, or [[Another note]].'}
          placeholderTextColor={t.faint}
          multiline
          editable={!inTrash}
          textAlignVertical="top"
          autoFocus={!note.body && !note.title}
          style={[styles.body, { color: t.inkSoft }, noOutline]}
          accessibilityLabel="Note text"
        />

        {actions.length > 0 ? (
          <View>
            <SectionLabel t={t}>Noticed in your note</SectionLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles} style={styles.bleed}>
              {actions.map((a, i) => (
                <ActionTile key={i} a={a} t={t} onPress={() => runAction(a)} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {checklist.length > 0 ? (
          <View>
            <SectionLabel
              t={t}
              right={
                <Text style={[typeStyles.caption, { color: t.muted }]}>
                  {checklist.filter((c) => c.done).length} of {checklist.length}
                </Text>
              }
            >
              Checklist
            </SectionLabel>
            <View style={[styles.group, { backgroundColor: t.surface, borderColor: t.hairline }]}>
              {checklist.map((item, i) => (
                <Pressable
                  key={item.line}
                  disabled={inTrash}
                  onPress={() => {
                    haptic.tap();
                    setBodyAndSave(toggleChecklistLine(body, item.line));
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: item.done }}
                  style={[styles.checkRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline }]}
                >
                  <Ionicons name={item.done ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={item.done ? t.green : t.faint} />
                  <Text
                    style={[
                      typeStyles.body,
                      { flex: 1, color: item.done ? t.muted : t.ink, textDecorationLine: item.done ? 'line-through' : 'none' },
                    ]}
                  >
                    {item.text || ' '}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {links.length > 0 || linkedFrom.length > 0 ? (
          <View>
            <SectionLabel t={t}>Connected</SectionLabel>
            <View style={[styles.group, { backgroundColor: t.surface, borderColor: t.hairline }]}>
              {[
                ...links.map((l) => ({ key: `to:${l}`, dir: 'out' as const, label: l, exists: !!findByTitle(notes, l), go: () => openLink(l) })),
                ...linkedFrom.map((n) => ({ key: `from:${n.id}`, dir: 'in' as const, label: displayTitle(n), exists: true, go: () => router.push(`/note/${n.id}`) })),
              ].map((row, i) => (
                <Pressable
                  key={row.key}
                  onPress={() => {
                    haptic.tap();
                    row.go();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={row.dir === 'out' ? `Open linked note ${row.label}` : `Linked from ${row.label}`}
                  style={[styles.linkRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline }]}
                >
                  <View style={[styles.linkIcon, { backgroundColor: row.dir === 'out' ? t.accentWash : t.fill }]}>
                    <Ionicons name={row.dir === 'out' ? 'arrow-forward' : 'arrow-back'} size={14} color={row.dir === 'out' ? t.accent : t.muted} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.linkTitle, { color: t.ink }]} numberOfLines={1}>
                      {row.label}
                    </Text>
                    <Text style={[typeStyles.caption, { color: t.muted }]}>
                      {row.dir === 'out' ? (row.exists ? 'Linked note' : 'Tap to create') : 'Links here'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={t.faint} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Floating toolbar */}
      {!inTrash ? (
        <View style={[styles.toolbarWrap, { bottom: insets.bottom + 14 }]} pointerEvents="box-none">
          <Glass style={[styles.toolbar, t.shadowLg]} intensity={70}>
            <ToolButton icon="checkbox-outline" label="Checkbox" onPress={() => insert('- [ ] ')} t={t} />
            <ToolButton icon="link-outline" label="Link" onPress={() => insert('[[]]', 2)} t={t} />
            <View style={[styles.divider, { backgroundColor: t.hairline }]} />
            <ToolButton icon="hourglass-outline" label="Lifespan" onPress={() => setSheet(true)} t={t} active={note.expiresAt !== null} activeColor={t.amber} />
            <ToolButton icon="color-palette-outline" label="Colour" onPress={() => setSheet(true)} t={t} />
          </Glass>
        </View>
      ) : (
        <View style={[styles.toolbarWrap, { bottom: insets.bottom + 14 }]}>
          <Button
            label="Delete forever"
            icon="trash-outline"
            variant="danger"
            onPress={() => {
              destroy(note.id);
              router.back();
            }}
          />
        </View>
      )}

      {/* Options sheet */}
      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Note options">
        <View>
          <SectionLabel t={t}>Colour</SectionLabel>
          <View style={styles.swatches}>
            {NOTE_COLORS.map((c) => {
              const sel = (note.color ?? 'paper') === c;
              return (
                <PressableScale
                  key={c}
                  onPress={() => update(note.id, { color: c })}
                  hapticOnPress
                  scaleTo={0.88}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: sel }}
                  accessibilityLabel={t.noteColors[c].label}
                  style={[styles.swatchRing, { borderColor: sel ? t.ink : 'transparent' }]}
                >
                  <View style={[styles.swatch, { backgroundColor: t.noteColors[c].bg, borderColor: t.hairline }]}>
                    <View style={[styles.swatchDot, { backgroundColor: t.noteColors[c].dot }]} />
                  </View>
                </PressableScale>
              );
            })}
          </View>
        </View>

        <View>
          <SectionLabel t={t}>Lifespan</SectionLabel>
          <Text style={[typeStyles.small, { color: t.muted, marginBottom: 12 }]}>
            {note.expiresAt !== null
              ? `Self-destructs ${formatWhen(new Date(note.expiresAt))}, then rests in Trash for 30 days.`
              : 'Kept until you delete it. For throwaway notes, choose how long it should live.'}
          </Text>
          <View style={styles.choiceGrid}>
            <Choice label="Forever" selected={note.expiresAt === null} onPress={() => update(note.id, { expiresAt: null })} t={t} />
            {LIFESPANS.map((l) => (
              <Choice key={l.label} label={l.label} onPress={() => update(note.id, { expiresAt: Date.now() + l.ms })} t={t} />
            ))}
          </View>
        </View>

        <View style={[styles.switchCard, { backgroundColor: t.fill }]}>
          <View style={[styles.switchIcon, { backgroundColor: t.accentWash }]}>
            <Ionicons name="sparkles" size={18} color={t.accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typeStyles.label, { color: t.ink, fontSize: 15 }]}>Resurface</Text>
            <Text style={[typeStyles.caption, { color: t.muted }]}>
              {note.resurface ? `Next visit ${formatWhen(new Date(note.resurface.nextAt))}` : 'Off: this note stays put'}
            </Text>
          </View>
          <Switch
            value={note.resurface !== null}
            onValueChange={(on) => {
              haptic.tap();
              update(note.id, { resurface: on ? startResurface(Date.now()) : null });
            }}
            trackColor={{ true: t.accent, false: t.fillStrong }}
            thumbColor="#FFFFFF"
            {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : null)}
            accessibilityLabel="Resurface this note"
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            style={{ flex: 1 }}
            variant="secondary"
            icon="archive-outline"
            label={note.archived ? 'Unarchive' : 'Archive'}
            onPress={() => {
              update(note.id, { archived: !note.archived });
              setSheet(false);
            }}
          />
          <Button style={{ flex: 1 }} variant="danger" icon="trash-outline" label="Delete" onPress={moveToTrash} />
        </View>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const ACTION_META: Record<SmartAction['kind'], { icon: IconName; verb: string }> = {
  date: { icon: 'calendar-outline', verb: 'Add to calendar' },
  link: { icon: 'globe-outline', verb: 'Open link' },
  phone: { icon: 'call-outline', verb: 'Call' },
  email: { icon: 'mail-outline', verb: 'Send email' },
};

function ActionTile({ a, t, onPress }: { a: SmartAction; t: Theme; onPress: () => void }) {
  const meta = ACTION_META[a.kind];
  const color = a.kind === 'date' ? t.blue : a.kind === 'phone' ? t.green : a.kind === 'email' ? t.amber : t.accent;
  const wash = a.kind === 'date' ? t.blueWash : a.kind === 'phone' ? 'rgba(47,143,91,0.12)' : a.kind === 'email' ? t.amberWash : t.accentWash;
  const detail = a.kind === 'date' ? formatWhen(a.date) : a.label;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${meta.verb}: ${detail}`}
      style={[styles.tile, { backgroundColor: t.surface, borderColor: t.hairline }, t.shadow]}
    >
      <View style={[styles.tileIcon, { backgroundColor: wash }]}>
        <Ionicons name={meta.icon} size={18} color={color} />
      </View>
      <Text style={[typeStyles.label, { color: t.ink }]} numberOfLines={1}>
        {meta.verb}
      </Text>
      <Text style={[typeStyles.caption, { color: t.muted }]} numberOfLines={1}>
        {detail}
      </Text>
    </PressableScale>
  );
}

function ToolButton({
  icon,
  label,
  onPress,
  t,
  active,
  activeColor,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  t: Theme;
  active?: boolean;
  activeColor?: string;
}) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.88} accessibilityRole="button" accessibilityLabel={label} style={styles.tool}>
      <Ionicons name={icon} size={22} color={active ? activeColor : t.ink} />
    </PressableScale>
  );
}

function Choice({ label, onPress, selected, t }: { label: string; onPress: () => void; selected?: boolean; t: Theme }) {
  return (
    <PressableScale
      onPress={onPress}
      hapticOnPress
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[styles.choice, { backgroundColor: selected ? t.ink : t.fill }]}
    >
      <Text style={[typeStyles.label, { color: selected ? t.bg : t.ink }]}>{label}</Text>
    </PressableScale>
  );
}

async function addToCalendar(date: Date, title: string, description: string) {
  if (Platform.OS === 'android') {
    await IntentLauncher.startActivityAsync('android.intent.action.INSERT', {
      data: 'content://com.android.calendar/events',
      extra: {
        title,
        description,
        beginTime: date.getTime(),
        endTime: date.getTime() + 60 * 60 * 1000,
      },
    });
    return;
  }
  Alert.alert('Calendar', `${title}\n${formatWhen(date)}\n\nAdding to the calendar works on Android.`);
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 6 },
  content: { paddingHorizontal: 22, paddingTop: 8, gap: 26 },
  trashCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: -14 },
  title: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 46, letterSpacing: -0.4, padding: 0 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 27, minHeight: 180, padding: 0, marginTop: -12 },
  bleed: { marginHorizontal: -22 },
  tiles: { paddingHorizontal: 22, gap: 10, paddingBottom: 6 },
  tile: { width: 156, borderRadius: radius.lg, padding: 14, gap: 4, borderWidth: StyleSheet.hairlineWidth },
  tileIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  group: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, overflow: 'hidden' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  linkIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  linkTitle: { fontFamily: fonts.serif, fontSize: 19, lineHeight: 23 },
  toolbarWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, paddingHorizontal: 8, height: 58, gap: 2 },
  tool: { width: 48, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  divider: { width: 1, height: 24, marginHorizontal: 6 },
  swatches: { flexDirection: 'row', justifyContent: 'space-between' },
  swatchRing: { borderWidth: 2, borderRadius: 26, padding: 3 },
  swatch: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  swatchDot: { width: 12, height: 12, borderRadius: 6 },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingHorizontal: 16, height: 40, borderRadius: radius.pill, justifyContent: 'center' },
  switchCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg },
  switchIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
