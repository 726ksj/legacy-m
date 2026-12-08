import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./AppText";
import { supabase } from "../lib/supabase";
import { colors } from "../lib/theme";

interface WordbookWord {
  id: string;
  word: string;
  meaning: string;
}

// 확대/축소 단계(100% = 기본 글자 크기).
const ZOOM_STEPS = [0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.5] as const;
const DEFAULT_ZOOM = ZOOM_STEPS.indexOf(1);
// 한 열에 들어가는 단어 수. 한 쪽 = 열 수 × 이만큼.
const ROWS_PER_COLUMN = 30;
// 한 칸(번호·단어·뜻)이 차지할 최소 너비(100% 기준). 화면 너비를 이것으로 나눠 열 수를 정한다.
const MIN_CELL_WIDTH = 220;
const MAX_COLUMNS = 2;
const SIDE_PADDING = 16;

// 단어장 보기: 번호 · 단어 · 뜻을 표처럼 늘어놓는다. 화면 너비와 확대 정도에 맞춰
// 여러 열로 나누고(작게 보면 열이 늘고, 크게 보면 줄어든다), 한 쪽에 다 안 들어가면 쪽을 넘긴다.
export default function VocabWordbook({ setId }: { setId: string }) {
  const { width } = useWindowDimensions();
  const [words, setWords] = useState<WordbookWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM);
  // 지금 보고 있는 쪽의 첫 단어 위치. 확대 정도가 바뀌어도 이 단어가 든 쪽을 보여 준다.
  const [firstIndex, setFirstIndex] = useState(0);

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
      .select("id, word, meaning")
      .eq("vocab_set_id", setId)
      .order("sort_order", { ascending: true })
      .returns<WordbookWord[]>();
    if (wordsError) {
      setError("단어를 불러오지 못했어요.");
      return;
    }
    setWords(data ?? []);
  }, [setId]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const zoom = ZOOM_STEPS[zoomIndex];
  const usable = Math.min(width, 900) - SIDE_PADDING * 2;
  const columns = Math.max(1, Math.min(MAX_COLUMNS, Math.floor(usable / (MIN_CELL_WIDTH * zoom))));
  const pageSize = columns * ROWS_PER_COLUMN;
  const pageStart = Math.floor(firstIndex / pageSize) * pageSize;
  const pageWords = words.slice(pageStart, pageStart + pageSize);
  const rowCount = Math.ceil(pageWords.length / columns);
  const total = words.length;
  const digits = Math.max(2, String(total).length);
  const pad = (n: number) => String(n).padStart(digits, "0");
  const pageEnd = pageStart + pageWords.length;
  const hasPrev = pageStart > 0;
  const hasNext = pageEnd < total;

  const fontWord = 15 * zoom;
  const fontMeaning = 14 * zoom;
  const fontNo = 12 * zoom;
  // 줄 높이는 고정이다. 값은 한 줄로만 쓰고, 칸보다 길면 글자를 줄이고(앱) 그래도 넘치면 말줄임.
  const rowHeight = 34 * zoom;
  const noWidth = fontNo * (digits * 0.7 + 1.2);
  const oneLine = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

  return (
    <View className="flex-1">
      {/* 위: 지금 쪽의 범위(쪽이 여럿이면 화살표로 넘긴다), 오른쪽: 축소 · 배율 · 확대. */}
      <View className="flex-row items-center gap-2 px-4 pb-3 pt-4">
        <View className="h-11 flex-1 flex-row items-center justify-center rounded-full bg-white">
          {(hasPrev || hasNext) && (
            <Pressable
              onPress={() => setFirstIndex(Math.max(0, pageStart - pageSize))}
              disabled={!hasPrev}
              hitSlop={8}
              className="px-2"
              style={{ opacity: hasPrev ? 1 : 0.3 }}
            >
              <Ionicons name="chevron-back" size={18} color={colors.inkSoft} />
            </Pressable>
          )}
          <Text className="text-base font-bold text-ink-soft" numberOfLines={1}>
            {total === 0 ? "0개" : `${pad(pageStart + 1)}-${pad(pageEnd)} / ${total}개`}
          </Text>
          {(hasPrev || hasNext) && (
            <Pressable
              onPress={() => setFirstIndex(pageEnd)}
              disabled={!hasNext}
              hitSlop={8}
              className="px-2"
              style={{ opacity: hasNext ? 1 : 0.3 }}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={() => setZoomIndex((i) => Math.max(0, i - 1))}
          disabled={zoomIndex === 0}
          className="h-11 w-11 items-center justify-center rounded-full bg-white"
          style={{ opacity: zoomIndex === 0 ? 0.4 : 1 }}
        >
          <Ionicons name="remove" size={22} color={colors.ink} />
        </Pressable>
        <View className="h-11 w-[68px] items-center justify-center rounded-full bg-white">
          <Text className="text-base font-bold text-ink">{Math.round(zoom * 100)}%</Text>
        </View>
        <Pressable
          onPress={() => setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
          disabled={zoomIndex === ZOOM_STEPS.length - 1}
          className="h-11 w-11 items-center justify-center rounded-full bg-white"
          style={{ opacity: zoomIndex === ZOOM_STEPS.length - 1 ? 0.4 : 1 }}
        >
          <Ionicons name="add" size={22} color={colors.ink} />
        </Pressable>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : error || total === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-base font-semibold text-ink-soft">
            {error ?? "등록된 단어가 없어요."}
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerClassName="px-4 pb-10">
          <View className="rounded-2xl bg-white px-2 pb-2 pt-3">
            {/* 열 제목 */}
            <View className="flex-row">
              {Array.from({ length: columns }, (_, c) => (
                <View key={c} className="flex-1 flex-row px-1.5 pb-2">
                  <Text {...oneLine} className="text-ink-soft" style={{ fontSize: fontNo, width: noWidth }}>
                    번호
                  </Text>
                  <Text {...oneLine} className="flex-1 text-ink-soft" style={{ fontSize: fontNo }}>
                    단어
                  </Text>
                  <Text {...oneLine} className="flex-[1.2] text-ink-soft" style={{ fontSize: fontNo }}>
                    뜻
                  </Text>
                </View>
              ))}
            </View>

            {/* 한 줄에 열 수만큼 단어가 들어간다. 왼쪽 열이 먼저 위에서 아래로 채워진다. */}
            {Array.from({ length: rowCount }, (_, r) => (
              <View key={r} className="flex-row">
                {Array.from({ length: columns }, (_, c) => {
                  const i = c * rowCount + r;
                  const word = pageWords[i];
                  return (
                    <View
                      key={c}
                      className="flex-1 flex-row items-center border-t border-line px-1.5"
                      style={{ height: rowHeight }}
                    >
                      {word && (
                        <>
                          <Text
                            {...oneLine}
                            className="text-ink-soft"
                            style={{ fontSize: fontNo, width: noWidth }}
                          >
                            {pad(pageStart + i + 1)}
                          </Text>
                          <Text
                            {...oneLine}
                            className="flex-1 pr-1.5 font-bold text-ink"
                            style={{ fontSize: fontWord }}
                          >
                            {word.word}
                          </Text>
                          <Text
                            {...oneLine}
                            className="flex-[1.2] text-ink"
                            style={{ fontSize: fontMeaning }}
                          >
                            {word.meaning}
                          </Text>
                        </>
                      )}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
