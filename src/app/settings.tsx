import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { type ReactNode, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic, IconButton, type IconName, SectionLabel } from '../components/ui';
import { fromBackup, toBackup } from '../lib/notes';
import { RESURFACE_INTERVALS_DAYS } from '../lib/resurface';
import { useNotes } from '../store/NotesProvider';
import { fonts, radius, type Theme, type as typeStyles, useTheme } from '../theme';

export default function Settings() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { notes, importNotes, emptyTrash } = useNotes();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const stats = useMemo(() => {
    const live = notes.filter((n) => n.trashedAt === null);
    return {
      total: live.length,
      resurfacing: live.filter((n) => n.resurface && !n.archived).length,
      fleeting: live.filter((n) => n.expiresAt !== null).length,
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
      haptic.success();
      setStatus({ ok: true, text: `Exported ${notes.length} notes.` });
    } catch (e) {
      setStatus({ ok: false, text: `Export failed: ${(e as Error).message}` });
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
      haptic.success();
      setStatus({ ok: true, text: `Imported ${incoming.length} notes. Notes with the same id were replaced by the backup copy.` });
    } catch (e) {
      setStatus({ ok: false, text: `Import failed: ${(e as Error).message}` });
    }
  };

  const confirmEmptyTrash = () => {
    if (stats.trash === 0) return;
    if (Platform.OS === 'web') {
      emptyTrash();
      return;
    }
    Alert.alert('Empty Trash?', `${stats.trash} ${stats.trash === 1 ? 'note' : 'notes'} will be deleted for good.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: emptyTrash },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 40 }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
      </View>
      <Text style={[typeStyles.display, styles.pad, { color: t.ink, marginBottom: 22 }]} accessibilityRole="header">
        Settings
      </Text>

      {/* Privacy card */}
      <View style={[styles.pad, { marginBottom: 28 }]}>
        <View style={[styles.privacy, { backgroundColor: t.ink }]}>
          <Ionicons name="shield-checkmark" size={26} color={t.bg} />
          <Text style={[styles.privacyTitle, { color: t.bg }]}>
            Your notes never{'\n'}
            <Text style={{ fontFamily: fonts.serifItalic }}>leave this phone.</Text>
          </Text>
          <Text style={[typeStyles.small, { color: t.bg, opacity: 0.7 }]}>
            No account, no cloud, no tracking. Even the smart actions are worked out on the device.
          </Text>
          <View style={styles.stats}>
            <Stat n={stats.total} label="Notes" t={t} />
            <Stat n={stats.resurfacing} label="Resurfacing" t={t} />
            <Stat n={stats.fleeting} label="Fleeting" t={t} />
          </View>
        </View>
      </View>

      <Group title="Backup" t={t}>
        <Row icon="cloud-upload-outline" tint={t.blue} wash={t.blueWash} title="Export all notes" detail="Save a file you control" onPress={exportBackup} t={t} />
        <Row icon="cloud-download-outline" tint={t.green} wash="rgba(47,143,91,0.12)" title="Import a backup" detail="Merge notes from a file" onPress={importBackup} t={t} />
      </Group>
      {status ? (
        <Text style={[typeStyles.small, styles.pad, { color: status.ok ? t.green : t.danger, marginTop: -16, marginBottom: 24 }]}>{status.text}</Text>
      ) : null}

      <Group title="Storage" t={t}>
        <Row
          icon="trash-outline"
          tint={t.danger}
          wash="rgba(217,48,37,0.10)"
          title="Empty Trash"
          detail={stats.trash ? `${stats.trash} ${stats.trash === 1 ? 'note' : 'notes'} · auto-deleted after 30 days` : 'Trash is empty'}
          onPress={confirmEmptyTrash}
          t={t}
          destructive
        />
      </Group>

      <Group title="How Note-Ability works" t={t}>
        <Explain
          icon="sparkles"
          tint={t.accent}
          wash={t.accentWash}
          title="Resurface"
          text={`Notes come back after ${RESURFACE_INTERVALS_DAYS.join(', ')} days. Keep one and its next visit moves further out.`}
          t={t}
        />
        <Explain
          icon="hourglass-outline"
          tint={t.amber}
          wash={t.amberWash}
          title="Fleeting notes"
          text="Give a note an hour, a day, a week or a month. It tidies itself away when the time is up."
          t={t}
        />
        <Explain
          icon="calendar-outline"
          tint={t.blue}
          wash={t.blueWash}
          title="Noticed in your note"
          text="Dates, phone numbers, emails and links become one-tap actions."
          t={t}
        />
        <Explain icon="link-outline" tint={t.inkSoft} wash={t.fill} title="[[Links]]" text="Connect notes by title and see what links back." t={t} />
      </Group>

      <Text style={[typeStyles.caption, { color: t.faint, textAlign: 'center' }]}>Note-Ability 1.0</Text>
    </ScrollView>
  );
}

function Stat({ n, label, t }: { n: number; label: string; t: Theme }) {
  return (
    <View style={styles.stat}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 34, lineHeight: 38, color: t.bg }}>{n}</Text>
      <Text style={[typeStyles.caption, { color: t.bg, opacity: 0.6 }]}>{label}</Text>
    </View>
  );
}

function Group({ title, children, t }: { title: string; children: ReactNode; t: Theme }) {
  const items = Array.isArray(children) ? children : [children];
  return (
    <View style={[styles.pad, { marginBottom: 28 }]}>
      <SectionLabel t={t}>{title}</SectionLabel>
      <View style={[styles.group, { backgroundColor: t.surface, borderColor: t.hairline }, t.shadow]}>
        {items.map((c, i) => (
          <View key={i}>
            {i > 0 ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.hairline, marginLeft: 62 }} /> : null}
            {c}
          </View>
        ))}
      </View>
    </View>
  );
}

function IconTile({ icon, tint, wash }: { icon: IconName; tint: string; wash: string }) {
  return (
    <View style={[styles.iconTile, { backgroundColor: wash }]}>
      <Ionicons name={icon} size={18} color={tint} />
    </View>
  );
}

function Row({
  icon,
  tint,
  wash,
  title,
  detail,
  onPress,
  t,
  destructive,
}: {
  icon: IconName;
  tint: string;
  wash: string;
  title: string;
  detail: string;
  onPress: () => void;
  t: Theme;
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? t.fill : 'transparent' }]}
    >
      <IconTile icon={icon} tint={tint} wash={wash} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typeStyles.label, { color: destructive ? t.danger : t.ink, fontSize: 15 }]}>{title}</Text>
        <Text style={[typeStyles.caption, { color: t.muted }]}>{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={t.faint} />
    </Pressable>
  );
}

function Explain({ icon, tint, wash, title, text, t }: { icon: IconName; tint: string; wash: string; title: string; text: string; t: Theme }) {
  return (
    <View style={[styles.row, { alignItems: 'flex-start' }]}>
      <IconTile icon={icon} tint={tint} wash={wash} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[typeStyles.label, { color: t.ink, fontSize: 15 }]}>{title}</Text>
        <Text style={[typeStyles.small, { color: t.muted }]}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, marginBottom: 6 },
  pad: { paddingHorizontal: 20 },
  privacy: { borderRadius: radius.xl, padding: 22, gap: 10 },
  privacyTitle: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 34, marginTop: 6 },
  stats: { flexDirection: 'row', marginTop: 10 },
  stat: { flex: 1, gap: 2 },
  group: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 13, minHeight: 60 },
  iconTile: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
