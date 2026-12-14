import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { isReviewRound } from "./test";
import type { TestKind } from "./weekly";

// 시험 타이머: 시험(한 회차) 전체 제한 시간. 강사가 세트를 올릴 때 초로 정한다(get_test_timer).
// 시간을 정하지 않은 예전 세트는 제한이 없다.
export interface TestTimer {
  seconds: number;
  // 기기 시각(ms)으로 바꾼 종료 시각.
  deadline: number;
}

interface TimerRow {
  // null이면 제한 시간이 없는 세트.
  seconds: number | null;
  elapsed_seconds: number;
}

// 이 세트·회차의 타이머. 불러오는 중이면 undefined, 제한 시간이 없으면(복습 회차·예전 세트) null.
// 읽지 못하면 2초마다 다시 읽는다.
export function useTestTimer(
  kind: TestKind,
  setId: string | undefined,
  roundNo: number | undefined,
): TestTimer | null | undefined {
  const [state, setState] = useState<{ key: string; timer: TestTimer | null } | null>(null);
  const key =
    setId && roundNo !== undefined && !isReviewRound(roundNo) ? `${kind}:${setId}:${roundNo}` : null;

  useEffect(() => {
    if (!key || !setId || roundNo === undefined) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    const load = async () => {
      const { data, error } = await supabase.rpc("get_test_timer", {
        p_kind: kind,
        p_set_id: setId,
        p_round: roundNo,
      });
      if (cancelled) return;
      const row = data as TimerRow | null;
      if (error || !row) {
        retry = setTimeout(load, 2000);
        return;
      }
      const { seconds, elapsed_seconds } = row;
      setState({
        key,
        timer:
          seconds === null
            ? null
            : { seconds, deadline: Date.now() + (seconds - elapsed_seconds) * 1000 },
      });
    };
    load();
    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
    };
  }, [key, kind, setId, roundNo]);

  // 다른 세트·회차의 값이 잠깐 남아 보이지 않게 한다.
  if (roundNo !== undefined && isReviewRound(roundNo)) return null;
  return state && state.key === key ? state.timer : undefined;
}
