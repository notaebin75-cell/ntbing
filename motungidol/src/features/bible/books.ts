/** 성경 66권 메타데이터 — 한글 book 이름, 약칭, 장 수. */

export interface BibleBook {
  /** DB/기록에 저장되는 정식 명칭 */
  name: string;
  /** 검색 입력 보조용 약칭 */
  abbr: string;
  chapters: number;
  testament: 'old' | 'new';
  /** 같은 책을 가리키는 다른 표기 (사용자 입력·외부 데이터 정규화용) */
  alt?: string[];
}

export const BIBLE_BOOKS: BibleBook[] = [
  { name: '창세기', abbr: '창', chapters: 50, testament: 'old' },
  { name: '출애굽기', abbr: '출', chapters: 40, testament: 'old' },
  { name: '레위기', abbr: '레', chapters: 27, testament: 'old' },
  { name: '민수기', abbr: '민', chapters: 36, testament: 'old' },
  { name: '신명기', abbr: '신', chapters: 34, testament: 'old' },
  { name: '여호수아', abbr: '수', chapters: 24, testament: 'old' },
  { name: '사사기', abbr: '삿', chapters: 21, testament: 'old' },
  { name: '룻기', abbr: '룻', chapters: 4, testament: 'old' },
  { name: '사무엘상', abbr: '삼상', chapters: 31, testament: 'old' },
  { name: '사무엘하', abbr: '삼하', chapters: 24, testament: 'old' },
  { name: '열왕기상', abbr: '왕상', chapters: 22, testament: 'old' },
  { name: '열왕기하', abbr: '왕하', chapters: 25, testament: 'old' },
  { name: '역대상', abbr: '대상', chapters: 29, testament: 'old' },
  { name: '역대하', abbr: '대하', chapters: 36, testament: 'old' },
  { name: '에스라', abbr: '스', chapters: 10, testament: 'old' },
  { name: '느헤미야', abbr: '느', chapters: 13, testament: 'old' },
  { name: '에스더', abbr: '에', chapters: 10, testament: 'old' },
  { name: '욥기', abbr: '욥', chapters: 42, testament: 'old' },
  { name: '시편', abbr: '시', chapters: 150, testament: 'old' },
  { name: '잠언', abbr: '잠', chapters: 31, testament: 'old' },
  { name: '전도서', abbr: '전', chapters: 12, testament: 'old' },
  { name: '아가', abbr: '아', chapters: 8, testament: 'old' },
  { name: '이사야', abbr: '사', chapters: 66, testament: 'old' },
  { name: '예레미야', abbr: '렘', chapters: 52, testament: 'old' },
  { name: '예레미야애가', abbr: '애', chapters: 5, testament: 'old' },
  { name: '에스겔', abbr: '겔', chapters: 48, testament: 'old' },
  { name: '다니엘', abbr: '단', chapters: 12, testament: 'old' },
  { name: '호세아', abbr: '호', chapters: 14, testament: 'old' },
  { name: '요엘', abbr: '욜', chapters: 3, testament: 'old' },
  { name: '아모스', abbr: '암', chapters: 9, testament: 'old' },
  { name: '오바댜', abbr: '옵', chapters: 1, testament: 'old' },
  { name: '요나', abbr: '욘', chapters: 4, testament: 'old' },
  { name: '미가', abbr: '미', chapters: 7, testament: 'old' },
  { name: '나훔', abbr: '나', chapters: 3, testament: 'old' },
  { name: '하박국', abbr: '합', chapters: 3, testament: 'old' },
  { name: '스바냐', abbr: '습', chapters: 3, testament: 'old' },
  { name: '학개', abbr: '학', chapters: 2, testament: 'old' },
  { name: '스가랴', abbr: '슥', chapters: 14, testament: 'old' },
  { name: '말라기', abbr: '말', chapters: 4, testament: 'old' },
  { name: '마태복음', abbr: '마', chapters: 28, testament: 'new' },
  { name: '마가복음', abbr: '막', chapters: 16, testament: 'new' },
  { name: '누가복음', abbr: '눅', chapters: 24, testament: 'new' },
  { name: '요한복음', abbr: '요', chapters: 21, testament: 'new' },
  { name: '사도행전', abbr: '행', chapters: 28, testament: 'new' },
  { name: '로마서', abbr: '롬', chapters: 16, testament: 'new' },
  { name: '고린도전서', abbr: '고전', chapters: 16, testament: 'new' },
  { name: '고린도후서', abbr: '고후', chapters: 13, testament: 'new' },
  { name: '갈라디아서', abbr: '갈', chapters: 6, testament: 'new' },
  { name: '에베소서', abbr: '엡', chapters: 6, testament: 'new' },
  { name: '빌립보서', abbr: '빌', chapters: 4, testament: 'new' },
  { name: '골로새서', abbr: '골', chapters: 4, testament: 'new' },
  { name: '데살로니가전서', abbr: '살전', chapters: 5, testament: 'new' },
  { name: '데살로니가후서', abbr: '살후', chapters: 3, testament: 'new' },
  { name: '디모데전서', abbr: '딤전', chapters: 6, testament: 'new' },
  { name: '디모데후서', abbr: '딤후', chapters: 4, testament: 'new' },
  { name: '디도서', abbr: '딛', chapters: 3, testament: 'new' },
  { name: '빌레몬서', abbr: '몬', chapters: 1, testament: 'new' },
  { name: '히브리서', abbr: '히', chapters: 13, testament: 'new' },
  { name: '야고보서', abbr: '약', chapters: 5, testament: 'new' },
  { name: '베드로전서', abbr: '벧전', chapters: 5, testament: 'new' },
  { name: '베드로후서', abbr: '벧후', chapters: 3, testament: 'new' },
  { name: '요한일서', abbr: '요일', chapters: 5, testament: 'new', alt: ['요한1서'] },
  { name: '요한이서', abbr: '요이', chapters: 1, testament: 'new', alt: ['요한2서'] },
  { name: '요한삼서', abbr: '요삼', chapters: 1, testament: 'new', alt: ['요한3서'] },
  { name: '유다서', abbr: '유', chapters: 1, testament: 'new' },
  { name: '요한계시록', abbr: '계', chapters: 22, testament: 'new' },
];

