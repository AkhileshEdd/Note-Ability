import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { displayTitle } from '../lib/extract';
import type { Note } from '../lib/types';
import { fonts, radius, type as typeStyles, useTheme } from '../theme';
import { PressableScale } from './ui';

/**
 * The signature card on Home: a dark slab with the due notes fanned out like
 * a hand of cards, inviting a quick review.
 */
export function ResurfaceHero({ due, onPress }: { due: Note[]; onPress: () => void }) {
  const t = useTheme();
  const deck = due.slice(0, 3);
  const n = due.length;

  return (
    <PressableScale onPress={onPress} hapticOnPress accessibilityRole="button" accessibilityLabel={`Review ${n} resurfaced notes`} style={[styles.wrap, t.shadowLg]}>
      <LinearGradient colors={t.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        {/* Soft ember glow from the top-right corner */}
        <LinearGradient
          colors={['rgba(236,90,44,0.38)', 'rgba(236,90,44,0.10)', 'rgba(236,90,44,0)']}
          start={{ x: 1, y: 0 }}
          end={{ x: 0.35, y: 0.75 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        <View style={styles.left}>
          <View style={styles.eyebrowRow}>
            <Ionicons name="sparkles" size={13} color="#FF9A6B" />
            <Text style={[typeStyles.eyebrow, { color: '#FF9A6B' }]}>Resurface</Text>
          </View>
          <Text style={styles.headline}>
            {n === 1 ? 'One note' : `${n} notes`} came{'\n'}
            <Text style={{ fontFamily: fonts.serifItalic }}>back to you</Text>
          </Text>
          <View style={styles.cta}>
            <Text style={[typeStyles.label, { color: '#1C1915' }]}>Review</Text>
            <Ionicons name="arrow-forward" size={15} color="#1C1915" />
          </View>
        </View>

        <View style={styles.deck} pointerEvents="none">
          {deck
            .map((note, i) => ({ note, i }))
            .reverse()
            .map(({ note, i }) => {
              const rot = [6, -5, 12][i];
              const dx = [0, -14, 10][i];
              const dy = [0, 10, 18][i];
              return (
                <View
                  key={note.id}
                  style={[
                    styles.mini,
                    {
                      backgroundColor: t.dark ? '#F4F1EA' : '#FFFFFF',
                      opacity: 1 - i * 0.12,
                      transform: [{ translateX: dx }, { translateY: dy }, { rotate: `${rot}deg` }],
                    },
                  ]}
                >
                  {i === 0 ? (
                    <Text numberOfLines={3} style={styles.miniTitle}>
                      {displayTitle(note)}
                    </Text>
                  ) : (
                    <View style={[styles.miniLine, { width: '70%', height: 8, marginBottom: 4 }]} />
                  )}
                  <View style={[styles.miniLine, { width: '80%' }]} />
                  <View style={[styles.miniLine, { width: '55%' }]} />
                </View>
              );
            })}
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.xl },
  card: { borderRadius: radius.xl, padding: 22, flexDirection: 'row', overflow: 'hidden', minHeight: 176 },
  left: { flex: 1, justifyContent: 'space-between', gap: 14, zIndex: 1 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headline: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 33, color: '#F7F3EC' },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F7F3EC',
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    height: 38,
    borderRadius: radius.pill,
  },
  deck: { width: 118, alignItems: 'center', justifyContent: 'center' },
  mini: {
    position: 'absolute',
    width: 96,
    height: 112,
    borderRadius: 14,
    padding: 10,
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  miniTitle: { fontFamily: fonts.serif, fontSize: 15, lineHeight: 17, color: '#1C1915' },
  miniLine: { height: 4, borderRadius: 2, backgroundColor: 'rgba(28,25,21,0.12)' },
});
