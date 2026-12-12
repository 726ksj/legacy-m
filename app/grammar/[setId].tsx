import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../../lib/supabase";
import { brandGradient, categoryColors, colors } from "../../lib/theme";
import {
  answerGrammarQuestion,
  friendlyGrammarError,
  getGrammarProgress,
  startGrammarAttempt,
  type GrammarAttempt,
  type GrammarProgress,
} from "../../lib/grammar";
import ScreenHeader from "../../components/ScreenHeader";
import { forfeitRound, isReviewRound, roundTitle } from "../../lib/test";
import { useTestExitGuard } from "../../lib/useTestExitGuard";
import { Text } from "../../components/AppText";

const palette = categoryColors.grammar;
const OPTION_LABELS = ["A", "B"];

// 모든 문제를 푼 뒤: 점수와 문제별 정오.
function Summary({ progress }: { progress: GrammarProgress }) {
  return (
    <ScrollView contentContainerClassName="px-6 py-6 gap-6">
      <LinearGradient
        colors={brandGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 28, paddingHorizontal: 22, paddingVertical: 24 }}
      >
        <Text className="text-sm font-bold text-cream">
          {roundTitle(progress.round_no)} · {progress.title}
        </Text>
        <Text className="mt-1 text-5xl font-extrabold text-white">
          {progress.score ?? 0}점
        </Text>
        <Text className="mt-2 text-base text-white/90">
          {progress.total}문제 중 {progress.correct}개 정답
        </Text>
      </LinearGradient>

      {(progress.is_late || progress.is_overdue) && (
        <View
          className={`rounded-xl px-4 py-3 ${
            progress.is_overdue ? "bg-red-50" : "bg-amber-50"
          }`}
        >
          <Text
            className={`text-base font-bold ${
              progress.is_overdue ? "text-red-600" : "text-amber-700"
            }`}
          >
            {progress.is_overdue ? "기한 초과로 응시했어요" : "지각 응시로 기록됐어요"}
          </Text>
        </View>
      )}

      <View className="flex-row flex-wrap gap-2">
        {progress.questions.map((item, i) => (
          <View
            key={item.question_id}
            className={`h-12 w-12 items-center justify-center rounded-2xl ${
              item.is_correct ? "bg-emerald-100" : "bg-red-100"
            }`}
          >
            <Text
              className={`text-base font-bold ${
                item.is_correct ? "text-emerald-700" : "text-red-600"
              }`}
            >
              {i + 1}
            </Text>
          </View>
        ))}
      </View>

      <Pressable
        onPress={() => router.back()}
        className="items-center rounded-2xl bg-brand py-4 shadow-md shadow-brand/40"
      >
        <Text className="text-lg font-bold text-white">완료</Text>
      </Pressable>
    </ScrollView>
  );
}

// 보기 버튼. 답하기 전에는 누르는 즉시 제출하고, 답한 뒤에는 정답은 초록,
// 내가 고른 오답은 빨강으로 표시하고 나머지는 흐리게 한다.
function OptionButton({
  index,
  text,
  attempt,
  disabled,
  onPress,
}: {
  index: number;
  text: string;
  attempt: GrammarAttempt;
  disabled: boolean;
  onPress: () => void;
}) {
  const answered = attempt.answered;
  const isCorrect = answered && attempt.correct_index === index;
  const isWrongPick = answered && attempt.selected_index === index && !attempt.is_correct;

  let box = "border-line bg-white";
  let label = "text-berry";
  let body = "text-ink";
  if (isCorrect) {
    box = "border-emerald-500 bg-emerald-50";
    label = "text-emerald-600";
    body = "text-emerald-700";
  } else if (isWrongPick) {
    box = "border-red-400 bg-red-50";
    label = "text-red-500";
    body = "text-red-600";
  } else if (answered) {
    box = "border-line bg-white opacity-50";
    body = "text-ink-soft";
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`flex-1 items-center justify-center rounded-3xl border-2 px-3 py-5 shadow-sm shadow-brand/20 ${box}`}
    >
      <Text className={`text-sm font-extrabold ${label}`}>{OPTION_LABELS[index]}</Text>
      <Text className={`mt-1 text-center text-lg font-bold ${body}`}>{text}</Text>
    </Pressable>
  );
}

