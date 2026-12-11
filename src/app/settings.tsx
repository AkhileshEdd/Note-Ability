import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { fromBackup, toBackup } from '../lib/notes';
import { RESURFACE_INTERVALS_DAYS } from '../lib/resurface';
import { useNotes } from '../store/NotesProvider';
import { useTheme } from '../theme';

export default function Settings() {
  const t = useTheme();
  const { notes, importNotes, emptyTrash } = useNotes();
  const [status, setStatus] = useState<string | null>(null);

  const stats = useMemo(() => {
    const live = notes.filter((n) => n.trashedAt === null);
    return {
      total: live.length,
      resurfacing: live.filter((n) => n.resurface && !n.archived).length,
      temporary: live.filter((n) => n.expiresAt !== null).length,
      trash: notes.length - live.length,
    };
  }, [notes]);

  const exportBackup = async () => {
    const json = JSON.stringify(toBackup(notes), null, 2);
    const name = `note-ability-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const file = new File(Paths.cache, name);
        if (file.exists) file.delete();
        file.create();
        file.write(json);
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your Note-Ability backup' });
      }
      setStatus(`Exported ${notes.length} notes.`);
    } catch (e) {
      setStatus(`Export failed: ${(e as Error).message}`);
    }
  };

  const importBackup = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
      if (res.canceled) return;
      const asset = res.assets[0];
      const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
      const incoming = fromBackup(text);
      importNotes(incoming);
      setStatus(`Imported ${incoming.length} notes. Notes with the same id were replaced by the backup copy.`);
    } catch (e) {
      setStatus(`Import failed: ${(e as Error).message}`);
    }
  };

  const confirmEmptyTrash = () => {
    if (Platform.OS === 'web') {
      emptyTrash();
      return;
    }
    Alert.alert('Empty trash?', `${stats.trash} notes will be deleted for good.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: emptyTrash },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <Text style={[styles.h, { color: t.text }]}>Your notes stay on this phone</Text>
        <Text style={[styles.p, { color: t.textMuted }]}>
          No account, no cloud, no tracking. Smart actions are worked out on the device. Back up to a file whenever you
          like and keep it wherever you trust.
        </Text>
        <View style={styles.statsRow}>
          <Stat n={stats.total} label="notes" t={t} />
          <Stat n={stats.resurfacing} label="resurfacing" t={t} />
          <Stat n={stats.temporary} label="self-destructing" t={t} />
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <Text style={[styles.h, { color: t.text }]}>Backup</Text>
        <Button label="Export all notes to a file" onPress={exportBackup} t={t} primary />
        <Button label="Import from a backup file" onPress={importBackup} t={t} />
        {status ? <Text style={[styles.p, { color: t.text }]}>{status}</Text> : null}
      </View>

      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <Text style={[styles.h, { color: t.text }]}>Trash</Text>
        <Text style={[styles.p, { color: t.textMuted }]}>
          {stats.trash} {stats.trash === 1 ? 'note' : 'notes'} in Trash. Notes are deleted for good 30 days after they are
          trashed or self-destruct.
        </Text>
        {stats.trash > 0 ? <Button label="Empty trash now" onPress={confirmEmptyTrash} t={t} danger /> : null}
      </View>

      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <Text style={[styles.h, { color: t.text }]}>How Note-Ability works</Text>
        <Text style={[styles.p, { color: t.textMuted }]}>
          🔁 <Text style={{ fontWeight: '700', color: t.text }}>Resurface</Text> — notes come back after{' '}
          {RESURFACE_INTERVALS_DAYS.join(', ')} days. Keep one and its next visit is further away; mark it done and it
          goes to the archive.
          {'\n\n'}⏳ <Text style={{ fontWeight: '700', color: t.text }}>Lifespan</Text> — give a note an hour, a day, a
          week or a month. It cleans itself up when the time is up.
          {'\n\n'}📅 <Text style={{ fontWeight: '700', color: t.text }}>Smart actions</Text> — write “dentist friday
          3pm”, a phone number, an email or a link and get a one-tap button for it.
          {'\n\n'}🔗 <Text style={{ fontWeight: '700', color: t.text }}>[[Links]]</Text> — connect notes by title and see
          what links back.
        </Text>
      </View>
    </ScrollView>
  );
}

function Stat({ n, label, t }: { n: number; label: string; t: ReturnType<typeof useTheme> }) {
  return (
    <View style={[styles.stat, { backgroundColor: t.surfaceAlt }]}>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{n}</Text>
      <Text style={{ color: t.textMuted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

function Button({
  label,
  onPress,
  t,
  primary,
  danger,
}: {
  label: string;
  onPress: () => void;
  t: ReturnType<typeof useTheme>;
  primary?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: primary ? t.accent : t.surface,
          borderColor: danger ? t.danger : primary ? t.accent : t.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text style={{ color: primary ? t.accentText : danger ? t.danger : t.text, fontWeight: '700', fontSize: 15 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  card: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 10 },
  h: { fontSize: 16, fontWeight: '800' },
  p: { fontSize: 14, lineHeight: 21 },
  statsRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, borderRadius: 10, padding: 10, alignItems: 'center' },
  button: { borderRadius: 12, borderWidth: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
