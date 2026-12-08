import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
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
const MIN_CELL_WIDTH = 260;
const MAX_COLUMNS = 2;
const SIDE_PADDING = 16;
// 표의 선 색. 칸 사이는 가는 선, 왼쪽 열과 오른쪽 열 사이는 굵은 선.
const GRID = "#f0d3dd";

// 단어장 보기: 번호 · 단어 · 뜻을 표처럼 늘어놓는다. 화면 너비와 확대 정도에 맞춰 열 수를 정하고
// (휴대폰은 1열, 넓은 화면은 2열), 한 쪽(열 수 × 30개)씩 나눠 좌우로 넘겨 본다.
// 쪽은 표를 좌우로 밀거나 위쪽 범위 옆의 ‹ › 로 넘긴다.
export default function VocabWordbook({ setId }: { setId: string }) {
  const { width } = useWindowDimensions();
  const [words, setWords] = useState<WordbookWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM);
  const [pageIndex, setPageIndex] = useState(0);
  // 좌우로 넘기는 영역의 크기. 쪽마다 이 크기를 주어야 쪽 안에서 위아래로 스크롤된다.
  const [pager, setPager] = useState({ width: 0, height: 0 });
  const pagerWidth = pager.width;
  const pagerRef = useRef<ScrollView>(null);
  // 지금 쪽의 첫 단어 위치. 확대 정도가 바뀌어 한 쪽의 크기가 달라져도 이 단어가 든 쪽을 보여 준다.
  const anchor = useRef(0);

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
  const total = words.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(pageIndex, pageCount - 1);
  const pageStart = page * pageSize;
  const pageEnd = Math.min(total, pageStart + pageSize);
  const digits = Math.max(2, String(total).length);
  const pad = (n: number) => String(n).padStart(digits, "0");
  const hasPrev = page > 0;
  const hasNext = page < pageCount - 1;

  const fontWord = 15 * zoom;
  const fontMeaning = 14 * zoom;
  const fontNo = 12 * zoom;
  // 줄 높이는 고정이다. 값은 한 줄로만 쓰고, 칸보다 길면 글자를 줄이고(앱) 그래도 넘치면 말줄임.
  const rowHeight = 34 * zoom;
  // 번호 칸: 제목 "번호"와 가장 긴 번호 중 넓은 쪽 + 좌우 여백.
  const noWidth = fontNo * Math.max(2.3, digits * 0.7) + 16;
  const oneLine = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

  // 한 쪽의 크기가 바뀌면(확대/축소로 열 수가 바뀜) 보던 단어가 든 쪽으로 옮긴다.
  useEffect(() => {
    const next = Math.floor(anchor.current / pageSize);
    setPageIndex(next);
    if (pagerWidth > 0) pagerRef.current?.scrollTo({ x: next * pagerWidth, animated: false });
  }, [pageSize, pagerWidth]);

  const showPage = (next: number) => {
    setPageIndex(next);
    anchor.current = next * pageSize;
  };
  const goToPage = (next: number) => {
    showPage(next);
    pagerRef.current?.scrollTo({ x: next * pagerWidth, animated: true });
  };
  // 표를 좌우로 밀면 가장 가까운 쪽으로 맞춰지고(pagingEnabled), 위쪽 범위도 그 쪽으로 바뀐다.
  const onPagerScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pagerWidth <= 0) return;
    const next = Math.round(event.nativeEvent.contentOffset.x / pagerWidth);
    if (next !== page && next >= 0 && next < pageCount) showPage(next);
  };

  // 한 칸(번호 · 단어 · 뜻). 제목 줄과 단어 줄이 같은 칸을 써서 위치가 정확히 맞는다.
  const cellStyle = (part: "no" | "word" | "meaning", column: number) => ({
    ...(part === "no" ? { width: noWidth } : { flex: part === "word" ? 1 : 1.2 }),
    borderLeftWidth: part === "no" ? (column === 0 ? 0 : 2) : 1,
    borderColor: GRID,
  });
  const CELL = "h-full justify-center px-2";

  // 한 쪽의 표. 한 줄에 열 수만큼 단어가 들어가고, 왼쪽 열이 먼저 위에서 아래로 채워진다.
  const renderTable = (start: number) => {
    const pageWords = words.slice(start, start + pageSize);
    const rowCount = Math.ceil(pageWords.length / columns);
    return (
      <View className="overflow-hidden rounded-2xl bg-white" style={{ borderWidth: 1, borderColor: GRID }}>
        <View className="flex-row bg-blush" style={{ height: rowHeight }}>
          {Array.from({ length: columns }, (_, c) => (
            <View key={c} className="flex-1 flex-row">
              <View className={`${CELL} items-center`} style={cellStyle("no", c)}>
                <Text {...oneLine} className="font-semibold text-ink-soft" style={{ fontSize: fontNo }}>
                  번호
                </Text>
              </View>
              <View className={CELL} style={cellStyle("word", c)}>
                <Text {...oneLine} className="font-semibold text-ink-soft" style={{ fontSize: fontNo }}>
                  단어
                </Text>
              </View>
              <View className={CELL} style={cellStyle("meaning", c)}>
                <Text {...oneLine} className="font-semibold text-ink-soft" style={{ fontSize: fontNo }}>
                  뜻
                </Text>
              </View>
            </View>
          ))}
        </View>

        {Array.from({ length: rowCount }, (_, r) => (
          <View
            key={r}
            className="flex-row"
            style={{ height: rowHeight, borderTopWidth: 1, borderColor: GRID }}
          >
            {Array.from({ length: columns }, (_, c) => {
              const i = c * rowCount + r;
              const word = pageWords[i];
              return (
                <View key={c} className="flex-1 flex-row">
                  <View className={`${CELL} items-center`} style={cellStyle("no", c)}>
                    {word && (
                      <Text {...oneLine} className="text-ink-soft" style={{ fontSize: fontNo }}>
                        {pad(start + i + 1)}
                      </Text>
                    )}
                  </View>
                  <View className={CELL} style={cellStyle("word", c)}>
                    {word && (
                      <Text {...oneLine} className="font-bold text-ink" style={{ fontSize: fontWord }}>
                        {word.word}
                      </Text>
                    )}
                  </View>
                  <View className={CELL} style={cellStyle("meaning", c)}>
                    {word && (
                      <Text {...oneLine} className="text-ink" style={{ fontSize: fontMeaning }}>
                        {word.meaning}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    );
  };

  return (
    <View className="flex-1">
      {/* 위: 지금 쪽의 범위(쪽이 여럿이면 화살표로 넘긴다), 오른쪽: 축소 · 배율 · 확대. */}
      <View className="flex-row items-center gap-2 px-4 pb-3 pt-4">
        <View className="h-11 flex-1 flex-row items-center justify-center rounded-full bg-white">
          {pageCount > 1 && (
            <Pressable
              onPress={() => goToPage(page - 1)}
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
          {pageCount > 1 && (
            <Pressable
              onPress={() => goToPage(page + 1)}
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
        // 쪽마다 화면 너비 한 칸. 지금 쪽과 양옆 쪽만 그린다(단어가 많아도 가볍게).
        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onLayout={(event) => {
            const { width: w, height: h } = event.nativeEvent.layout;
            setPager((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
          }}
          onScroll={onPagerScroll}
          scrollEventThrottle={16}
          className="flex-1"
        >
          {pagerWidth > 0 &&
            Array.from({ length: pageCount }, (_, p) => (
              <View key={p} style={{ width: pagerWidth, height: pager.height }}>
                {Math.abs(p - page) <= 1 && (
                  <ScrollView className="flex-1" contentContainerClassName="px-4 pb-10">
                    {renderTable(p * pageSize)}
                  </ScrollView>
                )}
              </View>
            ))}
        </ScrollView>
      )}
    </View>
  );
}
