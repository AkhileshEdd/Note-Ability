import * as IntentLauncher from 'expo-intent-launcher';
import { router, Stack, useLocalSearchParams } from 'expo-router';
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

import { Chip } from '../../components/Chip';
import {
  backlinks,
  detectSmartActions,
  displayTitle,
  extractLinks,
  findByTitle,
  parseChecklist,
  toggleChecklistLine,
  type SmartAction,
} from '../../lib/extract';
import { LIFESPANS } from '../../lib/lifespan';
import { startResurface } from '../../lib/resurface';
import { formatAgo, formatRemaining, formatWhen } from '../../lib/time';
import { useNotes } from '../../store/NotesProvider';
import { useTheme } from '../../theme';

export default function NoteScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes, now, update, trash, restore, destroy, discardIfEmpty, add } = useNotes();
  const note = notes.find((n) => n.id === id);

  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const selection = useRef({ start: (note?.body ?? '').length, end: (note?.body ?? '').length });
  const bodyRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Keep local text in step if the note changes elsewhere (checklist taps, restore).
  useEffect(() => {
    if (note && note.body !== body) setBody(note.body);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.body]);

  // Leaving a brand-new note without typing anything should not leave a blank note behind.
  // The store's functions change identity on every edit, so read the latest one through a ref
  // and run the cleanup only when this screen really goes away.
  const discardRef = useRef(discardIfEmpty);
  discardRef.current = discardIfEmpty;
  useEffect(() => () => discardRef.current(id), [id]);

  const actions = useMemo(() => detectSmartActions(body, new Date(now)), [body, now]);
  const checklist = useMemo(() => parseChecklist(body), [body]);
  const links = useMemo(() => extractLinks(body), [body]);
  const linkedFrom = useMemo(() => (note ? backlinks(notes, note) : []), [notes, note]);

  if (!note) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg }]}>
        <Text style={{ color: t.textMuted }}>This note no longer exists.</Text>
      </View>
    );
  }

  const inTrash = note.trashedAt !== null;

  const setBodyAndSave = (next: string) => {
    setBody(next);
    update(note.id, { body: next });
  };

  const insert = (snippet: string, cursorBack = 0) => {
    const { start, end } = selection.current;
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

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          headerRight: () =>
            inTrash ? null : (
              <View style={styles.headerActions}>
                <HeaderButton
                  label={note.pinned ? 'Unpin' : 'Pin'}
                  icon={note.pinned ? '📌' : '📍'}
                  onPress={() => update(note.id, { pinned: !note.pinned })}
                  color={t.text}
                />
                <HeaderButton
                  label="Move to trash"
                  icon="🗑"
                  onPress={() => {
                    trash(note.id);
                    router.back();
                  }}
                  color={t.text}
                />
              </View>
            ),
        }}
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {inTrash ? (
          <View style={[styles.card, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontWeight: '700' }}>This note is in Trash</Text>
            <Text style={{ color: t.textMuted }}>It will be deleted for good 30 days after it was trashed.</Text>
            <View style={styles.row}>
              <Chip label="Restore" onPress={() => restore(note.id)} bg={t.accent} fg={t.accentText} />
              <Chip
                label="Delete forever"
                onPress={() => {
                  destroy(note.id);
                  router.back();
                }}
                bg={t.surface}
                fg={t.danger}
                border={t.danger}
              />
            </View>
          </View>
        ) : null}

        <TextInput
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            update(note.id, { title: v });
          }}
          placeholder="Title"
          placeholderTextColor={t.textMuted}
          editable={!inTrash}
          style={[styles.title, { color: t.text }]}
          accessibilityLabel="Title"
        />
        <TextInput
          ref={bodyRef}
          value={body}
          onChangeText={setBodyAndSave}
          onSelectionChange={(e) => (selection.current = e.nativeEvent.selection)}
          placeholder={'Start writing…\n\nTry: “Call Priya tomorrow at 4pm”, a link, a phone number, “- [ ] task”, or [[Another note]].'}
          placeholderTextColor={t.textMuted}
          multiline
          editable={!inTrash}
          textAlignVertical="top"
          autoFocus={!note.body && !note.title}
          style={[styles.body, { color: t.text }]}
          accessibilityLabel="Note text"
        />

        {!inTrash ? (
          <View style={styles.row}>
            <Chip label="☑ Checkbox" onPress={() => insert('- [ ] ')} bg={t.surfaceAlt} fg={t.text} />
            <Chip label="[[ Link a note ]]" onPress={() => insert('[[]]', 2)} bg={t.surfaceAlt} fg={t.text} />
          </View>
        ) : null}

        {actions.length > 0 ? (
          <Section title="Smart actions" hint="Found in your text, on your phone. Nothing leaves the device." t={t}>
            <View style={styles.row}>
              {actions.map((a, i) => (
                <Chip
                  key={i}
                  label={actionLabel(a)}
                  onPress={() => runAction(a)}
                  bg={a.kind === 'date' ? t.dateSoft : t.surfaceAlt}
                  fg={a.kind === 'date' ? t.date : t.text}
                  accessibilityLabel={actionA11y(a)}
                />
              ))}
            </View>
          </Section>
        ) : null}

        {checklist.length > 0 ? (
          <Section title={`Checklist · ${checklist.filter((c) => c.done).length}/${checklist.length}`} t={t}>
            {checklist.map((item) => (
              <Pressable
                key={item.line}
                disabled={inTrash}
                onPress={() => setBodyAndSave(toggleChecklistLine(body, item.line))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.done }}
                style={styles.checkRow}
              >
                <Text style={[styles.checkBox, { color: item.done ? t.accent : t.textMuted }]}>
                  {item.done ? '☑' : '☐'}
                </Text>
                <Text
                  style={[
                    styles.checkText,
                    { color: item.done ? t.textMuted : t.text, textDecorationLine: item.done ? 'line-through' : 'none' },
                  ]}
                >
                  {item.text || ' '}
                </Text>
              </Pressable>
            ))}
          </Section>
        ) : null}

        {links.length > 0 || linkedFrom.length > 0 ? (
          <Section title="Connected notes" hint="Write [[Title]] to link. Missing notes are created when you tap." t={t}>
            {links.length > 0 ? (
              <View style={styles.row}>
                {links.map((l) => (
                  <Chip
                    key={l}
                    label={`→ ${l}${findByTitle(notes, l) ? '' : ' (new)'}`}
                    onPress={() => openLink(l)}
                    bg={t.accentSoft}
                    fg={t.text}
                  />
                ))}
              </View>
            ) : null}
            {linkedFrom.length > 0 ? (
              <View style={styles.row}>
                {linkedFrom.map((n) => (
                  <Chip
                    key={n.id}
                    label={`← ${displayTitle(n)}`}
                    onPress={() => router.push(`/note/${n.id}`)}
                    bg={t.surfaceAlt}
                    fg={t.text}
                    accessibilityLabel={`Linked from ${displayTitle(n)}`}
                  />
                ))}
              </View>
            ) : null}
          </Section>
        ) : null}

        {!inTrash ? (
          <>
            <Section
              title="Lifespan"
              hint={
                note.expiresAt !== null
                  ? `Self-destructs in ${formatRemaining(note.expiresAt - now).replace(' left', '')} (${formatWhen(new Date(note.expiresAt))}), then sits in Trash for 30 days.`
                  : 'Kept until you delete it. Pick a lifespan for throwaway notes: parking spots, door codes, one-off lists.'
              }
              t={t}
            >
              <View style={styles.row}>
                <Chip
                  label="Forever"
                  onPress={() => update(note.id, { expiresAt: null })}
                  bg={note.expiresAt === null ? t.text : t.surface}
                  fg={note.expiresAt === null ? t.bg : t.text}
                  border={note.expiresAt === null ? t.text : t.border}
                />
                {LIFESPANS.map((l) => (
                  <Chip
                    key={l.label}
                    label={`⏳ ${l.label}`}
                    onPress={() => update(note.id, { expiresAt: Date.now() + l.ms })}
                    bg={t.surface}
                    fg={t.timer}
                    border={t.border}
                    accessibilityLabel={`Self-destruct in ${l.label}`}
                  />
                ))}
              </View>
            </Section>

            <Section title="Resurface" t={t}>
              <View style={styles.switchRow}>
                <Text style={{ color: t.textMuted, flex: 1, lineHeight: 20 }}>
                  {note.resurface
                    ? `Comes back ${note.resurface.nextAt <= now ? 'now' : `on ${formatWhen(new Date(note.resurface.nextAt))}`}. Each time you keep it, the wait gets longer.`
                    : 'Off. Turn on to have this note come back for a look so it never gets buried.'}
                </Text>
                <Switch
                  value={note.resurface !== null}
                  onValueChange={(on) => update(note.id, { resurface: on ? startResurface(Date.now()) : null })}
                  trackColor={{ true: t.accent, false: t.border }}
                  accessibilityLabel="Resurface this note"
                />
              </View>
            </Section>

            <View style={styles.row}>
              <Chip
                label={note.archived ? 'Move out of archive' : 'Archive'}
                onPress={() => update(note.id, { archived: !note.archived })}
                bg={t.surface}
                fg={t.text}
                border={t.border}
              />
            </View>
          </>
        ) : null}

        <Text style={[styles.meta, { color: t.textMuted }]}>
          Created {formatAgo(now - note.createdAt)} · edited {formatAgo(now - note.updatedAt)}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function actionLabel(a: SmartAction): string {
  switch (a.kind) {
    case 'date':
      return `📅 ${formatWhen(a.date)} · add to calendar`;
    case 'link':
      return `🔗 ${a.label}`;
    case 'phone':
      return `📞 ${a.label}`;
    case 'email':
      return `✉️ ${a.label}`;
  }
}

function actionA11y(a: SmartAction): string {
  switch (a.kind) {
    case 'date':
      return `Add ${formatWhen(a.date)} to calendar`;
    case 'link':
      return `Open link ${a.label}`;
    case 'phone':
      return `Call ${a.label}`;
    case 'email':
      return `Email ${a.label}`;
  }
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

function HeaderButton({ icon, label, onPress, color }: { icon: string; label: string; onPress: () => void; color: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={styles.headerBtn}>
      <Text style={{ fontSize: 20, color }}>{icon}</Text>
    </Pressable>
  );
}

function Section({
  title,
  hint,
  children,
  t,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  t: ReturnType<typeof useTheme>;
}) {
  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Text style={[styles.sectionTitle, { color: t.text }]}>{title}</Text>
      {hint ? <Text style={[styles.hint, { color: t.textMuted }]}>{hint}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  headerActions: { flexDirection: 'row' },
  headerBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '800', paddingVertical: 4 },
  body: { fontSize: 17, lineHeight: 25, minHeight: 200 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  hint: { fontSize: 13, lineHeight: 18, marginTop: -4 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
  checkBox: { fontSize: 22 },
  checkText: { fontSize: 16, flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meta: { fontSize: 12, textAlign: 'center' },
});
