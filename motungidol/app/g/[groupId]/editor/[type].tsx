import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, ErrorNotice, Field, Screen } from '@/components/ui';
import { getRepository } from '@/data';
import { MAX_IMAGES, type PraiseDetails, type RecordType, type WordDetails } from '@/data/types';
import { availableSampleReferences, bibleDataSource, lookup } from '@/features/bible';
import { isYoutubeConfigured, searchPraise, type PraiseSearchResult } from '@/features/youtube';
import { useGroupId } from '@/lib/groupContext';
import { colors, radius, recordTypeStyle, spacing, typography } from '@/theme/tokens';

/**
 * ⑤⑥⑦ 기록 에디터 — 유형별 맞춤 입력 (§3.2).
 * 저장하면 곧바로 ⑧ 기도 제목 입력으로 넘어가되, 거기서 건너뛸 수 있다 (§3.3 확정: 선택형).
 */
export default function EditorScreen() {
  const groupId = useGroupId();
  const { type } = useLocalSearchParams<{ type: RecordType }>();
  const router = useRouter();
  const navigation = useNavigation();
  const repo = getRepository();

  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // 말씀
  const [reference, setReference] = useState('');
  const [word, setWord] = useState<WordDetails | null>(null);

  // 찬양
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PraiseSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [praise, setPraise] = useState<PraiseDetails | null>(null);

  // 묵상/일상
  const [images, setImages] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const label = recordTypeStyle[type]?.label ?? '기록';

  useEffect(() => {
    navigation.setOptions({ title: `${label} 기록` });
  }, [navigation, label]);

  // 해시태그 자동완성 — §7 확정: 같은 그룹 내 사용 이력 기반
  useEffect(() => {
    let cancelled = false;
    repo
      .suggestHashtags(groupId, tagInput)
      .then((s) => {
        if (!cancelled) setSuggestions(s.filter((t) => !tags.includes(t)));
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [repo, groupId, tagInput, tags]);

  // 찬양 검색 — 타이핑마다 호출하지 않도록 디바운스 (§10 할당량 주의)
  useEffect(() => {
    if (type !== 'praise' || !query.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      searchPraise(query)
        .then(setResults)
        .catch((e: unknown) => setError(e instanceof Error ? e.message : '검색에 실패했습니다.'))
        .finally(() => setSearching(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [query, type]);

  const onLookup = () => {
    const found = lookup(reference);
    if (!found) {
      setError(
        bibleDataSource() === 'sample'
          ? `본문을 찾지 못했습니다. 지금은 샘플 데이터로 동작 중이라 다음 범위만 조회됩니다 — ${availableSampleReferences().join(', ')}`
          : '본문을 찾지 못했습니다. "요한복음 3:16" 형식으로 입력해주세요.',
      );
      return;
    }
    setError(null);
    setWord(found);
  };

  const onPickImage = async () => {
    if (images.length >= MAX_IMAGES) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: MAX_IMAGES - images.length,
    });
    if (result.canceled) return;
    setImages((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, MAX_IMAGES));
  };

  const addTag = (raw: string) => {
    const tag = raw.trim().replace(/^#/, '');
    if (!tag || tags.includes(tag)) return;
    setTags((prev) => [...prev, tag]);
    setTagInput('');
  };

  const canSave = useMemo(() => {
    if (type === 'word') return Boolean(word);
    if (type === 'praise') return Boolean(praise);
    return content.trim().length > 0;
  }, [type, word, praise, content]);

  const onSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const record = await repo.createRecord({
        group_id: groupId,
        type,
        content: content.trim() || null,
        hashtags: tags,
        images,
        word: word ?? undefined,
        praise: praise ?? undefined,
      });
      // ⑧ 기도 제목 입력으로 이동 (건너뛸 수 있음)
      router.replace(`/g/${groupId}/pray?recordId=${record.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장에 실패했습니다.');
      setSaving(false);
    }
  };

  return (
    <Screen>
      {type === 'word' ? (
        <>
          <Field
            label="말씀 찾기"
            value={reference}
            onChangeText={setReference}
            placeholder="예: 요한복음 3:16 또는 시편 23:1-3"
            onSubmitEditing={onLookup}
            returnKeyType="search"
            hint={
              bibleDataSource() === 'sample'
                ? '지금은 대표 구절 샘플로 동작 중입니다 (전체 본문은 docs/bible-data.md 참고).'
                : '개역한글판 · 앱에 내장된 본문에서 찾습니다.'
            }
          />
          <Button label="본문 불러오기" onPress={onLookup} variant="secondary" />

          {word ? (
            <Card style={styles.quote}>
              <Text style={styles.quoteRef}>
                {word.book} {word.chapter}:{word.verse_start}
                {word.verse_end ? `-${word.verse_end}` : ''} · {word.bible_version}
              </Text>
              <Text style={styles.quoteText}>{word.verse_text}</Text>
            </Card>
          ) : null}

          <Field
            label="내 주석"
            value={content}
            onChangeText={setContent}
            placeholder="이 말씀에서 마음에 남은 것을 적어보세요"
            multiline
          />
        </>
      ) : null}

      {type === 'praise' ? (
        <>
          <Field
            label="찬양 검색"
            value={query}
            onChangeText={setQuery}
            placeholder="곡 제목이나 사역팀 이름"
            hint={
              isYoutubeConfigured()
                ? 'YouTube 에서 검색합니다.'
                : 'YouTube API 키가 없어 예시 목록으로 동작 중입니다.'
            }
          />

          {searching ? <Text style={styles.searching}>검색 중…</Text> : null}

          {results.map((r) => {
            const selected = praise?.youtube_video_id === r.youtube_video_id;
            return (
              <Card key={r.youtube_video_id} onPress={() => setPraise(r)} style={selected ? styles.selected : undefined}>
                <View style={styles.resultRow}>
                  {r.thumbnail_url ? (
                    <Image source={{ uri: r.thumbnail_url }} style={styles.thumb} />
                  ) : (
                    <View style={[styles.thumb, styles.thumbPlaceholder]}>
                      <Text style={styles.thumbIcon}>▶</Text>
                    </View>
                  )}
                  <View style={styles.resultText}>
                    <Text style={styles.resultTitle} numberOfLines={2}>
                      {r.title}
                    </Text>
                    {r.channel_title ? (
                      <Text style={styles.resultChannel}>{r.channel_title}</Text>
                    ) : null}
                  </View>
                  {selected ? <Text style={styles.check}>선택됨</Text> : null}
                </View>
              </Card>
            );
          })}

          <Field
            label="이 곡을 고른 이유"
            value={content}
            onChangeText={setContent}
            placeholder="짧은 단상을 남겨보세요"
            multiline
          />
        </>
      ) : null}

      {type === 'note' ? (
        <>
          <Field
            label="오늘의 묵상"
            value={content}
            onChangeText={setContent}
            placeholder="형식은 없어요. 떠오른 그대로 적어보세요."
            multiline
          />

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>사진 ({images.length}/{MAX_IMAGES})</Text>
            <View style={styles.imageRow}>
              {images.map((uri) => (
                <Pressable
                  key={uri}
                  onPress={() => setImages((prev) => prev.filter((i) => i !== uri))}
                  style={styles.imageWrapper}
                >
                  <Image source={{ uri }} style={styles.image} />
                  <View style={styles.removeBadge}>
                    <Text style={styles.removeText}>×</Text>
                  </View>
                </Pressable>
              ))}
              {images.length < MAX_IMAGES ? (
                <Pressable onPress={onPickImage} style={[styles.imageWrapper, styles.imageAdd]}>
                  <Text style={styles.imageAddText}>＋</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <Field
              label="해시태그"
              value={tagInput}
              onChangeText={setTagInput}
              placeholder="예: 감사"
              onSubmitEditing={() => addTag(tagInput)}
              returnKeyType="done"
            />
            {tags.length > 0 ? (
              <View style={styles.tagRow}>
                {tags.map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => setTags((prev) => prev.filter((x) => x !== t))}
                    style={[styles.chip, styles.chipActive]}
                  >
                    <Text style={styles.chipActiveText}>#{t} ×</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {suggestions.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionHint}>우리 그룹이 자주 쓰는 태그</Text>
                <View style={styles.tagRow}>
                  {suggestions.map((t) => (
                    <Pressable key={t} onPress={() => addTag(t)} style={styles.chip}>
                      <Text style={styles.chipText}>#{t}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </>
      ) : null}

      {error ? <ErrorNotice message={error} /> : null}

      <Button label="저장하고 계속" onPress={onSave} disabled={!canSave} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  quote: { borderLeftWidth: 2, borderLeftColor: colors.text },
  quoteRef: { ...typography.caption, color: colors.textMuted },
  quoteText: { ...typography.body, color: colors.text, lineHeight: 23 },

  searching: { ...typography.caption, color: colors.textFaint },
  selected: { borderColor: colors.text },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 88, height: 50, borderRadius: radius.sm, backgroundColor: colors.avatar },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  thumbIcon: { color: colors.text },
  resultText: { flex: 1, gap: 4 },
  resultTitle: { ...typography.label, color: colors.text },
  resultChannel: { ...typography.caption, color: colors.textFaint },
  check: { ...typography.caption, color: colors.text },

  section: { gap: spacing.sm },
  sectionLabel: { ...typography.label, color: colors.textMuted },
  sectionHint: { ...typography.caption, color: colors.textFaint },

  imageRow: { flexDirection: 'row', gap: spacing.sm },
  imageWrapper: { width: 88, height: 88, borderRadius: radius.sm, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  removeBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: colors.text, fontSize: 14, lineHeight: 16 },
  imageAdd: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageAddText: { color: colors.textMuted, fontSize: 22 },

  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: colors.text, borderColor: colors.text },
  chipText: { ...typography.caption, color: colors.textMuted },
  chipActiveText: { ...typography.caption, color: colors.textInverse },
});
