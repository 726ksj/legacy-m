import { Pressable, View } from "react-native";
import { Text } from "./AppText";
import { categoryColors } from "../lib/theme";
import { KIND_TITLES } from "../lib/study";
import type { TestKind } from "../lib/weekly";

// 테스트 유형 칩. 학습 결과의 유형 고르기·점수 상자·시험 카드가 모두 이 칩을 써서
// 크기(84×28)와 글자가 같다. 너비는 가장 긴 이름 "단어(VOCA)"에 맞춘다.
export const KIND_CHIP_WIDTH = 84;

const BOX = "h-7 items-center justify-center rounded-full border";
const LABEL = "text-[13px] font-bold";

// 유형 표시(누를 수 없음): 유형 색 바탕.
export function KindTag({ kind }: { kind: TestKind }) {
  const palette = categoryColors[kind];
  return (
    <View
      className={BOX}
      style={{
        width: KIND_CHIP_WIDTH,
        backgroundColor: palette.accent,
        borderColor: palette.accent,
      }}
    >
      <Text className={LABEL} style={{ color: palette.fg }} numberOfLines={1}>
        {KIND_TITLES[kind]}
      </Text>
    </View>
  );
}

// 유형 고르기 버튼: 고른 것은 유형 색 바탕과 테두리, 나머지는 흰 바탕.
export function KindOption({
  kind,
  selected,
  onPress,
}: {
  kind: TestKind;
  selected: boolean;
  onPress: () => void;
}) {
  const palette = categoryColors[kind];
  return (
    <Pressable
      onPress={onPress}
      className={`${BOX} ${selected ? "" : "border-line bg-white"}`}
      style={[
        { width: KIND_CHIP_WIDTH },
        selected ? { backgroundColor: palette.accent, borderColor: palette.fg } : null,
      ]}
    >
      <Text
        className={`${LABEL} ${selected ? "" : "text-ink-soft"}`}
        style={selected ? { color: palette.fg } : undefined}
        numberOfLines={1}
      >
        {KIND_TITLES[kind]}
      </Text>
    </Pressable>
  );
}
