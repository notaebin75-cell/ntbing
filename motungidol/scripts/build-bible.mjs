#!/usr/bin/env node
/**
 * 개역한글 원본 텍스트를 앱 번들용 JSON 으로 변환한다.
 *
 *   npm run build:bible -- <입력파일>
 *
 * 받는 입력 형식 (자동 판별):
 *   1) 중첩 JSON — { info, book: { "1": { info:{name}, chapter:{ "1": { verse:{ "1": {text} } } } } } }
 *      (laisiangtho/bible 의 json/88.json 형식)
 *   2) 평면 JSON 배열 — [{ book, chapter, verse, text }, ...]
 *   3) 탭/파이프 구분 텍스트 — 창세기<TAB>1<TAB>1<TAB>태초에 ...
 *
 * 출력: assets/bible/krv.json
 *   { "version": "개역한글", "books": { "창세기": { "1": { "1": "태초에 ..." } } } }
 *   평면 배열보다 40% 가량 작아서 번들 용량에 유리하다.
 *
 * 자세한 내용은 docs/bible-data.md 참고.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const outPath = path.join(root, 'assets', 'bible', 'krv.json');

/**
 * books.ts 는 TypeScript 라 여기서 직접 import 할 수 없어, 필요한 값만 정규식으로 뽑아 쓴다.
 * (책 목록의 단일 출처를 books.ts 로 유지하기 위한 선택 — 목록을 두 군데 두지 않는다.)
 */
function loadBooks() {
  const source = fs.readFileSync(path.join(root, 'src', 'features', 'bible', 'books.ts'), 'utf8');
  const pattern =
    /\{\s*name:\s*'([^']+)',\s*abbr:\s*'([^']+)',\s*chapters:\s*(\d+),\s*testament:\s*'[^']+'(?:,\s*alt:\s*\[([^\]]*)\])?\s*\}/g;
  const books = [];
  let m;
  while ((m = pattern.exec(source))) {
    const alt = m[4] ? [...m[4].matchAll(/'([^']+)'/g)].map((a) => a[1]) : [];
    books.push({ name: m[1], abbr: m[2], chapters: Number(m[3]), alt });
  }
  if (books.length !== 66) {
    throw new Error(`books.ts 에서 66권을 읽지 못했습니다 (읽은 수: ${books.length}).`);
  }
  return books;
}

function parseInput(raw) {
  const trimmed = raw.trim();

  if (trimmed.startsWith('{')) {
    const doc = JSON.parse(trimmed);
    if (!doc.book) {
      throw new Error('중첩 JSON 인 줄 알았는데 최상위에 "book" 키가 없습니다.');
    }
    const rows = [];
    for (const bookEntry of Object.values(doc.book)) {
      const bookName = bookEntry?.info?.name;
      if (!bookName) continue;
      for (const [chapter, chapterEntry] of Object.entries(bookEntry.chapter ?? {})) {
        for (const [verse, verseEntry] of Object.entries(chapterEntry.verse ?? {})) {
          rows.push({
            book: bookName,
            chapter: Number(chapter),
            verse: Number(verse),
            text: (verseEntry?.text ?? '').trim(),
          });
        }
      }
    }
    return { rows, sourceInfo: doc.info ?? null };
  }

  if (trimmed.startsWith('[')) {
    return { rows: JSON.parse(trimmed), sourceInfo: null };
  }

  const rows = trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) => {
      const parts = line.split(/\t|\s*\|\s*/);
      if (parts.length < 4) {
        throw new Error(`${i + 1}번째 줄을 해석할 수 없습니다: ${line.slice(0, 60)}`);
      }
      const [book, chapter, verse, ...rest] = parts;
      return {
        book: book.trim(),
        chapter: Number(chapter),
        verse: Number(verse),
        text: rest.join(' ').trim(),
      };
    });
  return { rows, sourceInfo: null };
}

function main() {
  const input = process.argv[2];
  if (!input) {
    console.error('사용법: npm run build:bible -- <입력파일>');
    console.error('입력 형식은 docs/bible-data.md 를 참고하세요.');
    process.exit(1);
  }

  const books = loadBooks();
  const resolve = new Map();
  for (const b of books) {
    resolve.set(b.name, b);
    resolve.set(b.abbr, b);
    for (const a of b.alt) resolve.set(a, b);
  }

  const { rows, sourceInfo } = parseInput(fs.readFileSync(input, 'utf8'));

  if (sourceInfo) {
    console.log(
      `원본: ${sourceInfo.name ?? '(이름 없음)'} (${sourceInfo.shortname ?? '-'}, ${sourceInfo.year ?? '-'})`,
    );
    if (sourceInfo.name && !String(sourceInfo.name).includes('개역한글')) {
      console.log(
        `주의: 원본 이름이 "개역한글" 이 아닙니다. 저작권이 있는 역본(개역개정 등)이 아닌지 확인하세요.`,
      );
    }
  }

  const problems = [];
  const out = {};
  let count = 0;

  for (const row of rows) {
    const book = resolve.get(String(row.book).trim());
    if (!book) {
      problems.push(`알 수 없는 책 이름: "${row.book}"`);
      continue;
    }
    if (!Number.isInteger(row.chapter) || row.chapter < 1 || row.chapter > book.chapters) {
      problems.push(`${book.name} ${row.chapter}장 — 이 책은 ${book.chapters}장까지입니다`);
      continue;
    }
    if (!Number.isInteger(row.verse) || row.verse < 1) {
      problems.push(`${book.name} ${row.chapter}:${row.verse} — 절 번호가 잘못됐습니다`);
      continue;
    }
    if (!row.text) {
      problems.push(`${book.name} ${row.chapter}:${row.verse} — 본문이 비어 있습니다`);
      continue;
    }

    const chapters = (out[book.name] ??= {});
    const verses = (chapters[row.chapter] ??= {});
    if (verses[row.verse]) {
      problems.push(`중복: ${book.name} ${row.chapter}:${row.verse}`);
      continue;
    }
    verses[row.verse] = row.text;
    count++;
  }

  // 각 책의 장이 빠짐없이 들어왔는지 확인 (원본이 일부만 담긴 경우를 잡는다)
  for (const book of books) {
    const chapters = out[book.name];
    if (!chapters) {
      problems.push(`빠진 책: ${book.name}`);
      continue;
    }
    const missing = [];
    for (let c = 1; c <= book.chapters; c++) {
      if (!chapters[c]) missing.push(c);
    }
    if (missing.length > 0) {
      problems.push(
        `${book.name} — 빠진 장 ${missing.length}개 (${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ' …' : ''})`,
      );
    }
  }

  if (problems.length > 0) {
    console.error(`\n검사에서 ${problems.length}건의 문제를 발견했습니다:`);
    for (const p of problems.slice(0, 40)) console.error(`  - ${p}`);
    if (problems.length > 40) console.error(`  ... 외 ${problems.length - 40}건`);
    console.error('');
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify({ version: '개역한글', books: out }), 'utf8');

  const bookCount = Object.keys(out).length;
  const sizeMb = (fs.statSync(outPath).size / 1024 / 1024).toFixed(2);
  console.log(`\n완료: ${count}절 / ${bookCount}권 → assets/bible/krv.json (${sizeMb} MB)`);
  if (bookCount < 66) {
    console.log(`주의: 66권 중 ${bookCount}권만 들어 있습니다. 원본이 전권인지 확인하세요.`);
  }
}

main();