const lookupTable = new Map<string, BibleBook>();
for (const book of BIBLE_BOOKS) {
  lookupTable.set(book.name, book);
  lookupTable.set(book.abbr, book);
  for (const alt of book.alt ?? []) lookupTable.set(alt, book);
}

/**
 * 접두사 매칭용 — 긴 이름을 먼저 시도해야 "요한복음"이 "요"로, "고린도전서"가 "고전"으로
 * 잘못 끊기지 않는다.
 */
const bookNamesLongestFirst = [...lookupTable.keys()].sort((a, b) => b.length - a.length);

/** 정식 명칭·약칭·다른 표기 중 무엇으로 찾아도 같은 책을 돌려준다. */
export const findBook = (nameOrAbbr: string): BibleBook | undefined =>
  lookupTable.get(nameOrAbbr.trim());

/**
 * "요한복음 3:16" / "요 3:16-18" / "시편 23" 형태의 자유 입력을 파싱한다.
 * 장만 있고 절이 없으면 verse 는 null.
 */
export function parseReference(input: string): {
  book: BibleBook;
  chapter: number;
  verseStart: number | null;
  verseEnd: number | null;
} | null {
  const text = input.trim().replace(/\s+/g, ' ');

  // 책 이름부터 확정한다. "요한2서" 처럼 이름 안에 숫자가 들어가는 표기가 있어서
  // 정규식으로 한글만 떼어내면 "요한" + 2장 으로 잘못 갈라진다.
  // 가장 긴 이름부터 접두사로 맞춰본다.
  let book: BibleBook | undefined;
  let rest = '';
  for (const candidate of bookNamesLongestFirst) {
    if (text.startsWith(candidate)) {
      book = lookupTable.get(candidate);
      rest = text.slice(candidate.length);
      break;
    }
  }
  if (!book) return null;

  const match = rest.match(/^\s*(\d+)(?:\s*[:장]\s*(\d+)(?:\s*[-~]\s*(\d+))?)?/);
  if (!match) return null;

  const chapter = Number(match[1]);
  if (chapter < 1 || chapter > book.chapters) return null;

  const verseStart = match[2] ? Number(match[2]) : null;
  const verseEnd = match[3] ? Number(match[3]) : null;
  if (verseEnd !== null && verseStart !== null && verseEnd < verseStart) return null;

  return { book, chapter, verseStart, verseEnd };
}
