import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 비동기 로딩 상태를 다루는 최소 훅.
 * 화면 수가 적고 요구가 단순해서 react-query 같은 의존성 없이 이걸로 충분하다.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fn();
      if (mounted.current) setData(result);
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : '문제가 생겼습니다.');
    } finally {
      if (mounted.current) setLoading(false);
    }
    // fn 은 매 렌더마다 새로 만들어지므로 의존성에서 제외하고 호출부의 deps 를 신뢰한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { data, error, loading, reload: run, setData } as const;
}
