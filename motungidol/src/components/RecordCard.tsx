import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FeedRecord, PrayerWithIntercession } from '@/data/types';
import { colors, radius, recordTypeStyle, spacing, typography } from '@/theme/tokens';

import { Avatar, Badge, Card } from './ui';

/** "3분 전" / "어제" 같은 상대 시각 */
export function relativeTime(iso: string): string {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return '방금';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return '어제';
  if (diffDay < 7) return `${diffDay}일 전`;
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function verseRef(w: NonNullable<FeedRecord['word']>) {
  const range = w.verse_end && w.verse_end !== w.verse_start
    ? `${w.verse_start}-${w.verse_end}`
    : `${w.verse_start}`;
  return `${w.book} ${w.chapter}:${range}`;
}

/**
 * 피드 카드 (§3.1) — 작성자 아바타 + 유형 배지로 "누구의 어떤 기록인지" 한눈에 들어오게.
 * 유형별 상세(말씀 인용구 / 찬양 썸네일)와 기도제목·[함께해요]를 카드 안에 인라인으로 담는다.
 */
export function RecordCard({
  record,
  onToggleIntercession,
}: {
  record: FeedRecord;
  onToggleIntercession?: (prayer: PrayerWithIntercession) => void;
}) {
  const typeStyle = recordTypeStyle[record.type];

  return (
    <Card>
      <View style={styles.head}>
        <Avatar name={record.author.display_name} />
        <View style={styles.headText}>
          <Text style={styles.author}>{record.author.display_name}</Text>
          <Text style={styles.time}>{relativeTime(record.created_at)}</Text>
        </View>
        <Badge label={typeStyle.label} tint={typeStyle.tint} />
      </View>

      {record.word ? (
        <View style={styles.quote}>
          <Text style={styles.quoteRef}>
            {verseRef(record.word)} · {record.word.bible_version}
          </Text>
          <Text style={styles.quoteText}>{record.word.verse_text}</Text>
        </View>
      ) : null}

      {record.praise ? (
        <View style={styles.praise}>
          {record.praise.thumbnail_url ? (
            <Image source={{ uri: record.praise.thumbnail_url }} style={styles.thumb} />
          ) : (
            <View style={[styles.thumb, styles.thumbPlaceholder]}>
              <Text style={styles.thumbPlaceholderText}>▶</Text>
            </View>
          )}
          <View style={styles.praiseText}>
            <Text style={styles.praiseTitle} numberOfLines={2}>
              {record.praise.title}
            </Text>
            {record.praise.channel_title ? (
              <Text style={styles.praiseChannel} numberOfLines={1}>
                {record.praise.channel_title}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {record.content ? <Text style={styles.body}>{record.content}</Text> : null}

      {record.images.length > 0 ? (
        <View style={styles.images}>
          {record.images.map((uri) => (
            <Image key={uri} source={{ uri }} style={styles.image} />
          ))}
        </View>
      ) : null}

      {record.hashtags.length > 0 ? (
        <View style={styles.tags}>
          {record.hashtags.map((t) => (
            <Text key={t} style={styles.tag}>
              #{t}
            </Text>
          ))}
        </View>
      ) : null}

      {record.prayer ? (
        <PrayerBlock prayer={record.prayer} onToggleIntercession={onToggleIntercession} />
      ) : null}
    </Card>
  );
}

/** 카드 하단에 붙는 기도제목 + [함께해요] (§3.3) */
export function PrayerBlock({
  prayer,
  onToggleIntercession,
}: {
  prayer: PrayerWithIntercession;
  onToggleIntercession?: (prayer: PrayerWithIntercession) => void;
}) {
  const answered = prayer.status === 'answered';
  return (
    <View style={styles.prayer}>
      <View style={styles.prayerHead}>
        <Text style={styles.prayerLabel}>기도</Text>
        {answered ? <Text style={styles.answered}>응답 완료</Text> : null}
      </View>
      <Text style={[styles.prayerText, answered && styles.prayerTextAnswered]}>
        {prayer.content}
      </Text>
      <View style={styles.prayerFoot}>
        <Pressable
          onPress={() => onToggleIntercession?.(prayer)}
          disabled={!onToggleIntercession}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.joinButton,
            prayer.joined_by_me && styles.joinButtonActive,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.joinText, prayer.joined_by_me && styles.joinTextActive]}>
            {prayer.joined_by_me ? '함께하는 중' : '함께해요'}
          </Text>
        </Pressable>
        {prayer.intercessors.length > 0 ? (
          <View style={styles.intercessors}>
            {prayer.intercessors.slice(0, 4).map((u, i) => (
              <View key={u.id} style={[styles.intercessorAvatar, i > 0 && styles.overlap]}>
                <Avatar name={u.display_name} size={22} />
              </View>
            ))}
            <Text style={styles.intercessorCount}>{prayer.intercessors.length}명</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headText: { flex: 1, gap: 2 },
  author: { ...typography.heading, color: colors.text },
  time: { ...typography.caption, color: colors.textFaint },

  quote: {
    backgroundColor: colors.surfaceSunken,
    borderLeftWidth: 2,
    borderLeftColor: colors.text,
    borderRadius: radius.sm,
    padding: spacing.md,
    gap: spacing.sm,
  },
  quoteRef: { ...typography.caption, color: colors.textMuted },
  quoteText: { ...typography.body, color: colors.text, lineHeight: 23 },

  praise: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surfaceSunken,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  thumb: { width: 96, height: 54, borderRadius: radius.sm, backgroundColor: colors.avatar },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  thumbPlaceholderText: { color: colors.text, fontSize: 18 },
  praiseText: { flex: 1, justifyContent: 'center', gap: 4 },
  praiseTitle: { ...typography.label, color: colors.text },
  praiseChannel: { ...typography.caption, color: colors.textFaint },

  body: { ...typography.body, color: colors.text, lineHeight: 23 },

  images: { flexDirection: 'row', gap: spacing.sm },
  image: { flex: 1, aspectRatio: 1, borderRadius: radius.sm, backgroundColor: colors.avatar },

  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: { ...typography.caption, color: colors.textMuted },

  prayer: {
    marginTop: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  prayerHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  prayerLabel: { ...typography.caption, color: colors.textMuted },
  answered: { ...typography.caption, color: colors.text },
  prayerText: { ...typography.body, color: colors.text, lineHeight: 22 },
  // 응답 완료는 색(녹색) 대신 밝기 대비로만 구분한다 — 프로토타입 색상 통일 결정 반영
  prayerTextAnswered: { color: colors.textMuted },

  prayerFoot: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  joinButton: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  joinButtonActive: { backgroundColor: colors.text, borderColor: colors.text },
  joinText: { ...typography.caption, color: colors.textMuted },
  joinTextActive: { color: colors.textInverse },
  pressed: { opacity: 0.72 },

  intercessors: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  intercessorAvatar: { borderRadius: radius.pill },
  overlap: { marginLeft: -10 },
  intercessorCount: { ...typography.caption, color: colors.textFaint },
});
