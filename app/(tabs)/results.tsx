import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../../components/AppText";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../../lib/supabase";
import { categoryColors, colors } from "../../lib/theme";
import { defaultWeek, fetchCourseResults, type CourseResults } from "../../lib/results";
import { KIND_TITLES, KINDS } from "../../lib/study";
import ScreenHeader from "../../components/ScreenHeader";
import EmptyState from "../../components/EmptyState";
import RadarChart from "../../components/RadarChart";
import KindResults from "../../components/KindResults";
import { KIND_CHIP_WIDTH, KindOption, KindTag } from "../../components/KindChip";
import { trendOf } from "../../lib/trend";
import type { TestKind } from "../../lib/weekly";

// 기준 주차는 진한 분홍 실선, 비교 주차는 차분한 회청색 점선으로 그려 겹쳐도 구분되게 한다.
const CURRENT_COLOR = colors.brand;
const PREVIOUS_COLOR = "#7d8fb3";

// 오각형 그래프로 볼지, 테스트 유형 하나를 골라 주차별 흐름(꺾은선)으로 볼지.
type View_ = "radar" | "kind";
// 오각형 그래프에서 두 주차를 겹쳐 비교할지, 한 주차만 볼지.
type Mode = "compare" | "current";

// 둘 중 하나를 고르는 버튼 묶음. size="lg"는 화면 맨 위, "sm"은 그래프 카드 안에 쓴다.
function Segmented<K extends string>({
  options,
  value,
  onChange,
  disabled,
  size,
}: {
  options: readonly (readonly [K, string])[];
  value: K;
  onChange: (key: K) => void;
  disabled?: (key: K) => boolean;
  size: "lg" | "sm";
}) {
  const lg = size === "lg";
  return (
    <View className={`flex-row ${lg ? "rounded-2xl bg-white p-1" : "rounded-xl bg-blush p-1"}`}>
      {options.map(([key, label]) => {
        const off = disabled?.(key) ?? false;
        const selected = value === key;
        return (
          <Pressable
            key={key}
            onPress={() => onChange(key)}
            disabled={off}
            style={{ opacity: off ? 0.4 : 1 }}
            className={`flex-1 items-center ${lg ? "rounded-xl py-2.5" : "rounded-lg py-1.5"} ${
              selected ? (lg ? "bg-brand" : "bg-white") : ""
            }`}
          >
            <Text
              className={`${lg ? "text-base" : "text-sm"} font-bold ${
                selected ? (lg ? "text-white" : "text-brand") : "text-ink-soft"
              }`}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// 테스트 유형 고르기(유형별 점수). 같은 크기의 칩을 화면 너비와 상관없이 늘 3개 + 2개,
// 가운데 정렬로 놓는다(너비를 칩 3개만큼으로 묶어서 4+1처럼 어색하게 나뉘지 않게).
const PICKER_GAP = 8;
function KindPicker({ value, onChange }: { value: TestKind; onChange: (kind: TestKind) => void }) {
  return (
    <View
      className="flex-row flex-wrap justify-center self-center"
      style={{ gap: PICKER_GAP, width: KIND_CHIP_WIDTH * 3 + PICKER_GAP * 2 }}
    >
      {KINDS.map((kind) => (
        <KindOption
          key={kind}
          kind={kind}
          selected={kind === value}
          onPress={() => onChange(kind)}
        />
      ))}
    </View>
  );
}

// 강좌 고르기(강좌가 둘 이상일 때).
function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-full border px-3.5 py-1.5 ${
        selected ? "border-brand bg-brand" : "border-line bg-white"
      }`}
    >
      <Text
        className={`text-sm font-bold ${selected ? "text-white" : "text-ink-soft"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// 주차 고르기: 왼쪽에 이름(기준·비교·주차), 오른쪽에 한 줄로 늘어선 주차 칩들(옆으로 넘기고,
// 고른 주차가 늘 보이도록 자동으로 그 자리로 간다). disabledWeek는 고를 수 없는 주차
// (비교할 때 기준 주차와 같은 주차).
function WeekPicker({
  label,
  weeks,
  value,
  disabledWeek,
  color,
  onChange,
}: {
  label: string;
  weeks: number[];
  value: number;
  disabledWeek?: number;
  color: string;
  onChange: (week: number) => void;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const chipX = useRef<Record<number, number>>({});
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const x = chipX.current[value];
    if (x === undefined || width === 0) return;
    // 고른 칩이 가운데쯤 오게 한다.
    scrollRef.current?.scrollTo({ x: Math.max(0, x - width / 2 + 24), animated: true });
  }, [value, width, weeks.length]);

  return (
    <View className="flex-row items-center gap-3">
      <Text className="w-9 text-sm font-extrabold" style={{ color }}>
        {label}
      </Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        className="flex-1"
        contentContainerClassName="gap-1.5"
      >
        {weeks.map((w) => {
          const selected = w === value;
          const off = w === disabledWeek;
          return (
            <Pressable
              key={w}
              onPress={() => onChange(w)}
              onLayout={(e) => {
                chipX.current[w] = e.nativeEvent.layout.x;
              }}
              disabled={off}
              style={{
                opacity: off ? 0.35 : 1,
                ...(selected ? { backgroundColor: color, borderColor: color } : null),
              }}
              className="min-w-[44px] items-center rounded-full border border-line bg-white px-2.5 py-1.5"
            >
              <Text className={`text-sm font-bold ${selected ? "text-white" : "text-ink-soft"}`}>
                {w}주
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// 점수 상자의 한 줄: 왼쪽 이름, 오른쪽 값. 모든 줄이 같은 글자 크기·높이라 두 모드에서 상자가 똑같다.
function ScoreRow({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View className="h-7 flex-row items-center justify-between">
      <Text className="text-base font-semibold" style={{ color }}>
        {label}
      </Text>
      <Text className="text-base font-extrabold" style={{ color }}>
        {value}
      </Text>
    </View>
  );
}

const score = (v: number | null) => (v === null ? "-" : `${v}점`);

// 유형 한 칸. 주차 비교 모드는 [기준 주차 · 비교 주차 · 변화(기준 − 비교)], 한 주만 모드는
// [기준 주차 · 1차 시험 · 2차 시험] 세 줄이라 상자 크기가 바뀌지 않는다.
function ScoreBox({
  kind,
  mode,
  week,
  compareWeek,
  current,
  previous,
  first,
  final,
  onPress,
}: {
  kind: TestKind;
  mode: Mode;
  week: number;
  compareWeek: number | null;
  current: number | null;
  previous: number | null;
  // 기준 주차 이 유형 시험들의 1차·2차 시험 점수(여러 개면 가장 높은 점수).
  first: number | null;
  final: number | null;
  onPress: () => void;
}) {
  const palette = categoryColors[kind];
  const delta = current !== null && previous !== null ? current - previous : null;
  const change =
    delta === null
      ? { text: "-", color: colors.inkMuted }
      : delta > 0
        ? { text: `▲ ${delta}점`, color: CURRENT_COLOR }
        : delta < 0
          ? { text: `▼ ${-delta}점`, color: PREVIOUS_COLOR }
          : { text: "변동 없음", color: colors.inkSoft };

  return (
    <Pressable
      onPress={onPress}
      style={{ borderColor: palette.border }}
      className="rounded-3xl border bg-white px-5 py-4 active:opacity-80"
    >
      <View className="mb-2 flex-row items-center justify-between">
        <KindTag kind={kind} />
        <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
      </View>

      <ScoreRow label={`${week}주차`} value={score(current)} color={CURRENT_COLOR} />
      {mode === "compare" ? (
        <>
          <ScoreRow label={`${compareWeek}주차`} value={score(previous)} color={PREVIOUS_COLOR} />
          <ScoreRow label="변화" value={change.text} color={change.color} />
        </>
      ) : (
        <>
          <ScoreRow label="1차 시험" value={score(first)} color={colors.inkSoft} />
          <ScoreRow label="2차 시험" value={score(final)} color={colors.inkSoft} />
        </>
      )}
    </Pressable>
  );
}

// 학습 결과. 맨 위에서 보는 방식을 고른다.
//  - 밸런스: 다섯 유형 점수를 오각형 그래프로, 아래로 내리면 유형별 점수 상자.
//    그래프 카드 안에서 "주차 비교"(고른 두 주차를 겹쳐 보기)와 "한 주만"을 고르고,
//    기준·비교 주차를 칩으로 직접 고른다(처음엔 이번 주차와 그 바로 앞 주차).
//    상자를 누르면 그 유형의 유형별 보기로 넘어간다.
//  - 유형별 점수: 유형을 고르면 그 유형의 주차별 성적 흐름(꺾은선)과 주차별 시험 결과.
export default function ResultsScreen() {
  const [courses, setCourses] = useState<CourseResults[]>([]);
  const [courseKey, setCourseKey] = useState<string | null>(null);
  const [view, setView] = useState<View_>("radar");
  const [mode, setMode] = useState<Mode>("compare");
  // 사용자가 고른 기준·비교 주차(null이면 기본값: 이번 주차, 그 바로 앞 주차).
  const [weekSel, setWeekSel] = useState<number | null>(null);
  const [compareSel, setCompareSel] = useState<number | null>(null);
  const [kind, setKind] = useState<TestKind>(KINDS[0]);
  const scrollRef = useRef<ScrollView>(null);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    setCourses(await fetchCourseResults().catch(() => []));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  // 강좌 선택(첫 강좌가 기본).
  const course = useMemo(
    () => courses.find((c) => c.key === courseKey) ?? courses[0] ?? null,
    [courses, courseKey],
  );

  // 고를 수 있는 주차는 1주차부터 이번 주차까지. 기준 주차(진한 선)와 비교 주차(점선)의 유형별 점수는
  // 그 주차에 끝낸 같은 유형 시험들의 점수 중 가장 높은 점수다.
  const maxWeek = course ? defaultWeek(course) : 1;
  const weeks = useMemo(() => Array.from({ length: maxWeek }, (_, i) => i + 1), [maxWeek]);
  const week = weekSel !== null && weekSel >= 1 && weekSel <= maxWeek ? weekSel : maxWeek;
  const compareWeek: number | null =
    compareSel !== null && compareSel >= 1 && compareSel <= maxWeek && compareSel !== week
      ? compareSel
      : week > 1
        ? week - 1
        : week + 1 <= maxWeek
          ? week + 1
          : null;
  const hasPrevious = compareWeek !== null;
  const effectiveMode: Mode = hasPrevious ? mode : "current";
  const scores = useMemo(() => {
    if (!course) return null;
    return KINDS.map((kind) => {
      const trend = trendOf(course, kind);
      const tests = course.tests.filter(
        (t) => t.kind === kind && t.week === week && t.score !== null,
      );
      const best = (values: (number | null)[]) => {
        const nums = values.filter((v): v is number => v !== null);
        return nums.length === 0 ? null : Math.round(Math.max(...nums));
      };
      return {
        kind,
        current: trend[week - 1]?.score ?? null,
        previous: compareWeek !== null ? (trend[compareWeek - 1]?.score ?? null) : null,
        first: best(tests.map((t) => t.firstScore)),
        final: best(tests.map((t) => t.finalScore)),
      };
    });
  }, [course, week, compareWeek]);

  if (loading) {
    return (
      <View className="flex-1 bg-blush">
        <ScreenHeader title="학습 결과" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      </View>
    );
  }

  // 강좌 고르기와 보는 방식 고르기는 두 화면(밸런스·유형별 점수)에 똑같이 놓인다.
  const header = course ? (
    <>
      {courses.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-5">
          <View className="flex-row gap-2">
            {courses.map((c) => (
              <Chip
                key={c.key}
                label={c.label}
                selected={c.key === course.key}
                onPress={() => {
                  setCourseKey(c.key);
                  setWeekSel(null);
                  setCompareSel(null);
                }}
              />
            ))}
          </View>
        </ScrollView>
      )}

      <View className={courses.length > 1 ? "mt-4" : "mt-6"}>
        <Segmented
          size="lg"
          options={[
            ["radar", "밸런스"],
            ["kind", "유형별 점수"],
          ] as const}
          value={view}
          onChange={setView}
        />
      </View>
    </>
  ) : null;

  const compare = effectiveMode === "compare";

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title="학습 결과" />
      <ScrollView
        ref={scrollRef}
        onLayout={(e) => setViewportHeight(e.nativeEvent.layout.height)}
        contentContainerClassName="px-6 pb-8"
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand}
          />
        }
      >
        {!course || !scores ? (
          <EmptyState
            icon="stats-chart-outline"
            title="아직 학습 기록이 없어요"
            description={"수강 중인 강좌의\n주차별 결과가 여기에 쌓여요"}
          />
        ) : (
          <>
            {view === "radar" ? (
              <>
                {/* 첫 화면에는 그래프만 보이도록 이 부분이 화면 높이를 채운다. */}
                <View style={{ minHeight: viewportHeight }} className="pb-4">
                  {header}

                  <View className="mt-4 flex-1 rounded-3xl border border-line bg-white px-4 pb-5 pt-3 shadow-sm shadow-brand/20">
                    <Segmented
                      size="sm"
                      options={[
                        ["compare", "주차 비교"],
                        ["current", "한 주만"],
                      ] as const}
                      value={effectiveMode}
                      onChange={setMode}
                      disabled={(key) => key === "compare" && !hasPrevious}
                    />
                    <View className="mt-3 gap-2">
                      <WeekPicker
                        label={compare ? "기준" : "주차"}
                        weeks={weeks}
                        value={week}
                        color={CURRENT_COLOR}
                        onChange={setWeekSel}
                      />
                      {/* "한 주만"에서도 비교 줄 자리를 비워 두어(안 보이게) 그래프 위치가 그대로이다. */}
                      <View
                        style={{ opacity: compare && compareWeek !== null ? 1 : 0 }}
                        pointerEvents={compare && compareWeek !== null ? "auto" : "none"}
                        accessibilityElementsHidden={!compare}
                        importantForAccessibility={compare ? "auto" : "no-hide-descendants"}
                      >
                        <WeekPicker
                          label="비교"
                          weeks={weeks}
                          value={compareWeek ?? week}
                          disabledWeek={week}
                          color={PREVIOUS_COLOR}
                          onChange={setCompareSel}
                        />
                      </View>
                    </View>
                    <View className="flex-1 justify-center pt-4">
                      {/* 카드 안쪽 여백만큼 옆으로 넓혀 그래프를 더 크게 그린다. */}
                      <View className="-mx-3">
                        <RadarChart
                          labels={KINDS.map((k) => KIND_TITLES[k])}
                          series={[
                            ...(compare
                              ? [
                                  {
                                    key: "previous",
                                    values: scores.map((s) => s.previous),
                                    color: PREVIOUS_COLOR,
                                    fillOpacity: 0.1,
                                    dashed: true,
                                  },
                                ]
                              : []),
                            {
                              key: "current",
                              values: scores.map((s) => s.current),
                              color: CURRENT_COLOR,
                              fillOpacity: compare ? 0.22 : 0.28,
                            },
                          ]}
                        />
                      </View>


                      <View className="mt-2 flex-row items-center justify-center gap-5">
                        <View className="flex-row items-center gap-1.5">
                          <View className="h-1 w-5 rounded-full" style={{ backgroundColor: CURRENT_COLOR }} />
                          <Text className="text-sm font-semibold text-ink">{week}주차</Text>
                        </View>
                        {compare && compareWeek !== null && (
                          <View className="flex-row items-center gap-1.5">
                            <View
                              className="h-0 w-5 border-t-2 border-dashed"
                              style={{ borderColor: PREVIOUS_COLOR }}
                            />
                            <Text className="text-sm font-semibold text-ink-soft">{compareWeek}주차</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>

                  <View className="mt-4 flex-row items-center justify-center gap-1">
                    <Text className="text-sm text-ink-soft">유형별 점수 자세히 보기</Text>
                    <Ionicons name="chevron-down" size={16} color={colors.inkSoft} />
                  </View>
                </View>

                <View className="gap-3">
                  {scores.map((s) => (
                    <ScoreBox
                      key={s.kind}
                      kind={s.kind}
                      mode={effectiveMode}
                      week={week}
                      compareWeek={compareWeek}
                      current={s.current}
                      previous={s.previous}
                      first={s.first}
                  final={s.final}
                      onPress={() => {
                        setKind(s.kind);
                        setView("kind");
                        scrollRef.current?.scrollTo({ y: 0, animated: false });
                      }}
                    />
                  ))}
                </View>
              </>
            ) : (
              <>
                {header}
                <View className="mt-4">
                  <KindPicker value={kind} onChange={setKind} />
                </View>
                <View className="mt-4">
                  <KindResults key={`${course.key}:${kind}`} course={course} kind={kind} />
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
