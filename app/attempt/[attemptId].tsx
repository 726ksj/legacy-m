import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text } from "../../components/AppText";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../../lib/supabase";
import { brandGradient, colors } from "../../lib/theme";
import AttemptReview from "../../components/AttemptReview";
import ChoiceButton from "../../components/ChoiceButton";
import TestTimerBar from "../../components/TestTimerBar";
import { useTestTimer } from "../../lib/testTimer";
import ExamActions from "../../components/ExamActions";
import ScreenHeader from "../../components/ScreenHeader";
import { useTestExitGuard } from "../../lib/useTestExitGuard";
import {
  friendlyTestError,
  getAttempt,
  getTestStatus,
  isReviewRound,
  roundTitle,
  startAttempt,
  startLabel,
  submitVocabAttempt,
  type Attempt,
  type TestStatus,
} from "../../lib/test";
import { answerKey, fetchSavedAnswers, saveAnswer } from "../../lib/savedAnswers";

// 푸는 동안에는 고른 보기만 표시한다(정답/오답은 제출 뒤 결과에서).
const UNGRADED = { selected_index: null, correct_index: null, is_correct: null };

function ResultView({ attempt }: { attempt: Attempt }) {
  const [status, setStatus] = useState<TestStatus | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getTestStatus(attempt.vocab_set_id)
      .then(setStatus)
      .catch((e) => setError(friendlyTestError(e)));
  }, [attempt.vocab_set_id]);

  const wrongQuestions = attempt.questions.filter(
    (question) => question.is_correct === false,
  );
  const nextRound = status?.next_round ?? null;

  const startNext = async () => {
    setStarting(true);
    setError(null);
    try {
      const nextAttemptId = await startAttempt(attempt.vocab_set_id);
      router.replace(`/attempt/${nextAttemptId}`);
    } catch (e) {
      setError(friendlyTestError(e));
      setStarting(false);
    }
  };

  return (
    <ScrollView contentContainerClassName="px-6 py-6 gap-6">
      <LinearGradient
        colors={brandGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 28, paddingHorizontal: 22, paddingVertical: 24 }}
      >
        <Text className="text-sm font-bold text-cream">
          {roundTitle(attempt.round_no)}
        </Text>
        <Text className="mt-1 text-6xl font-extrabold text-white">
          {attempt.score}점
        </Text>
        <Text className="mt-2 text-base text-white/90">
          {attempt.total_count}문제 중 {attempt.correct_count}개 정답 · 오답{" "}
          {wrongQuestions.length}개
        </Text>
      </LinearGradient>

      <AttemptReview questions={attempt.questions} />

      {error && (
        <View className="rounded-xl bg-red-50 px-4 py-3">
          <Text className="text-base font-semibold text-red-500">{error}</Text>
        </View>
      )}

      <View className="gap-3">
        {nextRound !== null && (
          <Pressable
            onPress={startNext}
            disabled={starting}
            style={({ pressed }) => ({
              opacity: pressed || starting ? 0.8 : 1,
            })}
            className="items-center rounded-2xl bg-brand py-4 shadow-md shadow-brand/40"
          >
            {starting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text className="text-lg font-bold text-white">
                {startLabel(nextRound)}
              </Text>
            )}
          </Pressable>
        )}
        <Pressable
          onPress={() => router.replace(`/test/${attempt.vocab_set_id}`)}
          className="items-center rounded-2xl border border-line bg-white py-4"
        >
          <Text className="text-lg font-bold text-ink-soft">
            {nextRound === null ? "완료" : "나중에 하기"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

export default function AttemptScreen() {
  const { attemptId } = useLocalSearchParams<{ attemptId: string }>();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  // 지금 문제(0부터)와 문제 번호별로 고른 보기.
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [showResult, setShowResult] = useState(false);
  const timer = useTestTimer("vocab", attempt?.vocab_set_id, attempt?.round_no);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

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
      const loaded = await getAttempt(attemptId);
      const restored: Record<number, number> = {};
      if (loaded.status !== "completed") {
        const saved = await fetchSavedAnswers("vocab", [loaded.id]);
        for (const q of loaded.questions) {
          const value = q.selected_index ?? saved.get(answerKey(loaded.id, q.position));
          if (typeof value === "number") restored[q.position] = value;
        }
      }
      setPicks(restored);
      // 답이 없는 첫 문제부터(모두 골랐으면 마지막 문제).
      const firstOpen = loaded.questions.findIndex((q) => restored[q.position] === undefined);
      setIndex(firstOpen === -1 ? Math.max(loaded.questions.length - 1, 0) : firstOpen);
      setAttempt(loaded);
      setShowResult(loaded.status === "completed");
    } catch (e) {
      setError(friendlyTestError(e));
    }
  }, [attemptId]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const question = attempt?.questions[index] ?? null;
  // 예전 방식으로 이미 채점된 문제는 바꿀 수 없다.
  const locked = question !== null && question.selected_index !== null;
  const unanswered = attempt
    ? attempt.questions.filter((q) => picks[q.position] === undefined).length
    : 0;

  const pick = (choice: number) => {
    if (!attempt || !question || locked || submittingRef.current) return;
    setPicks((current) => ({ ...current, [question.position]: choice }));
    setError(null);
    saveAnswer("vocab", attempt.id, choice, question.position).catch(() =>
      setError("답을 아직 보내지 못했어요. 인터넷 연결을 확인해 주세요. 연결된 뒤 다음 답을 고르거나 제출할 때 함께 저장돼요."),
    );
  };

  // 제출(직접 누르거나 전체 시간이 끝났을 때): 저장한 답을 채점하고 결과를 보여 준다.
  const submit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await submitVocabAttempt(attemptId);
      await load();
    } catch (e) {
      setError(friendlyTestError(e));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const title = attempt ? roundTitle(attempt.round_no) : "단어 테스트";

  // 시험 중에는 뒤로가기를 막고, 앱을 나가면 그 상태 그대로 제출한다.
  const examActive = attempt !== null && attempt.status === "in_progress" && !showResult;
  useTestExitGuard(examActive, () => submitVocabAttempt(attemptId), () => {
    load();
  });

  return (
    <View className="flex-1 bg-blush">
      <Stack.Screen options={{ gestureEnabled: !examActive }} />
      <ScreenHeader
        title={title}
        back={!examActive}
        right={
          attempt && !showResult ? (
            <View className="min-w-[72px] items-center rounded-full bg-white/25 px-2.5 py-1">
              <Text className="text-sm font-bold text-white">
                {question?.position ?? attempt.total_count} / {attempt.total_count}
              </Text>
            </View>
          ) : undefined
        }
      />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : !attempt ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-base font-semibold text-red-500">
            {error ?? "테스트를 불러오지 못했어요."}
          </Text>
        </View>
      ) : showResult ? (
        <ResultView attempt={attempt} />
      ) : (
        question && (
          <View className="flex-1">
            <ScrollView className="flex-1" contentContainerClassName="px-6 py-6 gap-6">
              {!isReviewRound(attempt.round_no) && (
                <TestTimerBar timer={timer} onExpire={submit} />
              )}

              <View className="items-center rounded-3xl border border-line bg-white px-4 py-10 shadow-sm shadow-brand/20">
                <View className="rounded-full bg-cream px-3 py-1">
                  <Text className="text-sm font-bold text-berry">이 단어의 뜻은?</Text>
                </View>
                <Text className="mt-4 text-center text-4xl font-extrabold text-ink">
                  {question.word}
                </Text>
              </View>

              <View className="gap-3">
                {question.choices.map((text, choice) => (
                  <ChoiceButton
                    key={choice}
                    index={choice}
                    text={text}
                    question={UNGRADED}
                    disabled={locked}
                    pending={picks[question.position] === choice}
                    onPress={() => pick(choice)}
                  />
                ))}
              </View>

              {error && (
                <View className="rounded-xl bg-red-50 px-4 py-3">
                  <Text className="text-base font-semibold text-red-500">{error}</Text>
                </View>
              )}
            </ScrollView>
            {/* 이전/다음 버튼은 스크롤 밖 화면 맨 아래에 고정한다. */}
            <View className="px-6 pb-6 pt-3">
              <ExamActions
                position={index}
                total={attempt.questions.length}
                unanswered={unanswered}
                submitting={submitting}
                onMove={setIndex}
                onSubmit={submit}
              />
            </View>
          </View>
        )
      )}
    </View>
  );
}
