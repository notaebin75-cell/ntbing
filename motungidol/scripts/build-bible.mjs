#!/usr/bin/env node
/**
 * 개역한글 원본 텍스트를 앱 번들용 JSON 으로 변환한다.
 *
 *   npm run build:bible -- <입력파일>
 *
 * 입력 형식은 docs/bible-data.md 참고 (탭/파이프 구분 텍스트 또는 JSON 배열).
 * 결과: assets/bible/krv.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const outPath = path.join(root, 'assets', 'bible', 'krv.json');

// books.ts 는 TypeScript 라 여기서 직접 import 할 수 없어, 필요한 값만 정규식으로 뽑아 쓴다.
function loadBooks() {
  const source = fs.readFileSync(path.join(root, 'src', 'features', 'bible', 'books.ts'), 'utf8');
  const pattern = /\{\s*name:\s*'([^']+)',\s*abbr:\s*'([^']+)',\s*chapters:\s*(\d+)/g;
  const books = [];
  let m;
  while ((m = pattern.exec(source))) {
    books.push({ name: m[1], abbr: m[2], chapters: Number(m[3]) });
  }
  if (books.length !== 66) {
    throw new Error(`books.ts 에서 66권을 읽지 못했습니다 (읽은 수: ${books.length}).`);
  }
  return books;
}

function parseInput(raw) {
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    return JSON.parse(trimmed);
  }
  return trimmed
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
}

function main() {
  const input = process.argv[2];
  if (!input) {
    console.error('사용법: npm run build:bible -- <입력파일>');
    console.error('입력 형식은 docs/bible-data.md 를 참고하세요.');
    process.exit(1);
  }

  const books = loadBooks();
  const byName = new Map(books.map((b) => [b.name, b]));
  const byAbbr = new Map(books.map((b) => [b.abbr, b]));

  const rows = parseInput(fs.readFileSync(input, 'utf8'));
  const problems = [];
  const seen = new Set();
  const output = [];

  for (const row of rows) {
    const book = byName.get(row.book) ?? byAbbr.get(row.book);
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

    const key = `${book.name}|${row.chapter}|${row.verse}`;
    if (seen.has(key)) {
      problems.push(`중복: ${book.name} ${row.chapter}:${row.verse}`);
      continue;
    }
    seen.add(key);

    output.push({ book: book.name, chapter: row.chapter, verse: row.verse, text: row.text });
  }

  if (problems.length > 0) {
    console.error(`\n검사에서 ${problems.length}건의 문제를 발견했습니다:`);
    for (const p of problems.slice(0, 40)) console.error(`  - ${p}`);
    if (problems.length > 40) console.error(`  ... 외 ${problems.length - 40}건`);
    console.error('\n원본을 고친 뒤 다시 실행하세요. (문제 있는 줄은 결과에서 제외됩니다)\n');
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(output), 'utf8');

  const bookCount = new Set(output.map((r) => r.book)).size;
  const sizeMb = (fs.statSync(outPath).size / 1024 / 1024).toFixed(2);
  console.log(`\n완료: ${output.length}절 / ${bookCount}권 → assets/bible/krv.json (${sizeMb} MB)`);
  if (bookCount < 66) {
    console.log(`주의: 66권 중 ${bookCount}권만 들어 있습니다. 원본이 전권인지 확인하세요.`);
  }
}

main();
