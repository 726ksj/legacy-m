import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import ScreenHeader from "../../../components/ScreenHeader";
import TextMemorize from "../../../components/TextMemorize";
import TextPractice from "../../../components/TextPractice";
import VocabPractice from "../../../components/VocabPractice";
import VocabWordbook from "../../../components/VocabWordbook";
import { memorizeMode } from "../../../lib/memorizeModes";
import { isTestKind } from "../../../lib/study";

// 암기 메뉴의 각 화면. 보기는 전체(저장 가능), 나만의 암기는 저장한 것만, 암기 연습은 점수를
// 매기지만 성적에 반영하지 않는 자체 시험이다.
export default function MemorizeModeScreen() {
  const { setId, mode, kind } = useLocalSearchParams<{
    setId: string;
    mode: string;
    kind?: string;
  }>();

  if (isTestKind(kind) && kind !== "vocab") {
    return mode === "practice" ? (
      <TextPractice kind={kind} setId={setId} />
    ) : (
      <TextMemorize kind={kind} setId={setId} mine={mode === "mine"} />
    );
  }

  const current = memorizeMode("vocab", mode);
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
