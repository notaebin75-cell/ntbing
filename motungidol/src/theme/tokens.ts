/**
 * 디자인 토큰 — Nocturne 프로토타입(prototype/모퉁이돌_프로토타입.dc.html) 최신본 기준.
 *
 * 기획안 §8은 초기 와이어프레임을 "라이트 테마 확정"으로 기록하고 있으나, 그 이후
 * §12 마지막 동기화 로그("Nocturne 프로토타입 UI 톤/여백 조정")에서 사용자가
 * "검은색으로 통일" 을 요청해 프로토타입 원본이 흑백 단색조로 전면 교체되었다.
 * 최신 결정을 따라 여기서도 흑백 단색조를 기본값으로 둔다.
 *
 * 색을 되돌리거나 브랜드 컬러를 입힐 때는 이 파일만 수정하면 된다 —
 * 화면 코드는 전부 이 토큰을 통해서만 색을 참조한다.
 */

export const colors = {
  /** 최외곽 배경 (기기 프레임 바깥) */
  canvas: '#000000',
  /** 앱 화면 배경 */
  background: '#0a0a0a',
  /** 카드 표면 */
  surface: '#141414',
  /** 카드 위에 한 겹 더 올라가는 요소 (입력창, 인용구 박스 등) */
  surfaceSunken: '#0d0d0d',
  /** 모달/시트 배경 */
  overlay: '#1a1a1a',
  /** 테두리 */
  border: '#242424',
  /** 아바타 플레이스홀더 */
  avatar: '#3a3a3a',

  /** 주요 텍스트 · 강조색 */
  text: '#e9e9ed',
  /** 보조 텍스트 */
  textMuted: 'rgba(233, 233, 237, 0.62)',
  /** 더 흐린 텍스트 (타임스탬프 등) */
  textFaint: 'rgba(233, 233, 237, 0.38)',
  /** 어두운 바탕 위 대비용 (강조 버튼의 글자색) */
  textInverse: '#0a0a0a',
} as const;

/**
 * 기록 유형별 강조 (§3.2 말씀/찬양/묵상).
 * 색상 통일 결정에 따라 색조 대신 "밝기 대비"로 유형을 구분한다.
 */
export const recordTypeStyle = {
  word: { label: '말씀', tint: 'rgba(233, 233, 237, 0.92)' },
  praise: { label: '찬양', tint: 'rgba(233, 233, 237, 0.66)' },
  note: { label: '묵상', tint: 'rgba(233, 233, 237, 0.44)' },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  /** 프로토타입 조정 후 기본 카드 패딩 */
  lg: 16,
  xl: 20,
  xxl: 26,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  title: { fontSize: 22, fontWeight: '700' as const },
  heading: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  label: { fontSize: 13, fontWeight: '500' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
} as const;
