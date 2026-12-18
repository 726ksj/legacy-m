import { supabase } from "./supabase";
import type { TestKind } from "./weekly";

// 시험을 푸는 동안에는 답만 저장한다(save_test_answer). 채점은 제출할 때 서버가 한꺼번에 한다.
// 단어는 문제 번호 하나, 배열 문제는 고른 번호들.
export type SavedValue = number | number[];

export const answerKey = (attemptId: string, position = 0) => `${attemptId}:${position}`;

interface Pending {
  kind: TestKind;
  attemptId: string;
  position: number;
  // null이면 저장해 둔 답을 지운다.
  answer: SavedValue | null;
}

// 아직 서버에 못 보낸 답(문제마다 가장 최근 값). 순서가 뒤바뀌지 않게 하나씩 보낸다.
const pending = new Map<string, Pending>();
let queue: Promise<void> = Promise.resolve();

async function send() {
  for (const [key, item] of Array.from(pending)) {
    const { error } = await supabase.rpc("save_test_answer", {
      p_kind: item.kind,
      p_attempt_id: item.attemptId,
      p_position: item.position,
      p_answer: item.answer,
    });
    // 이미 채점된 문제이거나 제한 시간이 지났으면(서버가 거절) 더 보낼 것이 없다.
    // 시간 초과 뒤에는 시간 안에 저장한 답까지만 제출 때 채점된다.
    const closed = error?.message.includes("attempt closed") || error?.message.includes("time over");
    if (error && !closed) throw new Error(error.message);
    if (pending.get(key) === item) pending.delete(key);
  }
}

// 지금까지 고른 답을 모두 서버에 보낸다. 실패하면 던지고, 남은 답은 다음에 다시 보낸다.
export function flushAnswers(): Promise<void> {
  const run = queue.then(send);
  queue = run.catch(() => {});
  return run;
}

export function saveAnswer(
  kind: TestKind,
  attemptId: string,
  answer: SavedValue | null,
  position = 0,
): Promise<void> {
  pending.set(answerKey(attemptId, position), { kind, attemptId, position, answer });
  return flushAnswers();
}

// 저장해 둔 답(answerKey → 값). 이어서 풀 때 쓴다.
export async function fetchSavedAnswers(
  kind: TestKind,
  attemptIds: string[],
): Promise<Map<string, SavedValue>> {
  const saved = new Map<string, SavedValue>();
  if (attemptIds.length === 0) return saved;
  await flushAnswers();
  const { data, error } = await supabase.rpc("get_saved_answers", {
    p_kind: kind,
    p_attempt_ids: attemptIds,
  });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as { attempt_id: string; position: number; answer: SavedValue }[];
  for (const row of rows) saved.set(answerKey(row.attempt_id, row.position), row.answer);
  return saved;
}
