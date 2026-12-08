import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import ScreenHeader from "../../../components/ScreenHeader";
import { vocabMemorizeMode } from "../../../lib/vocabMemorize";

// 단어(VOCA) 암기 메뉴의 각 화면(단어장 보기 · 나만의 암기 · 암기 연습).
// 아직 내용은 없고 제목만 있는 빈 화면이다.
export default function VocabMemorizeModeScreen() {
  const { mode } = useLocalSearchParams<{ setId: string; mode: string }>();
  const current = vocabMemorizeMode(mode);
  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title={current?.title ?? "단어 암기"} back />
    </View>
  );
}