export default function GrammarScreen() {
  const { setId, round: roundParam } = useLocalSearchParams<{ setId: string; round?: string }>();
  // 회차 현황 화면에서 넘겨 준 회차. 없으면 서버가 지금 풀 회차를 정한다.
  const round = Number(roundParam) || undefined;
  const [progress, setProgress] = useState<GrammarProgress | null>(null);
  const [position, setPosition] = useState(0);
  const [attempt, setAttempt] = useState<GrammarAttempt | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 이 문제의 제한 시간이 끝나는 시각(기기 시계 기준)과 남은 시간(밀리초).
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  // 같은 문제를 두 번 제출하지 않도록(시간 초과와 터치가 겹칠 때).
  const submittingRef = useRef(false);

  // i번째 문제를 서버에서 받아 온다(처음이면 서버가 보기를 섞고, 다시 열면 같은 배치).
  const openQuestion = useCallback(async (loaded: GrammarProgress, index: number) => {
    setAttempt(null);
    setDeadline(null);
    setPosition(index);
    const opened = await startGrammarAttempt(loaded.questions[index].question_id, loaded.round_no);
    setAttempt(opened);
    // 복습 회차에는 제한 시간이 없다.
    if (!opened.answered && !isReviewRound(loaded.round_no)) {
      // 서버 기준 경과 시간으로 남은 시간을 정한다(풀던 문제를 다시 열어도 시간이 이어진다).
      const left = Math.max(0, opened.time_limit_seconds - (opened.elapsed_seconds ?? 0));
      setDeadline(Date.now() + left * 1000);
      setRemainingMs(left * 1000);
    }
  }, []);

  const load = useCallback(async () => {
    setError(null);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    try {
      const loaded = await getGrammarProgress(setId, round);
      setProgress(loaded);
      if (loaded.completed || loaded.total === 0) {
        setShowSummary(true);
        return;
      }
      // 아직 안 푼 첫 문제부터 시작한다.
      const firstOpen = loaded.questions.findIndex((q) => !q.answered);
      await openQuestion(loaded, Math.max(firstOpen, 0));
    } catch (e) {
      setError(friendlyGrammarError(e));
    }
  }, [setId, round, openQuestion]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  // 보기를 누르면 바로 제출한다. index가 null이면 시간 초과.
  const submit = useCallback(
    async (index: number | null) => {
      if (!attempt || attempt.answered || submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setDeadline(null);
      setError(null);
      try {
        const result = await answerGrammarQuestion(attempt.attempt_id, index);
        setAttempt(result);
        setProgress(await getGrammarProgress(setId, round));
      } catch (e) {
        setError(friendlyGrammarError(e));
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [attempt, setId, round],
  );

  // 10초 카운트다운. 기기 시각으로 남은 시간을 다시 재므로 앱이 잠깐 멈췄다 돌아와도 맞다.
  useEffect(() => {
    // 답한 뒤에는 멈춘다(남은 시간은 답한 순간 그대로 남는다).
    if (deadline === null || attempt?.answered) return;
    const tick = () => {
      const left = deadline - Date.now();
      setRemainingMs(Math.max(0, left));
      if (left <= 0) submit(null);
    };
    tick();
    const timer = setInterval(tick, 10);
    return () => clearInterval(timer);
  }, [deadline, submit, attempt?.answered]);

  const onNext = async () => {
    if (!progress) return;
    const latest = await getGrammarProgress(setId, round).catch(() => progress);
    setProgress(latest);
    const nextIndex = latest.questions.findIndex((q, i) => i > position && !q.answered);
    if (nextIndex === -1) {
      setShowSummary(true);
      return;
    }
    setLoading(true);
    try {
      await openQuestion(latest, nextIndex);
    } catch (e) {
      setError(friendlyGrammarError(e));
    } finally {
      setLoading(false);
    }
  };

  const total = progress?.total ?? 0;
  const isLast =
    progress !== null && !progress.questions.some((q, i) => i > position && !q.answered);
  const limitMs = (attempt?.time_limit_seconds ?? 10) * 1000;
  const urgent = remainingMs <= 3000;
  const reviewRound = progress !== null && isReviewRound(progress.round_no);

  // 시험 중에는 뒤로가기를 막고, 앱을 나가면 그 상태 그대로 제출한다.
  const examActive = progress !== null && !showSummary && !progress.completed;
  useTestExitGuard(examActive, () => forfeitRound("grammar", setId, progress!.round_no), () => {
    load().catch(() => {});
  });

  return (
    <View className="flex-1 bg-blush">
      <Stack.Screen options={{ gestureEnabled: !examActive }} />
      <ScreenHeader
        title={progress ? roundTitle(progress.round_no) : "어법 선택"}
        back={!examActive}
        right={
          progress && !showSummary ? (
            <View className="rounded-full bg-white/25 px-2.5 py-1">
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
      ) : showSummary && progress ? (
        <Summary progress={progress} />
      ) : !attempt ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-base font-semibold text-red-500">
            {error ?? "문제를 불러오지 못했어요."}
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerClassName="px-6 py-6 gap-5">
          {/* 답한 뒤에도 그 자리에 멈춘 채 남아 있다(화면이 위아래로 움직이지 않게). 다음 문제에서 다시 시작. */}
          <View className="gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-bold text-ink-soft">
                빈칸에 알맞은 표현을 고르세요
              </Text>
              {!reviewRound && (
                <Text
                  className={`text-xl font-extrabold ${urgent ? "text-red-500" : "text-berry"}`}
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {(remainingMs / 1000).toFixed(2)}초
                </Text>
              )}
            </View>
            {!reviewRound && (
              <View className="h-2.5 overflow-hidden rounded-full bg-white">
                <View
                  className={`h-2.5 rounded-full ${urgent ? "bg-red-400" : "bg-berry"}`}
                  style={{ width: `${(remainingMs / limitMs) * 100}%` }}
                />
              </View>
            )}
          </View>

          <View
            className="rounded-3xl px-5 py-6"
            style={{ backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border }}
          >
            <Text className="text-lg font-semibold leading-8 text-ink">
              {attempt.before}
              {attempt.answered && attempt.answer ? (
                <Text
                  className="font-extrabold"
                  style={{ color: palette.fg, backgroundColor: palette.accent }}
                >
                  {` ${attempt.answer} `}
                </Text>
              ) : (
                <Text className="font-extrabold" style={{ color: palette.fg }}>
                  {" ______ "}
                </Text>
              )}
              {attempt.after}
            </Text>
          </View>

          <View className="flex-row gap-3">
            {attempt.options.map((text, index) => (
              <OptionButton
                key={index}
                index={index}
                text={text}
                attempt={attempt}
                disabled={attempt.answered || submitting}
                onPress={() => submit(index)}
              />
            ))}
          </View>

          {submitting && !attempt.answered && (
            <ActivityIndicator color={colors.brand} />
          )}

          {attempt.answered && (
            <View
              className={`rounded-2xl px-4 py-4 ${
                attempt.is_correct ? "bg-emerald-50" : "bg-red-50"
              }`}
            >
              <Text
                className={`text-base font-bold ${
                  attempt.is_correct ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {attempt.is_correct ? "정답이에요!" : "아쉬워요"}
              </Text>
              {attempt.answer && (
                <Text className="mt-1 text-base text-ink">정답: {attempt.answer}</Text>
              )}
              {attempt.explanation && (
                <Text className="mt-2 text-base leading-6 text-ink-soft">
                  {attempt.explanation}
                </Text>
              )}
            </View>
          )}

          {error && (
            <View className="rounded-xl bg-red-50 px-4 py-3">
              <Text className="text-base font-semibold text-red-500">{error}</Text>
            </View>
          )}

          {attempt.answered && (
            <Pressable
              onPress={onNext}
              className="items-center rounded-2xl bg-brand py-4 shadow-md shadow-brand/40"
            >
              <Text className="text-lg font-bold text-white">
                {isLast ? "결과 보기" : "다음 문제"}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </View>
  );
}
