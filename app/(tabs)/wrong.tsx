import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "../../components/AppText";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../../lib/supabase";
import { KINDS } from "../../lib/study";
import { currentWeekOf, fetchWeeklyCourses, type TestKind } from "../../lib/weekly";
import { colors } from "../../lib/theme";
import { listWrongNotes } from "../../lib/wrongNotes";
import { listWrongAnswers, NO_WEEK, type WrongAnswerKind } from "../../lib/wrongAnswers";
import ScreenHeader from "../../components/ScreenHeader";
import KindCard from "../../components/KindCard";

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
      <Text className={`text-sm font-bold ${selected ? "text-white" : "text-ink-soft"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

// 유형별로 오답이 있는 주차 목록. 주차가 없는 오답은 NO_WEEK로 센다.
type WeekLists = Partial<Record<TestKind, (number | null)[]>>;

// 오답 허브: 학습 화면처럼 유형 카드를 놓고, 위의 주차 칩으로 어느 주차의 오답을 볼지 고른다.
// 유형을 누르면 그 유형·주차의 오답 화면(app/wrong/[kind]?week=N)으로 간다.
export default function WrongAnswersScreen() {
  const [weekLists, setWeekLists] = useState<WeekLists>({});
  const [currentWeek, setCurrentWeek] = useState<number | null>(null);
  // 보고 있는 주차(기본은 이번 주차). NO_WEEK(0)은 주차 미지정.
  const [week, setWeek] = useState<number | null>(null);
  const weekInitialized = useRef(false);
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
    const weeksOf = async (kind: TestKind): Promise<(number | null)[] | null> => {
      try {
        if (kind === "vocab") {
          return (await listWrongNotes()).filter((n) => n.status === "active").map((n) => n.week);
        }
        return (await listWrongAnswers(kind as WrongAnswerKind)).map((row) => row.week);
      } catch {
        return null;
      }
    };
    const [results, courses] = await Promise.all([
      Promise.all(KINDS.map(weeksOf)),
      fetchWeeklyCourses().catch(() => []),
    ]);
    const next: WeekLists = {};
    KINDS.forEach((kind, i) => {
      const list = results[i];
      if (list !== null) next[kind] = list;
    });
    setWeekLists(next);
    setCurrentWeek(currentWeekOf(courses));
  }, []);

  // 오답 화면에서 돌아올 때마다 개수를 다시 불러온다.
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

  const allWeeks = useMemo(() => Object.values(weekLists).flat(), [weekLists]);

  // 학습 결과처럼 1주차부터 가장 늦은 주차까지 칩을 보여 준다(오답이 없는 주차도 포함).
  const weekChips = useMemo(() => {
    const last = Math.max(currentWeek ?? 0, ...allWeeks.map((w) => w ?? 0));
    return Array.from({ length: last }, (_, i) => i + 1);
  }, [allWeeks, currentWeek]);
  const hasNoWeek = allWeeks.some((w) => w === null);

  // 처음 열 때만 이번 주차를 기본으로 고른다(이후엔 사용자가 고른 칩을 유지). 이번 주차에 오답이 없으면
  // 오답이 있는 가장 최근 주차로 시작해서, 빈 화면이 먼저 뜨지 않게 한다.
  useEffect(() => {
    if (loading || weekInitialized.current) return;
    weekInitialized.current = true;
    const withWeek = allWeeks.filter((w): w is number => w !== null);
    const latest = withWeek.length > 0 ? Math.max(...withWeek) : null;
    setWeek(
      currentWeek !== null && (withWeek.includes(currentWeek) || latest === null)
        ? currentWeek
        : (latest ?? currentWeek ?? 1),
    );
  }, [loading, allWeeks, currentWeek]);
  const selectedWeek = week ?? currentWeek ?? 1;

  const subtitleOf = (kind: TestKind) => {
    const list = weekLists[kind];
    if (list === undefined) return "오답을 확인해요";
    const n = list.filter((w) => (w ?? NO_WEEK) === selectedWeek).length;
    return n > 0 ? `오답 ${n}개` : "오답이 없어요";
  };

  if (loading) {
    return (
      <View className="flex-1 bg-blush">
        <ScreenHeader title="오답" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title="오답" />
      <ScrollView
        contentContainerClassName="px-6 pb-6"
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
        }
      >
        {/* 학습 화면의 안내 줄 자리(h-10)에 주차 칩을 둬서 아래 카드 위치가 같다. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-6 h-10 flex-grow-0"
          contentContainerStyle={{ alignItems: "center" }}
        >
          <View className="flex-row gap-2">
            {weekChips.map((w) => (
              <Chip
                key={w}
                label={`${w}주차`}
                selected={selectedWeek === w}
                onPress={() => setWeek(w)}
              />
            ))}
            {hasNoWeek && (
              <Chip
                label="주차 미지정"
                selected={selectedWeek === NO_WEEK}
                onPress={() => setWeek(NO_WEEK)}
              />
            )}
          </View>
        </ScrollView>

        {/* 유형을 세로로 놓고, 남는 화면 높이를 똑같이 나눈다. */}
        <View className="mt-4 flex-1 gap-4">
          {KINDS.map((kind) => (
            <KindCard
              key={kind}
              kind={kind}
              subtitle={subtitleOf(kind)}
              onPress={() => router.push(`/wrong/${kind}?week=${selectedWeek}`)}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
