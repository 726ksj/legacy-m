import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "./AppText";
import AnswerActions from "./AnswerActions";
import AttemptReview from "./AttemptReview";
import ChoiceButton from "./ChoiceButton";
import QuestionTimer, { TIMED_OUT_INDEX } from "./QuestionTimer";
import ScreenHeader from "./ScreenHeader";
import { supabase } from "../lib/supabase";
import { fetchMyWordIds } from "../lib/myWords";
import { brandGradient, colors } from "../lib/theme";
import {
  buildPracticeQuestions,
  canPractice,
  practiceScore,
  type PracticeWord,
} from "../lib/practice";
import type { AttemptQuestion } from "../lib/test";

// 암기 연습 결과: 점수와 문항별 결과. 연습이라 저장하거나 성적에 반영하지 않는다.
function PracticeResult({
  questions,
  onRetry,
}: {
  questions: AttemptQuestion[];
  onRetry: () => void;
}) {
  const correct = questions.filter((q) => q.is_correct).length;
  const score = practiceScore(correct, questions.length);
  return (
    <ScrollView contentContainerClassName="px-6 py-6 gap-6">
      <LinearGradient
        colors={brandGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 28, paddingHorizontal: 22, paddingVertical: 24 }}
      >
        <Text className="text-sm font-bold text-cream">암기 연습</Text>
        <Text className="mt-1 text-6xl font-extrabold text-white">{score}점</Text>
        <Text className="mt-2 text-base text-white/90">
          {questions.length}문제 중 {correct}개 정답 · 오답 {questions.length - correct}개
        </Text>
      </LinearGradient>

      <AttemptReview questions={questions} />

      <View className="gap-3">
        <Pressable
          onPress={onRetry}
          className="items-center rounded-2xl bg-brand py-4 shadow-md shadow-brand/40"
        >
          <Text className="text-lg font-bold text-white">다시 연습하기</Text>
        </Pressable>
        <Pressable
          onPress={() => router.back()}
          className="items-center rounded-2xl border border-line bg-white py-4"
        >
          <Text className="text-lg font-bold text-ink-soft">완료</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

// 암기 연습: 단어(VOCA) 테스트와 같은 4지선다(단어 → 뜻)를 "나만의 암기"에 저장한 단어에서
// 무작위로 최대 30문제 풀고 점수를 본다(오답 보기는 단어장 전체에서). 연습이므로 아무것도
// 저장하지 않고, 중간에 나가도 괜찮다.
export default function VocabPractice({ setId }: { setId: string }) {
  // 문제로 나오는 저장 단어와, 오답 보기를 가져오는 단어장 전체.
  const [targets, setTargets] = useState<PracticeWord[]>([]);
  const [pool, setPool] = useState<PracticeWord[]>([]);
  const [questions, setQuestions] = useState<AttemptQuestion[]>([]);
  const [index, setIndex] = useState(0);
  // 보기를 눌러 둔(아직 확정하지 않은) 번호. 확인을 눌러야 답이 확정된다.
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback((source: PracticeWord[], all: PracticeWord[]) => {
    setQuestions(buildPracticeQuestions(source, all));
    setIndex(0);
    setPendingIndex(null);
    setFinished(false);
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
    const { data, error: wordsError } = await supabase
      .from("vocab_words")
      .select("id, word, meaning, example, example_meaning")
      .eq("vocab_set_id", setId)
      .returns<PracticeWord[]>();
    if (wordsError) {
      setError("단어를 불러오지 못했어요.");
      return;
    }
    const loaded = data ?? [];
    const saved = await fetchMyWordIds(setId).catch(() => null);
    if (saved === null) {
      setError("나만의 암기 단어를 불러오지 못했어요.");
      return;
    }
    const mine = loaded.filter((word) => saved.has(word.id));
    setPool(loaded);
    setTargets(mine);
    if (mine.length === 0) {
      setError("나만의 암기에 저장한 단어가 없어요.\n단어장 보기에서 단어를 저장해 보세요.");
      return;
    }
    if (!canPractice(loaded)) {
      setError("뜻이 서로 다른 단어가 4개 이상 있어야 연습할 수 있어요.");
      return;
    }
    start(mine, loaded);
  }, [setId, start]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const question = questions[index];
  const answered = question ? question.selected_index !== null : false;
  const isLast = index === questions.length - 1;

  // 답을 확정한다(서버에 보내지 않고 바로 채점). 시간 초과는 선택 번호 -1 = 오답이다.
  const answer = (selected: number) => {
    setQuestions((prev) =>
      prev.map((item, i) =>
        i === index
          ? { ...item, selected_index: selected, is_correct: selected === item.correct_index }
          : item,
      ),
    );
    setPendingIndex(null);
  };
  const onConfirm = () => {
    if (!question || answered || pendingIndex === null) return;
    answer(pendingIndex);
  };

  const onNext = () => {
    setPendingIndex(null);
    if (isLast) setFinished(true);
    else setIndex((i) => i + 1);
  };

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader
        title="암기 연습"
        back
        right={
          question && !finished ? (
            <View className="min-w-[72px] items-center rounded-full bg-white/25 px-2.5 py-1">
              <Text className="text-sm font-bold text-white">
                {index + 1} / {questions.length}
              </Text>
            </View>
          ) : undefined
        }
      />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : error || !question ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-base font-semibold text-ink-soft">
            {error ?? "나만의 암기에 저장한 단어가 없어요."}
          </Text>
        </View>
      ) : finished ? (
        <PracticeResult questions={questions} onRetry={() => start(targets, pool)} />
      ) : (
        <View className="flex-1">
          <ScrollView className="flex-1" contentContainerClassName="px-6 py-6 gap-6">
            {/* 답한 뒤에도 그 자리에 멈춘 채 남아 있다(화면이 위아래로 움직이지 않게). 다음 문제에서 다시 시작. */}
            <QuestionTimer
              resetKey={`${index}-${questions.length}`}
              running={!answered}
              onExpire={() => answer(TIMED_OUT_INDEX)}
            />

            <View className="items-center rounded-3xl border border-line bg-white px-4 py-10 shadow-sm shadow-brand/20">
              <View className="rounded-full bg-cream px-3 py-1">
                <Text className="text-sm font-bold text-berry">이 단어의 뜻은?</Text>
              </View>
              <Text className="mt-4 text-center text-4xl font-extrabold text-ink">
                {question.word}
              </Text>
            </View>

            <View className="gap-3">
              {question.choices.map((text, choiceIndex) => (
                <ChoiceButton
                  key={choiceIndex}
                  index={choiceIndex}
                  text={text}
                  question={question}
                  disabled={answered}
                  pending={pendingIndex === choiceIndex}
                  onPress={() => setPendingIndex(choiceIndex)}
                />
              ))}
            </View>

            {answered && question.example && (
              <View className="rounded-2xl bg-cream/40 px-4 py-3">
                <Text className="text-sm font-bold text-berry">예시 문장</Text>
                <Text className="mt-1 text-base text-ink">{question.example}</Text>
                {question.example_meaning && (
                  <Text className="mt-1.5 text-sm text-ink-soft">{question.example_meaning}</Text>
                )}
              </View>
            )}
          </ScrollView>
          {/* 취소/확인/다음 문제 버튼은 스크롤 밖 화면 맨 아래에 고정한다. */}
          <View className="px-6 pb-6 pt-3">
            <AnswerActions
              answered={answered}
              hasSelection={pendingIndex !== null}
              submitting={false}
              onCancel={() => setPendingIndex(null)}
              onConfirm={onConfirm}
              onNext={onNext}
              nextLabel={isLast ? "결과 보기" : "다음 문제"}
            />
          </View>
        </View>
      )}
    </View>
  );
}
