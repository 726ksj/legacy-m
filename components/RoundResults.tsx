import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { brandGradient } from "../lib/theme";
import { roundTitle } from "../lib/test";
import type { WrongAnswerKind, WrongAnswerMap } from "../lib/wrongAnswers";
import WrongAnswerCard from "./WrongAnswerCard";
import EmptyState from "./EmptyState";
import { Text } from "./AppText";

export type RoundResult<K extends WrongAnswerKind> = WrongAnswerMap[K] & { is_correct: boolean };

type Filter = "wrong" | "all";

// 제출한 뒤의 결과: 점수와 문제별 정오·내 답·정답. 암기 연습은 heading(윗줄 글)과 onRetry를 준다.
export default function RoundResults<K extends WrongAnswerKind>({
  kind,
  progress,
  results,
  heading,
  onRetry,
}: {
  kind: K;
  progress: {
    title: string;
    round_no: number;
    score: number | null;
    total: number;
    correct: number;
    is_late: boolean;
    is_overdue: boolean;
    questions: { question_id: string }[];
  };
  results: RoundResult<K>[];
  heading?: string;
  onRetry?: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("wrong");
  // 시험에서 본 순서대로 번호를 붙인다.
  const byQuestion = new Map(results.map((item) => [item.question_id, item]));
  const ordered = progress.questions.flatMap((q, i) => {
    const item = byQuestion.get(q.question_id);
    return item ? [{ item, no: i + 1 }] : [];
  });
  const wrong = ordered.filter(({ item }) => !item.is_correct);
  const shown = filter === "wrong" ? wrong : ordered;

  return (
    <ScrollView contentContainerClassName="px-6 py-6 gap-6">
      <LinearGradient
        colors={brandGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 28, paddingHorizontal: 22, paddingVertical: 24 }}
      >
        <Text className="text-sm font-bold text-cream">
          {heading ?? `${roundTitle(progress.round_no)} · ${progress.title}`}
        </Text>
        <Text className="mt-1 text-5xl font-extrabold text-white">{progress.score ?? 0}점</Text>
        <Text className="mt-2 text-base text-white/90">
          {progress.total}문제 중 {progress.correct}개 정답
        </Text>
      </LinearGradient>

      {(progress.is_late || progress.is_overdue) && (
        <View
          className={`rounded-xl px-4 py-3 ${progress.is_overdue ? "bg-red-50" : "bg-amber-50"}`}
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

      <View className="flex-row gap-2">
        {(
          [
            ["wrong", `틀린 문제 ${wrong.length}`],
            ["all", `전체 ${ordered.length}`],
          ] as const
        ).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setFilter(key)}
            className={`rounded-full border px-4 py-2 ${
              filter === key ? "border-brand bg-brand" : "border-line bg-white"
            }`}
          >
            <Text
              className={`text-sm font-bold ${filter === key ? "text-white" : "text-ink-soft"}`}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {shown.length === 0 ? (
        <EmptyState
          icon="checkmark-circle-outline"
          title="틀린 문제가 없어요"
          description="모든 문제를 맞혔어요"
        />
      ) : (
        <View className="gap-3">
          {shown.map(({ item, no }) => (
            <WrongAnswerCard
              key={item.question_id}
              kind={kind}
              item={item}
              no={no}
              result={item.is_correct}
            />
          ))}
        </View>
      )}

      <View className="gap-3">
        {onRetry && (
          <Pressable
            onPress={onRetry}
            className="items-center rounded-2xl bg-brand py-4 shadow-md shadow-brand/40"
          >
            <Text className="text-lg font-bold text-white">다시 연습하기</Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => router.back()}
          className={
            onRetry
              ? "items-center rounded-2xl border border-line bg-white py-4"
              : "items-center rounded-2xl bg-brand py-4 shadow-md shadow-brand/40"
          }
        >
          <Text className={`text-lg font-bold ${onRetry ? "text-ink-soft" : "text-white"}`}>
            완료
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
