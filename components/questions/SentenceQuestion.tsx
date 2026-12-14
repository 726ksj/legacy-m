import { Pressable, View } from "react-native";
import { categoryColors } from "../../lib/theme";
import { Text } from "../AppText";

const palette = categoryColors.sentence;

// 문장 배열 한 문제(시험과 암기 연습이 함께 쓴다).
export default function SentenceQuestion({
  intro,
  sentences,
  picked,
  disabled = false,
  onPick,
}: {
  intro: string;
  sentences: { label: string; text: string }[];
  // 고른 순서대로 적은 화면 자리 번호(1부터).
  picked: number[];
  disabled?: boolean;
  onPick: (order: number[], complete: boolean) => void;
}) {
  const total = sentences.length;
  // 문장을 누르면 내 순서에 더하고, 이미 고른 문장을 누르면 그 문장부터 뒤를 빼서 다시 고른다.
  const pick = (place: number) => {
    const at = picked.indexOf(place);
    const next = at === -1 ? [...picked, place] : picked.slice(0, at);
    onPick(next, next.length === total);
  };

  return (
    <>
      <View
        className="rounded-3xl px-5 py-5"
        style={{ backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border }}
      >
        <View
          className="self-start rounded-full px-3 py-1"
          style={{ backgroundColor: palette.accent }}
        >
          <Text className="text-sm font-bold" style={{ color: palette.fg }}>
            주어진 문장
          </Text>
        </View>
        <Text className="mt-3 text-base font-semibold leading-6 text-ink">{intro}</Text>
      </View>

      <Text className="text-base font-bold text-ink-soft">이어지는 순서대로 눌러 주세요</Text>

      <View className="gap-3">
        {sentences.map((sentence, index) => {
          const place = index + 1;
          const order = picked.indexOf(place) + 1; // 0이면 아직 안 고른 문장
          return (
            <Pressable
              key={sentence.label}
              onPress={() => pick(place)}
              disabled={disabled}
              style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
              className={`flex-row rounded-3xl border-2 px-4 py-4 ${
                order > 0 ? "border-brand bg-blush" : "border-line bg-white"
              }`}
            >
              <View
                className={`mr-3 h-8 w-8 items-center justify-center rounded-full ${
                  order > 0 ? "bg-brand" : "bg-blush"
                }`}
              >
                <Text className="text-base font-extrabold text-white">
                  {order > 0 ? order : ""}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-sm font-extrabold text-berry">({sentence.label})</Text>
                <Text className="mt-1 text-base leading-6 text-ink">{sentence.text}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text className="text-center text-sm text-ink-soft">
        {picked.length} / {total}개 선택 · 고른 문장을 다시 누르면 그 뒤 선택이 취소돼요
      </Text>
    </>
  );
}
