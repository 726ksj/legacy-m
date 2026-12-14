import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Text } from "./AppText";
import ExamActions from "./ExamActions";
import RoundResults, { type RoundResult } from "./RoundResults";
import ScreenHeader from "./ScreenHeader";
import GrammarQuestion from "./questions/GrammarQuestion";
import OrderQuestion from "./questions/OrderQuestion";
import SentenceQuestion from "./questions/SentenceQuestion";
import WritingQuestion, { WritingActions } from "./questions/WritingQuestion";
import { supabase } from "../lib/supabase";
import { colors } from "../lib/theme";
import { fetchMemorizeItems, unitWords, type TextKind } from "../lib/memorize";
import { fetchMyItemIds } from "../lib/myItems";
import { practiceScore } from "../lib/practice";
import {
  buildPractice,
  isAnswered,
  toResult,
  type PracticeAnswer,
  type PracticeQuestion,
} from "../lib/textPractice";

function Question({
  question,
  answer,
  onPick,
}: {
  question: PracticeQuestion;
  answer: PracticeAnswer;
  onPick: (answer: number | number[]) => void;
}) {
  const picked = Array.isArray(answer) ? answer : [];
  switch (question.kind) {
    case "writing":
      return (
        <WritingQuestion
          korean={question.item.korean}
          pieces={question.pieces}
          selectedIds={picked}
          onPick={onPick}
        />
      );
    case "order":
      return (
        <OrderQuestion
          intro={question.item.intro}
          parts={question.parts}
          options={question.options}
          picked={answer}
          onPick={onPick}
        />
      );
    case "sentence":
      return (
        <SentenceQuestion
          intro={question.item.intro}
          sentences={question.sentences}
          picked={picked}
          onPick={onPick}
        />
      );
    case "grammar":
      return (
        <GrammarQuestion
          before={question.item.before}
          after={question.item.after}
          options={question.options}
          picked={answer}
          onPick={onPick}
        />
      );
  }
}

// 암기 연습: 나만의 암기에 저장한 문장·문제를 시험과 같은 방식으로 풀고, 제출하면 결과를 본다.
// 성적에 반영하지 않으며 시간 제한이 없고, 중간에 나가도 괜찮다.
export default function TextPractice({ kind, setId }: { kind: TextKind; setId: string }) {
  const unit = unitWords(kind);
  const [title, setTitle] = useState("");
  // 저장해 둔 문장·문제(다시 연습할 때도 여기서 낸다).
  const [start, setStart] = useState<(() => PracticeQuestion[]) | null>(null);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number | number[]>>({});
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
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
      const [set, ids] = await Promise.all([
        fetchMemorizeItems(kind, setId),
        fetchMyItemIds(setId),
      ]);
      const mine = set.items.filter((item) => ids.has(item.id));
      if (mine.length === 0) {
        setError(`나만의 암기에 저장한 ${unit.subject} 없어요.\n${unit.name} 보기에서 저장해 보세요.`);
        return;
      }
      setTitle(set.title);
      setStart(() => () => buildPractice(kind, mine));
      setQuestions(buildPractice(kind, mine));
    } catch {
      setError("암기 내용을 불러오지 못했어요.");
    }
  }, [kind, setId, unit]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const question = questions[index];
  const unanswered = questions.filter((q, i) => !isAnswered(q, answers[i])).length;
  const pick = (answer: number | number[]) =>
    setAnswers((current) => ({ ...current, [index]: answer }));

  const retry = () => {
    if (!start) return;
    setQuestions(start());
    setAnswers({});
    setIndex(0);
    setFinished(false);
  };

  const results = finished ? questions.map((q, i) => toResult(q, answers[i])) : [];
  const correct = results.filter((r) => r.is_correct).length;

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
            {error ?? `등록된 ${unit.subject} 없어요.`}
          </Text>
        </View>
      ) : finished ? (
        <RoundResults
          kind={kind}
          heading={`암기 연습 · ${title}`}
          progress={{
            title,
            round_no: 0,
            score: practiceScore(correct, questions.length),
            total: questions.length,
            correct,
            is_late: false,
            is_overdue: false,
            questions: questions.map((q) => ({ question_id: q.item.id })),
          }}
          results={results as unknown as RoundResult<TextKind>[]}
          onRetry={retry}
        />
      ) : (
        <View className="flex-1">
          <ScrollView key={index} className="flex-1" contentContainerClassName="px-6 py-6 gap-5">
            <Question question={question} answer={answers[index]} onPick={pick} />
          </ScrollView>
          {/* 버튼은 스크롤 밖 화면 맨 아래에 고정한다. */}
          <View className="gap-3 px-6 pb-6 pt-3">
            {question.kind === "writing" && (
              <WritingActions
                selectedIds={(answers[index] as number[] | undefined) ?? []}
                onPick={pick}
              />
            )}
            <ExamActions
              position={index}
              total={questions.length}
              unanswered={unanswered}
              submitting={false}
              onMove={setIndex}
              onSubmit={() => setFinished(true)}
            />
          </View>
        </View>
      )}
    </View>
  );
}
