import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import ScreenHeader from "../../../components/ScreenHeader";
import VocabPractice from "../../../components/VocabPractice";
import VocabWordbook from "../../../components/VocabWordbook";
import { vocabMemorizeMode } from "../../../lib/vocabMemorize";

// 단어(VOCA) 암기 메뉴의 각 화면. 단어장 보기는 단어 표(고르기 포함), 나만의 암기는 저장한 단어만
// 같은 표로(삭제 포함), 암기 연습은 점수를 매기지만 성적에 반영하지 않는 4지선다 자체 시험이다.
export default function VocabMemorizeModeScreen() {
  const { setId, mode } = useLocalSearchParams<{ setId: string; mode: string }>();
  const current = vocabMemorizeMode(mode);

  // 암기 연습은 시험 화면처럼 자기 머리글(문항 번호)을 직접 그린다.
  if (current?.key === "practice") return <VocabPractice setId={setId} />;

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title={current?.title ?? "단어 암기"} back />
      {current?.key === "wordbook" && <VocabWordbook setId={setId} />}
      {current?.key === "mine" && <VocabWordbook setId={setId} mine />}
    </View>
  );
}
