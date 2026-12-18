import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { supabase } from "../lib/supabase";
import { colors } from "../lib/theme";
import { isReviewRound, roundTitle, submitRound } from "../lib/test";
import { fetchSavedAnswers, answerKey, saveAnswer, type SavedValue } from "../lib/savedAnswers";
import { useTestTimer } from "../lib/testTimer";
import { useTestExitGuard } from "../lib/useTestExitGuard";
import type { WrongAnswerKind } from "../lib/wrongAnswers";
import ExamActions from "./ExamActions";
import RoundResults, { type RoundResult } from "./RoundResults";
import ScreenHeader from "./ScreenHeader";
import TestTimerBar from "./TestTimerBar";
import { Text } from "./AppText";

export interface ExamProgress {
  title: string;
  round_no: number;
  questions: { question_id: string; attempt_id: string | null; answered: boolean }[];
  total: number;
  correct: number;
  completed: boolean;
  score: number | null;
  is_late: boolean;
  is_overdue: boolean;
}

export interface ExamQuestion<P, A> {
  progress: P;
  attempt: A;
  // 지금 고른 답(아직 안 골랐으면 undefined).
  value: SavedValue | undefined;
  // complete면 답으로 저장하고, 아니면(일부만 고름) 저장해 둔 답을 지운다.
  setValue: (value: SavedValue, complete: boolean) => void;
}

// 시험 문제를 섞는다. 같은 seed(학생·회차)면 다시 열어도 같은 순서다.
function shuffled<T extends { question_id: string }>(questions: T[], seed: string): T[] {
  // FNV-1a
  const rank = (text: string) => {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    }
    return hash >>> 0;
  };
  return [...questions].sort(
    (a, b) => rank(`${seed}:${a.question_id}`) - rank(`${seed}:${b.question_id}`),
  );
}

// 어순·순서·문장 배열과 어법 선택이 함께 쓰는 시험 화면. 이전/다음으로 오가며 답을 고르고,
// 제출한 뒤에야 정답/오답을 보여 준다. 문제 내용은 renderQuestion이 그린다.
export default function RoundExamScreen<
  P extends ExamProgress,
  A extends { attempt_id: string; answered: boolean },
