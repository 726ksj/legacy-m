import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "../../components/AppText";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { supabase } from "../../lib/supabase";
import { categoryColors, colors } from "../../lib/theme";
import {
  friendlyReviewError,
  listWrongNoteAnswers,
  listWrongNotes,
  type WrongNote,
  type WrongNoteAnswer,
} from "../../lib/wrongNotes";
import {
  listWrongAnswers,
  NO_WEEK,
  type WrongAnswerKind,
  type WrongAnswerMap,
} from "../../lib/wrongAnswers";
import { isTestKind, KIND_TITLES } from "../../lib/study";
import type { TestKind } from "../../lib/weekly";
import WrongAnswerCard, { Answers, WrongCardBox, type BoxSize } from "../../components/WrongAnswerCard";
import EmptyState from "../../components/EmptyState";
import ScreenHeader from "../../components/ScreenHeader";

// 단어 오답: 단어, 내가 고른 답(빨강), 정답(초록).
function NoteCard({
  note,
  answer,
  size,
}: {
  note: WrongNote;
  answer: WrongNoteAnswer | undefined;
  size: BoxSize;
}) {
  const timedOut = answer?.timed_out === true;
  return (
    <WrongCardBox {...size}>
      <Text className="text-xl font-extrabold text-ink">{note.word}</Text>
      {timedOut && (
        <View className="self-start rounded-full bg-red-100 px-2.5 py-0.5">
          <Text className="text-xs font-bold text-red-600">시간 초과</Text>
        </View>
      )}
      <Answers
        mine={answer?.selected_choice ?? null}
        correct={answer?.correct_choice ?? note.meaning}
      />
    </WrongCardBox>
  );
}

// 화면에 그릴 오답 한 줄(유형과 상관없이 같은 모양으로 맞춘 것).
interface Entry {
  key: string;
  setId: string;
  setTitle: string;
  week: number | null;
  // 박스를 그린다. 같은 화면의 박스를 같은 높이로 맞추려고 크기 값을 받는다.
  render: (size: BoxSize) => React.ReactNode;
}

// 유형 하나의 오답 화면: 오답 화면에서 고른 주차의 틀린 문제를 테스트(세트)별로 보여 준다.
export default function WrongKindScreen() {
  const { kind: kindParam, week: weekParam } = useLocalSearchParams<{ kind: string; week?: string }>();
  const kind: TestKind = isTestKind(kindParam) ? kindParam : "vocab";
  const week = Number.isFinite(Number(weekParam)) && weekParam !== undefined ? Number(weekParam) : NO_WEEK;

  const [notes, setNotes] = useState<WrongNote[]>([]);
  // 단어별로 내가 고른 답. 불러오지 못해도 단어 목록은 보여 준다.
  const [noteAnswers, setNoteAnswers] = useState<Map<string, WrongNoteAnswer>>(new Map());
  const [answers, setAnswers] = useState<WrongAnswerMap[WrongAnswerKind][]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
      if (kind === "vocab") {
        const [loaded, mine] = await Promise.all([
          listWrongNotes(),
          listWrongNoteAnswers().catch(() => [] as WrongNoteAnswer[]),
        ]);
        setNotes(loaded);
        setNoteAnswers(new Map(mine.map((a) => [a.word_id, a])));
      }
      else setAnswers(await listWrongAnswers(kind));
    } catch (e) {
      setError(friendlyReviewError(e));
    }
  }, [kind]);

  // 돌아올 때마다 오답 목록을 다시 불러온다.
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

  // 고른 주차의 오답을 같은 모양의 목록으로 맞춘다. 단어는 많이 틀린 단어가 위로, 나머지는 문제 번호 순.
  const entries = useMemo<Entry[]>(() => {
    const inWeek = (w: number | null) => (w ?? NO_WEEK) === week;
    if (kind === "vocab") {
      return notes
        .filter((n) => n.status === "active" && inWeek(n.week))
        .sort(
          (a, b) => b.wrong_count - a.wrong_count || b.last_wrong_at.localeCompare(a.last_wrong_at),
        )
        .map((note) => ({
          key: note.word_id,
          setId: note.vocab_set_id,
          setTitle: note.set_title,
          week: note.week,
          render: (size) => <NoteCard note={note} answer={noteAnswers.get(note.word_id)} size={size} />,
        }));
    }
    return answers
      .filter((row) => inWeek(row.week))
      .map((row) => ({
        key: row.attempt_id,
        setId: row.set_id,
        setTitle: row.set_title,
        week: row.week,
        render: (size) => <WrongAnswerCard kind={kind} item={row as never} {...size} />,
      }));
  }, [kind, week, notes, noteAnswers, answers]);

  // 오답 박스를 모두 가장 큰 박스의 높이에 맞춘다(문제마다 글이 길이가 달라도 크기가 같게).
  // 목록이 바뀌면 다시 잰다.
  const [boxHeight, setBoxHeight] = useState(0);
  useEffect(() => setBoxHeight(0), [entries]);
  const size: BoxSize = {
    minHeight: boxHeight || undefined,
    onHeight: (h) => setBoxHeight((prev) => (h > prev + 0.5 ? h : prev)),
  };

  // 테스트(세트)별로 묶어서 보여 준다. 처음 나온 순서를 유지한다.
  const sections = useMemo(() => {
    const map = new Map<string, { title: string; week: number | null; entries: Entry[] }>();
    for (const entry of entries) {
      const section = map.get(entry.setId) ?? { title: entry.setTitle, week: entry.week, entries: [] };
      section.entries.push(entry);
      map.set(entry.setId, section);
    }
    return [...map.entries()];
  }, [entries]);

  const palette = categoryColors[kind];
  const title = `${KIND_TITLES[kind]} 오답 ${week === NO_WEEK ? "주차 미지정" : `${week}주차`}`;

  if (loading) {
    return (
      <View className="flex-1 bg-blush">
        <ScreenHeader title={title} back />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title={title} back />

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

        <View className="mt-6 gap-5">
          {error ? null : entries.length === 0 ? (
            <EmptyState
              icon="checkmark-circle-outline"
              title="이 주차는 오답이 없어요"
              description={"다른 주차를 선택해 보세요"}
            />
          ) : (
            sections.map(([setId, section]) => (
              <View key={setId} className="gap-3">
                <View className="flex-row items-center gap-2">
                  <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: palette.accent }}>
                    <Text className="text-sm font-bold" style={{ color: palette.fg }}>
                      {kind === "vocab" ? "단어" : KIND_TITLES[kind]}
                    </Text>
                  </View>
                  <Text className="flex-1 text-base font-bold text-ink-soft">
                    {section.week ? `${section.week}주차 · ` : ""}
                    {section.title}
                  </Text>
                  <Text className="text-sm font-bold text-ink-soft">{section.entries.length}개</Text>
                </View>
                {section.entries.map((entry) => (
                  <View key={entry.key}>{entry.render(size)}</View>
                ))}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}
