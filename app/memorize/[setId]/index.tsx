import { Pressable, ScrollView, View } from "react-native";
import { Text } from "../../../components/AppText";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import ScreenHeader from "../../../components/ScreenHeader";
import { isTestKind } from "../../../lib/study";
import { memorizeModes } from "../../../lib/memorizeModes";
import type { TestKind } from "../../../lib/weekly";

const NAMES: Record<TestKind, string> = {
  vocab: "단어",
  writing: "어순 배열",
  order: "순서 배열",
  sentence: "문장 배열",
  grammar: "어법 선택",
};

// 암기 메뉴: 보기 · 나만의 암기 · 암기 연습 중 하나를 고른다. ?kind=가 없으면 단어(VOCA).
// 세 카드가 남는 높이를 나눠 채워 한 화면에 꽉 차게 보인다(작은 화면에서는 스크롤).
export default function MemorizeScreen() {
  const { setId, kind: kindParam } = useLocalSearchParams<{ setId: string; kind?: string }>();
  const kind: TestKind = isTestKind(kindParam) ? kindParam : "vocab";
  const query = kind === "vocab" ? "" : `?kind=${kind}`;

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title={`${NAMES[kind]} 암기`} back />
      <ScrollView contentContainerClassName="grow px-6 pb-8 pt-7">
        <Text className="text-[26px] font-extrabold leading-9 text-ink">
          {`오늘의 ${NAMES[kind]},\n내 속도로 기억하기`}
        </Text>

        <View className="mt-6 flex-1 gap-4">
          {memorizeModes(kind).map((mode) => (
            <Pressable
              key={mode.key}
              onPress={() =>
                router.push(`/memorize/${setId}/${mode.key}${query}` as `/memorize/${string}`)
              }
              className="min-h-[136px] flex-1 justify-center rounded-[28px] px-6 py-5 active:opacity-80"
              style={{ backgroundColor: mode.bg }}
            >
              {/* 위: 아이콘과 제목을 한 줄로, 아래: 설명. */}
              <View className="flex-row items-center">
                <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white">
                  <Ionicons name={mode.icon} size={28} color={mode.fg} />
                </View>
                <Text className="ml-4 flex-1 text-[22px] font-extrabold text-ink">
                  {mode.title}
                </Text>
                <View className="h-9 w-9 items-center justify-center rounded-full bg-white/70">
                  <Ionicons name="arrow-forward" size={18} color={mode.fg} />
                </View>
              </View>
              <Text className="mt-4 text-[15px] leading-6 text-ink-soft" numberOfLines={1}>
                {mode.description}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
