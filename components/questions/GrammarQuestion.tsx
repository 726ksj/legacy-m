import { Pressable, View } from "react-native";
import { categoryColors } from "../../lib/theme";
import { Text } from "../AppText";

const palette = categoryColors.grammar;
const OPTION_LABELS = ["A", "B"];

// 어법 선택 한 문제(시험과 암기 연습이 함께 쓴다).
export default function GrammarQuestion({
  before,
  after,
  options,
  picked,
  disabled = false,
  onPick,
}: {
  // 빈칸 앞뒤 문장.
  before: string;
  after: string;
  options: string[];
  picked: unknown;
  disabled?: boolean;
  onPick: (index: number) => void;
}) {
  return (
    <>
      <Text className="text-base font-bold text-ink-soft">빈칸에 알맞은 표현을 고르세요</Text>

      <View
        className="rounded-3xl px-5 py-6"
        style={{ backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border }}
      >
        <Text className="text-lg font-semibold leading-8 text-ink">
          {before}
          <Text className="font-extrabold" style={{ color: palette.fg }}>
            {" ______ "}
          </Text>
          {after}
        </Text>
      </View>

      <View className="flex-row gap-3">
        {options.map((text, index) => (
          <Pressable
            key={index}
            onPress={() => onPick(index)}
            disabled={disabled}
            className={`flex-1 items-center justify-center rounded-3xl border-2 px-3 py-5 shadow-sm shadow-brand/20 ${
              picked === index ? "border-brand bg-blush" : "border-line bg-white"
            }`}
          >
            <Text className="text-sm font-extrabold text-berry">{OPTION_LABELS[index]}</Text>
            <Text className="mt-1 text-center text-lg font-bold text-ink">{text}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}
