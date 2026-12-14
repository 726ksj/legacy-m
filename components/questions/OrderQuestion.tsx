import { View } from "react-native";
import { categoryColors } from "../../lib/theme";
import ChoiceButton from "../ChoiceButton";
import { Text } from "../AppText";

const palette = categoryColors.order;
// 푸는 동안에는 고른 보기만 표시한다(정답/오답은 제출 뒤 결과에서).
const UNGRADED = { selected_index: null, correct_index: null, is_correct: null };

// 순서 배열 한 문제(시험과 암기 연습이 함께 쓴다).
export default function OrderQuestion({
  intro,
  parts,
  options,
  picked,
  disabled = false,
  onPick,
}: {
  intro: string;
  parts: { label: string; text: string }[];
  options: string[];
  picked: unknown;
  disabled?: boolean;
  onPick: (index: number) => void;
}) {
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
            주어진 글
          </Text>
        </View>
        <Text className="mt-3 text-base font-semibold leading-6 text-ink">{intro}</Text>
      </View>

      <View className="gap-3">
        {parts.map((part) => (
          <View
            key={part.label}
            className="rounded-3xl border border-line bg-white px-5 py-4 shadow-sm shadow-brand/20"
          >
            <Text className="text-base font-extrabold text-berry">({part.label})</Text>
            <Text className="mt-1.5 text-base leading-6 text-ink">{part.text}</Text>
          </View>
        ))}
      </View>

      <Text className="text-base font-bold text-ink-soft">글의 순서로 가장 적절한 것은?</Text>

      <View className="gap-3">
        {options.map((text, index) => (
          <ChoiceButton
            key={index}
            index={index}
            text={text}
            question={UNGRADED}
            disabled={disabled}
            pending={picked === index}
            onPress={() => onPick(index)}
          />
        ))}
      </View>
    </>
  );
}
