import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import ScreenHeader from "../../../components/ScreenHeader";
import VocabWordbook from "../../../components/VocabWordbook";
import { vocabMemorizeMode } from "../../../lib/vocabMemorize";

// 단어(VOCA) 암기 메뉴의 각 화면. 단어장 보기는 단어 표(고르기 포함), 나만의 암기는 저장한 단어만 같은 표로, 암기 연습은 아직 빈 화면이다.
export default function VocabMemorizeModeScreen() {
  const { setId, mode } = useLocalSearchParams<{ setId: string; mode: string }>();
  const current = vocabMemorizeMode(mode);
  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title={current?.title ?? "단어 암기"} back />
      {current?.key === "wordbook" && <VocabWordbook setId={setId} />}
      {current?.key === "mine" && <VocabWordbook setId={setId} mine />}
    </View>
  );
}
