import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";
import { unitWords } from "./memorize";
import type { TestKind } from "./weekly";

// 암기 메뉴의 세 가지 방법. 메뉴 카드와 각 화면이 같은 이름·아이콘을 쓴다.
// 카드마다 색(bg 바탕, fg 아이콘·글자 강조)을 달리해 한눈에 구분되게 한다.
const STYLE = {
  wordbook: { key: "wordbook", icon: "book", bg: "#e9f7f1", fg: "#1f8a5f" },
  mine: { key: "mine", icon: "star", bg: "#fff4d9", fg: "#b7791f" },
  practice: { key: "practice", icon: "timer", bg: "#e7f0fb", fg: "#2f6fb5" },
} as const satisfies Record<
  string,
  { key: string; icon: ComponentProps<typeof Ionicons>["name"]; bg: string; fg: string }
>;

export type MemorizeMode = keyof typeof STYLE;

const PRACTICE_TEXT: Record<TestKind, string> = {
  vocab: "뜻을 맞히며 실력을 확인해요",
  writing: "단어를 배열하며 실력을 확인해요",
  order: "글의 순서를 맞히며 실력을 확인해요",
  sentence: "문장 순서를 맞히며 실력을 확인해요",
  grammar: "알맞은 표현을 고르며 실력을 확인해요",
};

export function memorizeModes(kind: TestKind) {
  const unit =
    kind === "vocab" ? { name: "단어", object: "단어를", subject: "단어가" } : unitWords(kind);
  return [
    {
      ...STYLE.wordbook,
      title: kind === "vocab" ? "단어장 보기" : `${unit.name} 보기`,
      description:
        kind === "vocab" ? "단어와 뜻을 한눈에 훑어봐요" : `${unit.object} 하나씩 넘기며 외워요`,
    },
    { ...STYLE.mine, title: "나만의 암기", description: `저장한 ${unit.name}만 모아 외워요` },
    { ...STYLE.practice, title: "암기 연습", description: PRACTICE_TEXT[kind] },
  ];
}

export function memorizeMode(kind: TestKind, key: string | undefined) {
  return memorizeModes(kind).find((mode) => mode.key === key);
}
