import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./AppText";
import ScreenHeader from "./ScreenHeader";
import { supabase } from "../lib/supabase";
import { categoryColors, colors } from "../lib/theme";
import { memorizeMode } from "../lib/memorizeModes";
import {
  buildCards,
  fetchMemorizeItems,
  unitWords,
  type MemorizeBlock,
  type MemorizeCard,
  type TextKind,
} from "../lib/memorize";
import { fetchMyItemIds, setMyItem } from "../lib/myItems";
import { useMemorizeFinish } from "./useMemorizeFinish";

const BOX_PAD_Y = 14; // 칸 안쪽 위아래 여백(py-3.5)
const LABEL_H = 24; // 칸 이름 줄 높이
const MIN_BOX = 84; // 칸이 이보다 작아지지 않게 한다
const MIN_FONT = 14; // 글자를 줄여도 이 크기까지만 줄인다
const GAP = 10;
// 저장 버튼 색(암기 메뉴의 나만의 암기와 같은 계열).
const SAVE_COLOR = "#b7791f";
const BADGE_H = 28;
const CARD_PAD_Y = 12;
const CARD_PAD_X = 14;

// 카드 안의 남는 높이를 칸마다 나눈다. 세트 전체에서 가장 긴 글(weights)에 비례해 나누므로
// 같은 세트의 모든 카드에서 칸 크기가 같고, 글이 긴 칸이 더 큰 몫을 받는다.
function splitHeights(areaH: number, weights: number[]): number[] {
  const n = weights.length;
  const avail = areaH - CARD_PAD_Y * 2 - BADGE_H - n * GAP;
  if (avail <= 0) return weights.map(() => MIN_BOX);
  const w = weights.map((x) => x + 40);
  const total = w.reduce((a, b) => a + b, 0);
  let heights = w.map((x) => (avail * x) / total);
  // 너무 작아진 칸은 최소 높이로 올리고, 모자란 만큼을 큰 칸들에서 비례해 덜어 낸다.
  const small = heights.map((h) => h < MIN_BOX);
  if (small.some(Boolean)) {
    const fixed = small.filter(Boolean).length * MIN_BOX;
    const restW = w.filter((_, i) => !small[i]).reduce((a, b) => a + b, 0);
    heights = heights.map((h, i) =>
      small[i] ? MIN_BOX : Math.max(MIN_BOX, ((avail - fixed) * w[i]) / (restW || 1)),
    );
  }
  return heights.map((h) => Math.floor(h));
}

// 한 칸: 정해진 높이 안에 글을 넣는다. 넘치면 글자를 한 단계씩 줄여 맞추고(최소 MIN_FONT),
// 그래도 넘치면 칸 안에서 스크롤한다.
function FitBlock({
  block,
  height,
  fg,
}: {
  block: MemorizeBlock;
  height: number;
  fg: string;
}) {
  const base = block.emphasis ? 22 : 20;
  const [size, setSize] = useState(base);
  const room = Math.max(0, height - BOX_PAD_Y * 2 - LABEL_H);

  // 칸 높이가 바뀌면(화면 회전·크기 변경) 처음 크기에서 다시 맞춘다.
  useEffect(() => {
    setSize(base);
  }, [height, base]);

  return (
    <View
      className="rounded-2xl bg-white px-4"
      style={{ height, paddingVertical: BOX_PAD_Y }}
    >
      <Text className="text-sm font-bold" style={{ color: fg }}>
        {block.label}
      </Text>
      <ScrollView
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        style={{ height: room, marginTop: 4 }}
        onContentSizeChange={(_, contentH) => {
          // 넘치면 글자를 한 단계 줄인다. 최소 크기에서도 넘치면 칸 안에서 스크롤한다.
          if (contentH > room + 1 && size > MIN_FONT) setSize(size - 1);
        }}
      >
        <Text
          className={`text-ink ${block.emphasis ? "font-bold" : ""}`}
          style={{ fontSize: size, lineHeight: Math.round(size * 1.45) }}
        >
          {block.text}
        </Text>
      </ScrollView>
    </View>
  );
}