>({
  kind,
  name,
  getProgress,
  startAttempt,
  friendlyError,
  renderQuestion,
  renderExtraActions,
}: {
  kind: WrongAnswerKind;
  // 시험 유형 이름(회차를 알기 전의 제목).
  name: string;
  getProgress: (setId: string, round?: number) => Promise<P>;
  startAttempt: (questionId: string, round: number) => Promise<A>;
  friendlyError: (error: unknown) => string;
  renderQuestion: (question: ExamQuestion<P, A>) => React.ReactNode;
  // 이전/다음 버튼 바로 위에 고정할 버튼.
  renderExtraActions?: (question: ExamQuestion<P, A>) => React.ReactNode;
}) {
  const { setId, round: roundParam } = useLocalSearchParams<{ setId: string; round?: string }>();
  // 회차 현황 화면에서 넘겨 준 회차. 없으면 서버가 지금 풀 회차를 정한다.
  const round = Number(roundParam) || undefined;
  const [progress, setProgress] = useState<P | null>(null);
  const [results, setResults] = useState<RoundResult<WrongAnswerKind>[] | null>(null);
  const [position, setPosition] = useState(0);
  // 한 번 연 문제(번호 → 문제).
  const [attempts, setAttempts] = useState<Record<number, A>>({});
  // 문제(attempt_id)마다 지금 고른 값과, 답으로 저장된 문제.
  const [values, setValues] = useState<Record<string, SavedValue>>({});
  const [answered, setAnswered] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useTestTimer(kind, setId, progress?.round_no);

  // i번째 문제를 연다(처음이면 서버가 섞고, 다시 열면 같은 배치).
  const openQuestion = useCallback(
    async (loaded: P, index: number) => {
      setPosition(index);
      setError(null);
      try {
        const opened = await startAttempt(loaded.questions[index].question_id, loaded.round_no);
        setAttempts((current) => ({ ...current, [index]: opened }));
      } catch (e) {
        setError(friendlyError(e));
      }
    },
    [startAttempt, friendlyError],
  );

  const load = useCallback(
    async (targetRound?: number) => {
      setError(null);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/login");
        return;
      }
      try {
        const fetched = await getProgress(setId, targetRound);
        const loaded = {
          ...fetched,
          questions: shuffled(fetched.questions, `${session.user.id}:${fetched.round_no}`),
        };
        if (loaded.completed) {
          const { data, error: resultError } = await supabase.rpc("get_round_results", {
            p_kind: kind,
            p_set_id: setId,
            p_round: loaded.round_no,
          });
          if (resultError) throw new Error(resultError.message);
          setResults((data ?? []) as RoundResult<WrongAnswerKind>[]);
          setProgress(loaded);
          return;
        }
        const ids = loaded.questions.flatMap((q) => (q.attempt_id ? [q.attempt_id] : []));
        const saved = await fetchSavedAnswers(kind, ids);
        const restored: Record<string, SavedValue> = {};
        for (const id of ids) {
          const value = saved.get(answerKey(id));
          if (value !== undefined) restored[id] = value;
        }
        setValues(restored);
        setAnswered(new Set(Object.keys(restored)));
        setAttempts({});
        setResults(null);
        setProgress(loaded);
        if (loaded.total === 0) return;
        // 답이 없는 첫 문제부터(모두 골랐으면 마지막 문제).
        const firstOpen = loaded.questions.findIndex(
          (q) => !q.answered && !(q.attempt_id && restored[q.attempt_id] !== undefined),
        );
        await openQuestion(loaded, firstOpen === -1 ? loaded.total - 1 : firstOpen);
      } catch (e) {
        setError(friendlyError(e));
      }
    },
    [kind, setId, getProgress, friendlyError, openQuestion],
  );

  useEffect(() => {
    load(round).finally(() => setLoading(false));
  }, [load, round]);

  const attempt = attempts[position];
  const total = progress?.total ?? 0;
  const examActive = progress !== null && results === null && !progress.completed;

  const question: ExamQuestion<P, A> | null =
    progress && attempt
      ? {
          progress,
          attempt,
          value: values[attempt.attempt_id],
          setValue: (value, complete) => {
            if (attempt.answered || submittingRef.current) return;
            const id = attempt.attempt_id;
            setValues((current) => ({ ...current, [id]: value }));
            if (!complete && !answered.has(id)) return;
            setAnswered((current) => {
              const next = new Set(current);
              if (complete) next.add(id);
              else next.delete(id);
              return next;
            });
            setError(null);
            saveAnswer(kind, id, complete ? value : null).catch(() =>
              setError("답을 아직 보내지 못했어요. 인터넷 연결을 확인해 주세요. 연결된 뒤 다음 답을 고르거나 제출할 때 함께 저장돼요."),
            );
          },
        }
      : null;

  const unanswered = progress
    ? progress.questions.filter((q, i) => {
        const id = attempts[i]?.attempt_id ?? q.attempt_id;
        return !q.answered && !(id && answered.has(id));
      }).length
    : 0;

  // 제출(직접 누르거나 전체 시간이 끝났을 때): 저장한 답을 채점하고 이 회차의 결과를 보여 준다.
  const submit = async () => {
    if (!progress || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await submitRound(kind, setId, progress.round_no);
      await load(progress.round_no);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  // 시험 중에는 뒤로가기를 막고, 앱을 나가면 그 상태 그대로 제출한다.
  useTestExitGuard(examActive, () => submitRound(kind, setId, progress!.round_no), () => {
    load(progress?.round_no);
  });

  return (
    <View className="flex-1 bg-blush">
      <Stack.Screen options={{ gestureEnabled: !examActive }} />
      <ScreenHeader
        title={progress ? roundTitle(progress.round_no) : name}
        back={!examActive}
        right={
          examActive && total > 0 ? (
            <View className="min-w-[72px] items-center rounded-full bg-white/25 px-2.5 py-1">
              <Text className="text-sm font-bold text-white">
                {position + 1} / {total}
              </Text>
            </View>
          ) : undefined
        }
      />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : progress && results ? (
        <RoundResults kind={kind} progress={progress} results={results} />
      ) : !progress || total === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-base font-semibold text-red-500">
            {error ?? "문제를 불러오지 못했어요."}
          </Text>
        </View>
      ) : (
        <View className="flex-1">
          <ScrollView
            className="flex-1"
            contentContainerClassName="px-6 py-6 gap-5"
          >
            {/* 시험 전체 남은 시간. 복습에는 제한 시간이 없다. */}
            {!isReviewRound(progress.round_no) && (
              <TestTimerBar timer={timer} onExpire={submit} />
            )}
            {question ? (
              <View key={question.attempt.attempt_id} className="gap-5">
                {question.attempt.answered && (
                  <Text className="text-sm font-semibold text-ink-soft">
                    이미 제출한 문제예요.
                  </Text>
                )}
                {renderQuestion(question)}
              </View>
            ) : (
              !error && <ActivityIndicator color={colors.brand} />
            )}
            {error && (
              <View className="rounded-xl bg-red-50 px-4 py-3">
                <Text className="text-base font-semibold text-red-500">{error}</Text>
              </View>
            )}
          </ScrollView>
          {/* 버튼은 스크롤 밖 화면 맨 아래에 고정한다. */}
          <View className="gap-3 px-6 pb-6 pt-3">
            {question && renderExtraActions?.(question)}
            <ExamActions
              position={position}
              total={total}
              unanswered={unanswered}
              submitting={submitting}
              onMove={(next) => {
                setError(null);
                if (attempts[next]) setPosition(next);
                else openQuestion(progress, next);
              }}
              onSubmit={submit}
            />
          </View>
        </View>
      )}
    </View>
  );
}
