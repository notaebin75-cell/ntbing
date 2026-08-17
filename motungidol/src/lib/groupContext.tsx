import { createContext, useContext, type ReactNode } from 'react';

/**
 * 그룹 ID 전달용 컨텍스트.
 *
 * expo-router 의 `useLocalSearchParams` 는 "현재 라우트 세그먼트"의 파라미터만 돌려준다.
 * 그래서 `app/g/[groupId]/(tabs)/prayers.tsx` 처럼 탭 네비게이터 안에 있는 화면에서 직접
 * 호출하면, 탭을 눌러 이동했을 때 상위 `[groupId]` 세그먼트의 값이 내려오지 않아 빈 값이 된다
 * (조회가 조용히 0건을 돌려주는 형태로 나타나서 눈치채기 어렵다).
 *
 * `[groupId]` 세그먼트 자체인 레이아웃에서 한 번만 읽어 컨텍스트로 내려주면
 * 하위 화면 어디서든 안전하게 같은 값을 쓸 수 있다.
 */
const GroupIdContext = createContext<string | null>(null);

export function GroupIdProvider({ value, children }: { value: string; children: ReactNode }) {
  return <GroupIdContext.Provider value={value}>{children}</GroupIdContext.Provider>;
}

export function useGroupId(): string {
  const groupId = useContext(GroupIdContext);
  if (!groupId) {
    throw new Error('useGroupId 는 app/g/[groupId] 레이아웃 하위에서만 쓸 수 있습니다.');
  }
  return groupId;
}
