import { supabase } from "./supabase";
import type { TestKind } from "./weekly";

// 오답노트에서 단어 외 테스트별로 보여 주는 "틀린 문제". 1차·2차 시험에서 틀린 문제만 서버가 모아 준다
// (list_wrong_answers). 같은 문제를 두 번 틀렸으면 가장 최근 기록 하나만 온다.

// 주차가 지정되지 않은 테스트의 오답을 모아 보는 값(주차 칩 "주차 미지정").
export const NO_WEEK = 0;

export type WrongAnswerKind = Exclude<TestKind, "vocab">;

interface WrongBase {
  attempt_id: string;
  question_id: string;
  order_no: number;
  set_id: string;
  set_title: string;
  week: number | null;
  round_no: number;
  answered_at: string;
}

export interface WrongOrder extends WrongBase {
  intro: string;
  parts: { label: string; text: string }[];
  options: string[];
  // -1은 시간 초과.
  selected_index: number | null;
  correct_index: number | null;
}

export interface WrongSentence extends WrongBase {
  intro: string;
  sentences: { label: string; text: string; correct_no: number | null }[];
  // 고른 순서대로 적은 화면 자리 번호(1부터). 시간 초과면 빈 배열.
  selected_order: number[] | null;
  correct_order: string[] | null;
}

export interface WrongGrammar extends WrongBase {
  before: string;
  after: string;
  options: string[];
  selected_index: number | null;
  correct_index: number | null;
  answer: string | null;
  explanation: string | null;
  timed_out: boolean;
}

export interface WrongWriting extends WrongBase {
  korean: string;
  english: string;
  chunks: string[];
  // 내가 만든 배열. 시간 초과면 빈 배열.
  submitted_chunks: string[];
}

export interface WrongAnswerMap {
  order: WrongOrder;
  sentence: WrongSentence;
  grammar: WrongGrammar;
  writing: WrongWriting;
}

export async function listWrongAnswers<K extends WrongAnswerKind>(
  kind: K,
): Promise<WrongAnswerMap[K][]> {
  const { data, error } = await supabase.rpc("list_wrong_answers", { p_kind: kind });
  if (error) throw new Error(error.message);
  return (data ?? []) as WrongAnswerMap[K][];
}
