import type { PraiseDetails } from '@/data/types';

/**
 * 찬양 검색 (§3.2) — YouTube Data API v3.
 *
 * EXPO_PUBLIC_YOUTUBE_API_KEY 가 설정돼 있으면 실제 search.list 를 호출하고,
 * 없으면 목 결과를 돌려준다(키 없이도 에디터 플로우를 확인할 수 있게).
 *
 * 할당량 주의(§10): 무료 할당량은 하루 10,000 유닛이고 search.list 는 호출당 100 유닛이라
 * 하루 약 100회 검색이면 소진된다. 실제 운영에서는 최소한 다음 두 가지가 필요하다.
 *   - 같은 검색어 결과 캐싱 (아래 cache 는 세션 한정 메모리 캐시)
 *   - 타이핑마다 호출하지 않도록 디바운스 (에디터 화면에서 처리)
 */

const API_KEY = process.env.EXPO_PUBLIC_YOUTUBE_API_KEY;
const ENDPOINT = 'https://www.googleapis.com/youtube/v3/search';

export interface PraiseSearchResult extends PraiseDetails {}

const cache = new Map<string, PraiseSearchResult[]>();

export const isYoutubeConfigured = () => Boolean(API_KEY);

const MOCK_RESULTS: PraiseSearchResult[] = [
  {
    youtube_video_id: 'mock-1',
    title: '주 은혜임을',
    channel_title: '마커스워십',
    thumbnail_url: null,
  },
  {
    youtube_video_id: 'mock-2',
    title: '나의 반석이신 하나님',
    channel_title: '어노인팅',
    thumbnail_url: null,
  },
  {
    youtube_video_id: 'mock-3',
    title: '주님의 시간에',
    channel_title: '제이어스 J-US',
    thumbnail_url: null,
  },
  {
    youtube_video_id: 'mock-4',
    title: '은혜 아니면',
    channel_title: '위러브 WELOVE',
    thumbnail_url: null,
  },
];

export async function searchPraise(query: string): Promise<PraiseSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const cached = cache.get(q);
  if (cached) return cached;

  if (!API_KEY) {
    // 키가 없을 때는 검색어를 포함하는 목 결과를 돌려준다.
    const filtered = MOCK_RESULTS.filter(
      (r) => r.title.includes(q) || (r.channel_title ?? '').includes(q),
    );
    return filtered.length > 0 ? filtered : MOCK_RESULTS;
  }

  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '10',
    // 찬양은 음악 카테고리에서 찾는 편이 결과가 정확하다
    videoCategoryId: '10',
    q,
    key: API_KEY,
  });

  const res = await fetch(`${ENDPOINT}?${params.toString()}`);
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`유튜브 검색에 실패했습니다 (${res.status}). ${detail.slice(0, 120)}`);
  }

  const json = (await res.json()) as {
    items?: {
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
      };
    }[];
  };

  const results: PraiseSearchResult[] = (json.items ?? [])
    .filter((i) => i.id?.videoId)
    .map((i) => ({
      youtube_video_id: i.id!.videoId!,
      title: i.snippet?.title ?? '(제목 없음)',
      channel_title: i.snippet?.channelTitle ?? null,
      thumbnail_url: i.snippet?.thumbnails?.medium?.url ?? i.snippet?.thumbnails?.default?.url ?? null,
    }));

  cache.set(q, results);
  return results;
}

export const watchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;