// 문장·문제 암기: 하나를 카드 한 장에 정답 순서대로 보여 주고 이전/다음으로 넘긴다.
// 카드 아래 버튼 한 번으로 "나만의 암기"에 저장하거나 뺀다. mine이면 저장한 것만 보여 준다.
// 카드 높이와 버튼 위치는 내용 길이와 관계없이 고정이다.
export default function TextMemorize({
  kind,
  setId,
  mine = false,
}: {
  kind: TextKind;
  setId: string;
  mine?: boolean;
}) {
  const palette = categoryColors[kind];
  const unit = unitWords(kind);
  const [data, setData] = useState<{ title: string; cards: MemorizeCard[] } | null>(null);
  // 저장해 둔 문장·문제 id.
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const profileId = useRef<string | null>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [areaH, setAreaH] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    profileId.current = session.user.id;
    try {
      const [set, ids] = await Promise.all([
        fetchMemorizeItems(kind, setId),
        // 저장 목록을 못 읽어도 보기는 할 수 있게 한다(나만의 암기는 읽어야 한다).
        mine ? fetchMyItemIds(setId) : fetchMyItemIds(setId).catch(() => new Set<string>()),
      ]);
      const cards = buildCards(kind, set.items);
      setSaved(ids);
      // 나만의 암기는 들어올 때 저장돼 있던 것만 보여 준다(빼도 화면에는 남아 되돌릴 수 있다).
      setData({ title: set.title, cards: mine ? cards.filter((c) => ids.has(c.key)) : cards });
    } catch {
      setError("암기 내용을 불러오지 못했어요.");
    }
  }, [kind, setId, mine]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  // data가 없을 때마다 새 빈 배열이 만들어지면 아래 useMemo가 매번 다시 계산되므로 값을 고정한다.
  const cards = useMemo(() => data?.cards ?? [], [data]);
  const card = cards[index];
  const isSaved = card ? saved.has(card.key) : false;

  const toggleSaved = async () => {
    if (!card || !profileId.current || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await setMyItem(profileId.current, kind, setId, card.key, !isSaved);
      setSaved((prev) => {
        const next = new Set(prev);
        if (isSaved) next.delete(card.key);
        else next.add(card.key);
        return next;
      });
    } catch {
      setSaveError("저장 상태를 바꾸지 못했어요. 잠시 후 다시 해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  // 칸마다 세트 전체에서 가장 긴 글의 길이(칸 높이 배분의 기준).
  const weights = useMemo(() => {
    const n = Math.max(0, ...cards.map((c) => c.blocks.length));
    return Array.from({ length: n }, (_, i) =>
      Math.max(0, ...cards.map((c) => c.blocks[i]?.text.length ?? 0)),
    );
  }, [cards]);
  const heights = useMemo(() => splitHeights(areaH, weights), [areaH, weights]);
  const isFirst = index === 0;
  const isLast = index === cards.length - 1;
  // 전체 보기의 마지막 카드에서 완료하면 시험을 볼지 묻는다(예: 시험 화면, 아니오: 학습 목록).
  const { finish, finishPrompt } = useMemorizeFinish(kind, setId);

  return (
    <View className="flex-1 bg-blush">
      {finishPrompt}
      <ScreenHeader
        title={memorizeMode(kind, mine ? "mine" : "wordbook")!.title}
        back
        right={
          cards.length > 0 ? (
            <View className="min-w-[72px] items-center rounded-full bg-white/25 px-2.5 py-1">
              <Text className="text-sm font-bold text-white">
                {index + 1} / {cards.length}
              </Text>
            </View>
          ) : undefined
        }
      />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : error || !card ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-base font-semibold text-red-500">
            {error ??
              (mine
                ? `나만의 암기에 저장한 ${unit.subject} 없어요.\n${unit.name} 보기에서 저장해 보세요.`
                : `등록된 ${unit.subject} 없어요.`)}
          </Text>
        </View>
      ) : (
        <View className="flex-1 gap-4 px-5 pb-5 pt-4">
          <View className="flex-row items-center gap-2">
            <Text className="flex-1 text-base font-bold text-ink-soft" numberOfLines={1}>
              {data?.title}
            </Text>
            <Text className="text-sm font-bold text-ink-soft">저장 {saved.size}개</Text>
          </View>

          <View className="h-2 rounded-full bg-white">
            <View
              className="h-2 rounded-full"
              style={{
                width: `${((index + 1) / cards.length) * 100}%`,
                backgroundColor: palette.fg,
              }}
            />
          </View>

          <View
            className="flex-1 overflow-hidden rounded-3xl"
            style={{
              backgroundColor: palette.bg,
              borderWidth: 1,
              borderColor: palette.border,
            }}
            onLayout={(e) => setAreaH(e.nativeEvent.layout.height)}
          >
            {/* 남는 높이를 칸마다 나눠 쓰고, 칸이 모자란 아주 작은 화면에서만 카드 전체가 스크롤된다. */}
            <ScrollView
              contentContainerStyle={{
                gap: GAP,
                paddingHorizontal: CARD_PAD_X,
                paddingVertical: CARD_PAD_Y,
              }}
            >
              <View
                className="self-start rounded-full px-3 py-1"
                style={{ backgroundColor: palette.accent }}
              >
                <Text className="text-sm font-bold" style={{ color: palette.fg }}>
                  {card.badge}
                </Text>
              </View>
              {card.blocks.map((block, i) => (
                <FitBlock
                  key={`${index}:${block.label}`}
                  block={block}
                  height={heights[i] ?? MIN_BOX}
                  fg={palette.fg}
                />
              ))}
            </ScrollView>
          </View>

          {saveError && (
            <Text className="text-center text-sm font-semibold text-red-500">{saveError}</Text>
          )}
          {/* 한 번 눌러 저장, 다시 눌러 빼기. */}
          <Pressable
            onPress={toggleSaved}
            disabled={saving}
            className="flex-row items-center justify-center gap-2 rounded-2xl border-2 py-3.5 active:opacity-80"
            style={{
              borderColor: SAVE_COLOR,
              backgroundColor: isSaved ? SAVE_COLOR : "#ffffff",
              opacity: saving ? 0.6 : 1,
            }}
          >
            <Ionicons
              name={isSaved ? "star" : "star-outline"}
              size={20}
              color={isSaved ? "#ffffff" : SAVE_COLOR}
            />
            <Text className="text-base font-bold" style={{ color: isSaved ? "#ffffff" : SAVE_COLOR }}>
              {isSaved ? "저장됨 · 누르면 빼기" : "나만의 암기에 저장"}
            </Text>
          </Pressable>

          <View className="flex-row gap-3">
            <Pressable
              onPress={() => setIndex(index - 1)}
              disabled={isFirst}
              style={{ opacity: isFirst ? 0.4 : 1 }}
              className="flex-1 flex-row items-center justify-center gap-1 rounded-2xl border border-line bg-white py-4"
            >
              <Ionicons name="chevron-back" size={20} color={colors.inkSoft} />
              <Text className="text-lg font-bold text-ink-soft">이전</Text>
            </Pressable>
            <Pressable
              onPress={() => (!isLast ? setIndex(index + 1) : mine ? router.back() : finish())}
              className="flex-1 flex-row items-center justify-center gap-1 rounded-2xl bg-brand py-4 shadow-md shadow-brand/40"
            >
              <Text className="text-lg font-bold text-white">
                {isLast ? "완료" : "다음"}
              </Text>
              {!isLast && <Ionicons name="chevron-forward" size={20} color="#ffffff" />}
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
