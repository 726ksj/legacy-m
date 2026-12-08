import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";

// 단어(VOCA) 암기 메뉴의 세 가지 방법. 메뉴 카드와 각 화면이 같은 이름·아이콘을 쓴다.
// 카드마다 색(bg 바탕, fg 아이콘·글자 강조)을 달리해 한눈에 구분되게 한다.
export const VOCAB_MEMORIZE_MODES = [
  {
    key: "wordbook",
    title: "단어장 보기",
    description: "이번 단어를 한눈에 훑어보고\n외울 단어에 별표를 해요",
    icon: "book",
    bg: "#e9f7f1",
    fg: "#1f8a5f",
  },
  {
    key: "mine",
    title: "나만의 암기",
    description: "별표한 단어만 모아서\n카드로 넘기며 외워요",
    icon: "star",
    bg: "#fff4d9",
    fg: "#b7791f",
  },
  {
    key: "practice",
    title: "암기 연습",
    description: "제한 시간 안에 뜻을 맞히며\n얼마나 외웠는지 확인해요",
    icon: "timer",
    bg: "#e7f0fb",
    fg: "#2f6fb5",
  },
] as const satisfies readonly {
  key: string;
  title: string;
  description: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  bg: string;
  fg: string;
}[];

export type VocabMemorizeMode = (typeof VOCAB_MEMORIZE_MODES)[number]["key"];

export function vocabMemorizeMode(key: string | undefined) {
  return VOCAB_MEMORIZE_MODES.find((mode) => mode.key === key);
}
