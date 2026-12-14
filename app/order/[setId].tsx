import { View } from "react-native";
import { categoryColors } from "../../lib/theme";
import { friendlyOrderError, getOrderProgress, startOrderAttempt } from "../../lib/order";
import ChoiceButton from "../../components/ChoiceButton";
import RoundExamScreen from "../../components/RoundExamScreen";
import { Text } from "../../components/AppText";

const palette = categoryColors.order;
// 푸는 동안에는 고른 보기만 표시한다(정답/오답은 제출 뒤 결과에서).
const UNGRADED = { selected_index: null, correct_index: null, is_correct: null };

export default function OrderScreen() {
  return (
    <RoundExamScreen
      kind="order"
      name="순서 배열"
      getProgress={getOrderProgress}
      startAttempt={startOrderAttempt}
      friendlyError={friendlyOrderError}
      renderQuestion={({ attempt, value, setValue }) => {
        const picked = attempt.answered ? attempt.selected_index : value;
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
              <Text className="mt-3 text-base font-semibold leading-6 text-ink">
                {attempt.intro}
              </Text>
            </View>

            <View className="gap-3">
              {attempt.parts.map((part) => (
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
              {attempt.options.map((text, index) => (
                <ChoiceButton
                  key={index}
                  index={index}
                  text={text}
                  question={UNGRADED}
                  disabled={attempt.answered}
                  pending={picked === index}
                  onPress={() => setValue(index, true)}
                />
              ))}
            </View>
          </>
        );
      }}
    />
  );
}
