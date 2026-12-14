import { Pressable, View } from "react-native";
import { categoryColors } from "../../lib/theme";
import {
  friendlyGrammarError,
  getGrammarProgress,
  startGrammarAttempt,
} from "../../lib/grammar";
import RoundExamScreen from "../../components/RoundExamScreen";
import { Text } from "../../components/AppText";

const palette = categoryColors.grammar;
const OPTION_LABELS = ["A", "B"];

export default function GrammarScreen() {
  return (
    <RoundExamScreen
      kind="grammar"
      name="어법 선택"
      getProgress={getGrammarProgress}
      startAttempt={startGrammarAttempt}
      friendlyError={friendlyGrammarError}
      renderQuestion={({ attempt, value, setValue }) => {
        const picked = attempt.answered ? attempt.selected_index : value;
        return (
          <>
            <Text className="text-base font-bold text-ink-soft">
              빈칸에 알맞은 표현을 고르세요
            </Text>

            <View
              className="rounded-3xl px-5 py-6"
              style={{ backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border }}
            >
              <Text className="text-lg font-semibold leading-8 text-ink">
                {attempt.before}
                <Text className="font-extrabold" style={{ color: palette.fg }}>
                  {" ______ "}
                </Text>
                {attempt.after}
              </Text>
            </View>

            <View className="flex-row gap-3">
              {attempt.options.map((text, index) => (
                <Pressable
                  key={index}
                  onPress={() => setValue(index, true)}
                  disabled={attempt.answered}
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
      }}
    />
  );
}
