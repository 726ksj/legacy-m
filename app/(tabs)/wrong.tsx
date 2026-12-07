import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "../../components/AppText";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../../lib/supabase";
import { categoryColors, colors } from "../../lib/theme";
import {
  friendlyReviewError,
  listWrongNotes,
  MAX_REVIEW_QUESTIONS,
  startReviewSession,
  type WrongNote,
} from "../../lib/wrongNotes";
import { currentWeekOf, fetchWeeklyCourses } from "../../lib/weekly";
import EmptyState from "../../components/EmptyState";
import ScreenHeader from "../../components/ScreenHeader";

// 주차가 지정되지 않은 단어장의 오답을 모아 보는 값.
const NO_WEEK = 0;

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

function NoteCard({ note }: { note: WrongNote }) {
  return (
    <View className="rounded-3xl border border-line bg-white px-5 py-4 shadow-sm shadow-brand/20">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-xl font-extrabold text-ink">{note.word}</Text>
          <Text className="mt-0.5 text-base text-ink-soft">{note.meaning}</Text>
        </View>
        <View className="rounded-full bg-cream px-2.5 py-1">
          <Text className="text-sm font-bold text-berry">{note.wrong_count}번 틀림</Text>
        </View>
      </View>

      <Text className="mt-3 text-sm text-ink-soft">
        {note.week ? `${note.week}주차 · ` : ""}
        {note.set_title}
      </Text>
    </View>
  );
}

export default function WrongAnswersScreen() {
  const [notes, setNotes] = useState<WrongNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 보고 있는 주차(기본은 이번 주차). NO_WEEK(0)은 주차 미지정.
  const [week, setWeek] = useState<number | null>(null);
  const [currentWeek, setCurrentWeek] = useState<number | null>(null);
  const weekInitialized = useRef(false);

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
      const [loaded, courses] = await Promise.all([
        listWrongNotes(),
        fetchWeeklyCourses().catch(() => []),
      ]);
      setNotes(loaded);
      const now = currentWeekOf(courses);
      setCurrentWeek(now);
      // 처음 열 때만 이번 주차를 기본으로 고른다(이후엔 사용자가 고른 칩을 유지).
      // 이번 주차에 남은 오답이 없으면 남은 오답이 있는 가장 최근 주차로 시작해서, 빈 화면이 먼저 뜨지 않게 한다.
      if (!weekInitialized.current) {
        weekInitialized.current = true;
        const activeWeeks = loaded
          .filter((n) => n.status === "active" && n.week !== null)
          .map((n) => n.week as number);
        const latestActive = activeWeeks.length > 0 ? Math.max(...activeWeeks) : null;
        setWeek(
          now !== null && (activeWeeks.includes(now) || latestActive === null)
            ? now
            : (latestActive ?? now ?? 1),
        );
      }
    } catch (e) {
      setError(friendlyReviewError(e));
    }
  }, []);

  // 풀이를 마치고 돌아올 때마다 오답 목록을 다시 불러온다.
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

  // 서버가 목록에서 뺀 단어(status가 active가 아닌 것)는 보여 주지 않는다.
  const active = useMemo(() => notes.filter((n) => n.status === "active"), [notes]);

  // 학습 결과처럼 1주차부터 가장 늦은 주차까지 칩을 보여 준다(오답이 없는 주차도 포함).
  const weeks = useMemo(() => {
    const last = Math.max(currentWeek ?? 0, ...active.map((n) => n.week ?? 0));
    return Array.from({ length: last }, (_, i) => i + 1);
  }, [active, currentWeek]);
  const hasNoWeek = active.some((n) => n.week === null);
  const selectedWeek = week ?? currentWeek ?? 1;

  const visible = useMemo(() => {
    // 많이 틀린 단어가 위로, 같으면 최근에 틀린 단어가 위로.
    return active
      .filter((n) => (n.week ?? NO_WEEK) === selectedWeek)
      .sort(
        (a, b) => b.wrong_count - a.wrong_count || b.last_wrong_at.localeCompare(a.last_wrong_at),
      );
  }, [selectedWeek, active]);

  // 주차 미지정 오답은 서버가 주차로 걸러 주지 못해서, 이 화면에서는 다시 풀기를 열지 않는다.
  const solvable =
    selectedWeek !== NO_WEEK ? Math.min(visible.length, MAX_REVIEW_QUESTIONS) : 0;

  // 테스트(단어장)별로 묶어서 보여 준다. 처음 나온 순서(정렬 결과)를 유지한다.
  const sections = useMemo(() => {
    const map = new Map<string, { title: string; week: number | null; notes: WrongNote[] }>();
    for (const note of visible) {
      const entry = map.get(note.vocab_set_id) ?? {
        title: note.set_title,
        week: note.week,
        notes: [],
      };
      entry.notes.push(note);
      map.set(note.vocab_set_id, entry);
    }
    return [...map.entries()];
  }, [visible]);

  const startReview = async () => {
    setStarting(true);
    setError(null);
    try {
      const sessionId = await startReviewSession(selectedWeek);
      router.push(`/review/${sessionId}`);
    } catch (e) {
      setError(friendlyReviewError(e));
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-blush">
        <ScreenHeader title="오답노트" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title="오답노트" />

      {active.length === 0 && !error ? (
        <EmptyState
          icon="alert-circle-outline"
          title="아직 오답이 없어요"
          description={"단어 테스트에서 틀린 단어가\n여기에 모여요"}
        />
      ) : (
        <>
          <ScrollView
            contentContainerClassName="px-6 pb-6"
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
            }
          >
            {error && (
              <View className="mt-4 rounded-xl bg-red-50 px-4 py-3">
                <Text className="text-base font-semibold text-red-500">{error}</Text>
              </View>
            )}

            {/* 학습 결과처럼 주차 칩만 둔다. 이번 주차가 처음에 선택돼 있다. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-6">
              <View className="flex-row gap-2">
                {weeks.map((w) => (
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

            <View className="mt-4 gap-5">
              {visible.length === 0 ? (
                <EmptyState
                  icon="checkmark-circle-outline"
                  title="이 주차는 오답이 없어요"
                  description={`다른 주차에 남은 오답이\n${active.length}개 있어요`}
                />
              ) : (
                sections.map(([setId, section]) => (
                  <View key={setId} className="gap-3">
                    <View className="flex-row items-center gap-2">
                      <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: categoryColors.vocab.accent }}>
                        <Text className="text-sm font-bold" style={{ color: categoryColors.vocab.fg }}>
                          단어
                        </Text>
                      </View>
                      <Text className="flex-1 text-base font-bold text-ink-soft">
                        {section.week ? `${section.week}주차 · ` : ""}
                        {section.title}
                      </Text>
                      <Text className="text-sm font-bold text-ink-soft">{section.notes.length}개</Text>
                    </View>
                    {section.notes.map((note) => (
                      <NoteCard key={note.word_id} note={note} />
                    ))}
                  </View>
                ))
              )}
            </View>
          </ScrollView>

          {solvable > 0 && (
            <View className="border-t border-line bg-white px-6 pb-3 pt-3">
              <Pressable
                onPress={startReview}
                disabled={starting}
                style={({ pressed }) => ({ opacity: pressed || starting ? 0.8 : 1 })}
                className="items-center rounded-2xl bg-brand py-4 shadow-md shadow-brand/40"
              >
                {starting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text className="text-lg font-bold text-white">
                    오답 다시 풀기 ({solvable}문제)
                  </Text>
                )}
              </Pressable>
            </View>
          )}
        </>
      )}
    </View>
  );
}
