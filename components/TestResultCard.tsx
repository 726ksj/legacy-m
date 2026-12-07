import { Pressable, View } from "react-native";
import { Text } from "./AppText";
import { router } from "expo-router";
import { categoryColors } from "../lib/theme";
import { KIND_LABEL, testRoute } from "../lib/weekly";
import type { WeekTest } from "../lib/results";
import StatusChip from "./StatusChip";

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

// 그 주차에 본(또는 아직 못 본) 시험 하나. 누르면 해당 시험 화면으로 간다.
export default function TestResultCard({ test }: { test: WeekTest }) {
  const palette = categoryColors[test.kind];
  const done = test.status === "completed";

  return (
    <Pressable
      onPress={() => router.push(testRoute(test.kind, test.id))}
      style={{
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: palette.border,
      }}
      className="rounded-3xl px-5 py-4 active:opacity-80"
    >
      {/* 왼쪽(유형·제목·날짜)과 오른쪽(점수)을 세로 가운데로 맞추고, 긴 제목은 줄을 바꿔 다 보여 준다. */}
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-1.5">
            <View
              className="rounded-full px-2.5 py-0.5"
              style={{ backgroundColor: palette.accent }}
            >
              <Text className="text-[12px] font-bold" style={{ color: palette.fg }}>
                {KIND_LABEL[test.kind]}
              </Text>
            </View>
            {test.timings.map((tag) => (
              <View
                key={tag.label}
                className={`rounded-full px-2 py-0.5 ${
                  tag.kind === "overdue" ? "bg-red-100" : "bg-amber-100"
                }`}
              >
                <Text
                  className={`text-[12px] font-bold ${
                    tag.kind === "overdue" ? "text-red-600" : "text-amber-700"
                  }`}
                >
                  {tag.label}
                </Text>
              </View>
            ))}
          </View>
          <Text className="mt-1.5 text-base font-bold text-ink" lineBreakStrategyIOS="hangul-word">
            {test.title}
          </Text>
          {/* 최종 시험을 마친 날짜만 보여 준다. */}
          <Text className="mt-0.5 text-sm text-ink-soft">
            {done
              ? test.date
                ? formatDate(test.date)
                : ""
              : test.status === "in_progress"
                ? "이어서 풀 수 있어요"
                : "아직 응시하지 않았어요"}
          </Text>
        </View>
        {done && test.scoreLabel ? (
          <View className="min-w-[72px] items-center rounded-full bg-white px-3 py-1.5">
            <Text className="text-base font-extrabold" style={{ color: palette.fg }}>
              {test.scoreLabel}
            </Text>
          </View>
        ) : (
          <StatusChip status={test.status} />
        )}
      </View>
    </Pressable>
  );
}
