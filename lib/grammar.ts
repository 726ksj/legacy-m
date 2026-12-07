import { supabase } from "./supabase";

// 어법 선택: 문장의 빈칸에 들어갈 표현을 보기 2개 중에서 고르는 문제(한 문제 10초).
// 보기 좌우 위치와 문제 순서는 서버가 섞고, 채점도 서버가 한다.

export interface GrammarQuestionProgress {
  question_id: string;
  order_no: number;
  attempt_id: string | null;
  answered: boolean;
  is_correct: boolean | null;
}

export interface GrammarProgress {
  title: string;
  week: number | null;
  // 이 진행 상황이 가리키는 회차(1~5, 6 이상은 복습).
  round_no: number;
  // 서버가 이 학생·회차용으로 섞은 순서.
  questions: GrammarQuestionProgress[];
  total: number;
  answered: number;
  correct: number;
  completed: boolean;
  score: number | null;
  is_late: boolean;
  is_overdue: boolean;
}

export interface GrammarAttempt {
  attempt_id: string;
  question_id: string;
  order_no: number;
  round_no: number;
  // 빈칸 앞뒤 문장.
  before: string;
  after: string;
  options: string[];
  started_at: string;
  // 문제를 연 뒤 서버 기준으로 지난 시간(초). 이어서 열면 남은 시간 계산에 쓴다.
  elapsed_seconds: number;
  time_limit_seconds: number;
  answered: boolean;
  selected_index: number | null;
  is_correct: boolean | null;
  timed_out: boolean;
  // 아래는 답한 문제에만 내려온다(서버가 미리 알려주지 않는다).
  correct_index: number | null;
  answer: string | null;
  explanation: string | null;
}

export interface GrammarAnswerResult extends GrammarAttempt {
  correct_option: string;
  round_completed: boolean;
  set_completed: boolean;
}

// 내가 볼 수 있는 모든 어법 선택 세트와 결과(학습 결과·홈 요약용).
export interface GrammarOverviewRow {
  id: string;
  title: string;
  week: number | null;
  course_id: string;
  total: number;
  answered: number;
  completed: boolean;
  score: number | null;
  correct: number | null;
  first_score: number | null;
  final_score: number | null;
  completed_at: string | null;
  is_late: boolean;
  is_overdue: boolean;
}

export async function fetchGrammarOverview(): Promise<GrammarOverviewRow[]> {
  const { data, error } = await supabase.rpc("get_grammar_overview");
  if (error) throw new Error(error.message);
  return (data ?? []) as GrammarOverviewRow[];
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

// round를 생략하면 지금 풀 회차(풀던 회차 또는 다음 회차)의 진행 상황.
export const getGrammarProgress = (setId: string, round?: number) =>
  rpc<GrammarProgress>("get_grammar_set_progress", {
    p_set_id: setId,
    p_round: round ?? null,
  });

export const startGrammarAttempt = (questionId: string, round: number) =>
  rpc<GrammarAttempt>("start_grammar_attempt", {
    p_question_id: questionId,
    p_round: round,
  });

// selectedIndex가 null이면 시간 초과로 제출한다(오답).
export const answerGrammarQuestion = (attemptId: string, selectedIndex: number | null) =>
  rpc<GrammarAnswerResult>("answer_grammar_question", {
    p_attempt_id: attemptId,
    p_selected_index: selectedIndex,
  });

// DB 함수가 던지는 영문 메시지를 학생에게 보여줄 문구로 바꾼다.
export function friendlyGrammarError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("not available")) {
    return "이 어법 선택은 지금 볼 수 없어요.";
  }
  return "어법 선택을 불러오지 못했어요.\n잠시 후 다시 시도해 주세요.";
}
