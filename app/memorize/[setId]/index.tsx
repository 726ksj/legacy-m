import { Pressable, ScrollView, View } from "react-native";
import { Text } from "../../../components/AppText";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import ScreenHeader from "../../../components/ScreenHeader";
import TextMemorize from "../../../components/TextMemorize";
import { isTestKind } from "../../../lib/study";
import { VOCAB_MEMORIZE_MODES } from "../../../lib/vocabMemorize";

// 단어(VOCA) 암기 메뉴: 단어장 보기 · 나만의 암기 · 암기 연습 중 하나를 고른다.
// 세 카드가 남는 높이를 나눠 채워 한 화면에 꽉 차게 보인다(작은 화면에서는 스크롤).
function VocabMemorizeMenu({ setId }: { setId: string }) {
  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title="단어 암기" back />
      <ScrollView contentContainerClassName="grow px-6 pb-8 pt-7">
        <Text className="text-[26px] font-extrabold leading-9 text-ink">
          {"오늘의 단어,\n내 속도로 기억하기"}
        </Text>

        <View className="mt-6 flex-1 gap-4">
          {VOCAB_MEMORIZE_MODES.map((mode) => (
            <Pressable
              key={mode.key}
              onPress={() => router.push(`/memorize/${setId}/${mode.key}`)}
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

// 암기 화면 진입점. ?kind=writing|order|sentence|grammar면 문장형 암기, 없으면 단어 암기 메뉴.
export default function MemorizeScreen() {
  const { setId, kind } = useLocalSearchParams<{ setId: string; kind?: string }>();
  if (isTestKind(kind) && kind !== "vocab") {
    return <TextMemorize kind={kind} setId={setId} />;
  }
  return <VocabMemorizeMenu setId={setId} />;
}
