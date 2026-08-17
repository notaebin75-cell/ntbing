import type { BibleVersion, WordDetails } from '@/data/types';

import { BIBLE_BOOKS, findBook, parseReference } from './books';
import { SAMPLE_VERSES } from './sampleVerses';

/**
 * 성경 본문 조회 (§3.2 / §7 확정).
 *
 * 확정 사항: 외부 API 를 쓰지 않고 개역한글판(저작권 만료) 전문을 앱에 내장한다 —
 * 무료이고 오프라인에서도 동작하기 때문. 정식 출시 시 개역개정판 라이선스 계약 후 전환(§4.2).
 *
 * 전문(66권 31,103절)은 assets/bible/krv.json 에 들어 있다. 출처와 재생성 방법은
 * docs/bible-data.md 참고. 어떤 이유로 그 파일이 없으면 SAMPLE_VERSES(대표 구절 모음)로
 * 폴백해서 앱이 죽지 않고 계속 동작한다.
 */

export type VerseRow = { book: string; chapter: number; verse: number; text: string };

/** assets/bible/krv.json 의 구조 — 평면 배열보다 작아서 번들 용량에 유리하다. */
type BibleBundle = {
  version: string;
  books: Record<string, Record<string, Record<string, string>>>;
};

type VerseIndex = Map<string, string>;

const key = (book: string, chapter: number, verse: number) => `${book}|${chapter}|${verse}`;

let index: VerseIndex | null = null;
let loadedSource: 'full' | 'sample' = 'sample';

function buildIndex(rows: VerseRow[]): VerseIndex {
  const map: VerseIndex = new Map();
  for (const r of rows) map.set(key(r.book, r.chapter, r.verse), r.text);
  return map;
}

function ensureLoaded(): VerseIndex {
  if (index) return index;

  // 전체 본문이 번들에 있으면 그것을 쓰고, 없으면 샘플로 폴백한다.
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const bundle = require('../../../assets/bible/krv.json') as BibleBundle;
    if (bundle?.books) {
      const map: VerseIndex = new Map();
      for (const [book, chapters] of Object.entries(bundle.books)) {
        for (const [chapter, verses] of Object.entries(chapters)) {
          for (const [verse, text] of Object.entries(verses)) {
            map.set(`${book}|${chapter}|${verse}`, text);
          }
        }
      }
      if (map.size > 0) {
        index = map;
        loadedSource = 'full';
        return index;
      }
    }
  } catch {
    // 번들에 파일이 없다 — 샘플로 진행한다.
  }

  index = buildIndex(SAMPLE_VERSES);
  loadedSource = 'sample';
  return index;
}

/** 현재 어떤 데이터로 동작 중인지 — 에디터에 안내 문구를 띄우는 용도 */
export function bibleDataSource(): 'full' | 'sample' {
  ensureLoaded();
  return loadedSource;
}

export const DEFAULT_VERSION: BibleVersion = '개역한글';

/**
 * "요한복음 3:16" 같은 참조 문자열로 본문을 조회한다.
 * 절 범위를 주면 해당 절들을 공백으로 이어붙인 하나의 스냅샷 텍스트를 만든다.
 */
export function lookup(reference: string): WordDetails | null {
  const parsed = parseReference(reference);
  if (!parsed) return null;

  const verses = ensureLoaded();
  const { book, chapter } = parsed;
  const start = parsed.verseStart ?? 1;
  const end = parsed.verseEnd ?? parsed.verseStart ?? start;

  const parts: string[] = [];
  for (let v = start; v <= end; v++) {
    const text = verses.get(key(book.name, chapter, v));
    if (text) parts.push(text);
  }

  if (parts.length === 0) return null;

  return {
    bible_version: DEFAULT_VERSION,
    book: book.name,
    chapter,
    verse_start: start,
    verse_end: end === start ? null : end,
    verse_text: parts.join(' '),
  };
}

/** 검색창 자동완성 — 책 이름 접두사 매칭 */
export function suggestBooks(prefix: string): string[] {
  const q = prefix.trim();
  if (!q) return [];
  return BIBLE_BOOKS.filter((b) => b.name.startsWith(q) || b.abbr.startsWith(q))
    .slice(0, 6)
    .map((b) => b.name);
}

/** 샘플 데이터로 동작 중일 때 "이런 구절은 찾을 수 있다"고 알려주기 위한 목록 */
export function availableSampleReferences(): string[] {
  const seen = new Set<string>();
  for (const v of SAMPLE_VERSES) {
    seen.add(`${v.book} ${v.chapter}`);
  }
  return [...seen];
}

export { BIBLE_BOOKS, findBook, parseReference };
