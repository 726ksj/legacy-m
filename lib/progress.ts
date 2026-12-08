import { supabase } from "./supabase";
import { getTestStatus } from "./test";

export type SetStatus = "not_started" | "in_progress" | "completed";

// 단어장별 응시 상태: 시험을 끝냈으면 완료(학습 목록에서는 빠지고 학습 결과로 넘어간다),
// 시험을 시작만 했으면 진행 중. 1차 시험을 모두 맞혔거나 2차 시험을 마치면 끝이다.
// (본인 응시 기록만 RLS로 조회된다)
export async function fetchVocabStatuses(): Promise<Map<string, SetStatus>> {
  const { data } = await supabase
    .from("vocab_test_attempts")
    .select("vocab_set_id, round_no, status, correct_count, total_count");

  const statuses = new Map<string, SetStatus>();
  const examDone: string[] = [];
  for (const row of data ?? []) {
    if (!statuses.has(row.vocab_set_id)) {
      statuses.set(row.vocab_set_id, "in_progress");
    }
    const perfectFirst =
      row.round_no === 1 && row.status === "completed" && row.correct_count === row.total_count;
    if ((row.round_no === 3 && row.status === "completed") || perfectFirst) {
      examDone.push(row.vocab_set_id);
    }
  }

  // 끝났는지는 서버가 최종 판단한다. 끝났을 수 있는 세트만 물어본다.
  await Promise.all(
    [...new Set(examDone)].map(async (setId) => {
      try {
        const status = await getTestStatus(setId);
        const finished =
          status.next_round === null &&
          !status.rounds.some((round) => round.status === "in_progress");
        if (finished) statuses.set(setId, "completed");
      } catch {
        // 확인하지 못하면 진행 중으로 두어 목록에 계속 보이게 한다.
      }
    }),
  );
  return statuses;
}
