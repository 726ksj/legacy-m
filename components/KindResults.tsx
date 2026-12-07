import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./AppText";
import { categoryColors } from "../lib/theme";
import { defaultWeek, NO_WEEK, testsOfWeek, type CourseResults } from "../lib/results";
import { trendOf } from "../lib/trend";
import type { TestKind } from "../lib/weekly";
import TestResultCard from "./TestResultCard";
import ScoreTrendChart from "./ScoreTrendChart";

// 한 유형의 성적: 위에는 주차별 성적 흐름(꺾은선), 아래에는 고른 주차에 응시한 시험과 결과.
// 그래프의 점이나 주차를 누르면 아래 목록이 그 주차로 바뀐다(안내 문구 없이 선택 표시로만 알린다).
// 유형이 바뀌면 고른 주차를 처음으로 돌리도록, 부모에서 key={kind}로 쓴다.
export default function KindResults({ course, kind }: { course: CourseResults; kind: TestKind }) {
  // 처음에는 이번 주차(이 유형의 점수가 없으면 점수가 있는 가장 최근 주차)를 보여 주고,
  // 이후에는 그래프에서 고른다.
  const [pickedWeek, setPickedWeek] = useState<number | null>(null);

  const palette = categoryColors[kind];
  const points = useMemo(() => trendOf(course, kind), [course, kind]);
  const scored = points.filter((p) => p.score !== null);
  const defaultPick = (() => {
    const now = defaultWeek(course);
    if (points.some((p) => p.week === now && p.score !== null) || scored.length === 0) return now;
    return scored[scored.length - 1].week;
  })();
  const week = pickedWeek ?? defaultPick;
  // 주차가 지정되지 않은 이 유형의 시험(그래프 칸에는 들어갈 수 없다).
  const noWeekCount = testsOfWeek(course, NO_WEEK).filter(
    (t) => t.kind === kind && t.status !== "not_started",
  ).length;
  const weekLabel = week === NO_WEEK ? "주차 미지정" : `${week}주차`;
  // 결과는 응시한 시험만 보여 준다(아직 안 본 시험은 학습 화면에서 본다).
  const tests = testsOfWeek(course, week).filter(
    (t) => t.kind === kind && t.status !== "not_started",
  );

  return (
    <View>
      <View className="rounded-3xl border border-line bg-white px-3 pb-3 pt-4">
        {scored.length === 0 ? (
          <Text className="py-6 text-center text-sm text-ink-soft">
            시험을 마치면 점수가 그래프로 쌓여요
          </Text>
        ) : (
          <View>
            <ScoreTrendChart
              points={points}
              selectedWeek={week}
              onSelect={setPickedWeek}
              color={palette.fg}
              accent={palette.accent}
            />
          </View>
        )}
      </View>

      {noWeekCount > 0 && (
        <Pressable
          onPress={() => setPickedWeek(NO_WEEK)}
          className={`mt-3 self-start rounded-full border px-3.5 py-1.5 ${
            week === NO_WEEK ? "border-brand bg-brand" : "border-line bg-white"
          }`}
        >
          <Text
            className={`text-sm font-bold ${week === NO_WEEK ? "text-white" : "text-ink-soft"}`}
          >
            주차 미지정 {noWeekCount}개
          </Text>
        </Pressable>
      )}

      <Text className="mt-6 text-base font-bold text-ink-soft">{weekLabel} 시험</Text>
      {tests.length === 0 ? (
        <View className="mt-3 h-20 items-center justify-center rounded-3xl border border-dashed border-line bg-white/60">
          <Text className="text-sm text-ink-soft">이 주차에 응시한 시험이 없어요</Text>
        </View>
      ) : (
        <View className="mt-3 gap-3">
          {tests.map((test) => (
            <TestResultCard key={`${test.kind}:${test.id}`} test={test} />
          ))}
        </View>
      )}
    </View>
  );
}
