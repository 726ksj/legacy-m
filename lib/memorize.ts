import { supabase } from "./supabase";
import type { TestKind } from "./weekly";

// 어순·순서·문장 배열, 어법 선택의 암기. 정답까지 보여 주므로 시험 전에 외우는 용도다.
export type TextKind = Exclude<TestKind, "vocab">;

// 어순 배열은 문장 하나, 나머지는 문제 하나가 암기 단위다.
export interface WritingItem {
  id: string;
  order_no: number;
  english: string;
  korean: string;
  chunks: string[];
  key_phrases: string[] | null;
}

export interface OrderItem {
  id: string;
  order_no: number;
  intro: string;
  // 정답 순서.
  parts: string[];
}

export interface SentenceItemData {
  id: string;
  order_no: number;
  intro: string;
  // 정답 순서.
  sentences: string[];
}

export interface GrammarItem {
  id: string;
  order_no: number;
  before: string;
  answer: string;
  after: string;
  distractor: string;
  explanation: string | null;
}

export interface MemorizeItems {
  writing: WritingItem;
  order: OrderItem;
  sentence: SentenceItemData;
  grammar: GrammarItem;
}

export interface MemorizeSetData<K extends TextKind> {
  title: string;
  items: MemorizeItems[K][];
}

// 암기 단위를 부르는 말(버튼·안내 문구). 조사까지 붙여 둔다.
const SENTENCE_UNIT = { name: "문장", object: "문장을", subject: "문장이" };
const QUESTION_UNIT = { name: "문제", object: "문제를", subject: "문제가" };

export const unitWords = (kind: TextKind) =>
  kind === "writing" || kind === "grammar" ? SENTENCE_UNIT : QUESTION_UNIT;

export async function fetchMemorizeItems<K extends TextKind>(
  kind: K,
  setId: string,
): Promise<MemorizeSetData<K>> {
  if (kind === "writing") {
    const [{ data: set, error: setError }, { data: rows, error }] = await Promise.all([
      supabase.from("writing_sets").select("title").eq("id", setId).maybeSingle(),
      supabase
        .from("writing_sentences")
        .select("id, order_no, english, korean, chunks, key_phrases")
        .eq("writing_set_id", setId)
        .order("order_no", { ascending: true })
        .returns<WritingItem[]>(),
    ]);
    if (setError || error || !set) throw new Error((setError ?? error)?.message ?? "not found");
    return { title: set.title, items: (rows ?? []) as MemorizeItems[K][] };
  }

  const { data, error } = await supabase.rpc(`get_${kind}_memorize`, { p_set_id: setId });
  if (error) throw new Error(error.message);
  const payload = data as { title: string; questions: MemorizeItems[K][] };
  return { title: payload.title, items: payload.questions };
}

// 암기 카드 한 장의 내용: 위에서 아래로 쌓이는 블록들. emphasis는 크게 보여 줄 줄이다.
export interface MemorizeBlock {
  label: string;
  text: string;
  emphasis?: boolean;
}

export interface MemorizeCard {
  // 문장·문제 id(나만의 암기에 저장할 때 쓴다).
  key: string;
  // 카드 맨 위 작은 이름표(예: "문제 1").
  badge: string;
  blocks: MemorizeBlock[];
}

const ORDINAL = ["첫 번째", "두 번째", "세 번째"];

export function buildCards<K extends TextKind>(
  kind: K,
  items: MemorizeItems[K][],
): MemorizeCard[] {
  if (kind === "writing") {
    const rows = items as WritingItem[];
    const hasKeyPhrases = rows.some((r) => (r.key_phrases?.length ?? 0) > 0);
    return rows.map((row) => {
      const blocks: MemorizeBlock[] = [
        { label: "영어", text: row.english, emphasis: true },
        { label: "우리말", text: row.korean },
        { label: "끊어 읽기", text: row.chunks.join("  /  ") },
      ];
      // 핵심 어구는 세트에 하나라도 있으면 모든 카드에 같은 칸으로 둬서 칸 배치가 달라지지 않게 한다.
      if (hasKeyPhrases) {
        blocks.push({
          label: "핵심 어구",
          text: row.key_phrases && row.key_phrases.length > 0 ? row.key_phrases.join(", ") : "-",
        });
      }
      return { key: row.id, badge: `문장 ${row.order_no}`, blocks };
    });
  }

  if (kind === "order") {
    return (items as OrderItem[]).map((q) => ({
      key: q.id,
      badge: `문제 ${q.order_no}`,
      blocks: [
        { label: "주어진 글", text: q.intro },
        ...q.parts.map((text, i) => ({ label: `${ORDINAL[i]} 문단`, text, emphasis: true })),
      ],
    }));
  }

  if (kind === "grammar") {
    return (items as GrammarItem[]).map((q) => ({
      key: q.id,
      badge: `문장 ${q.order_no}`,
      blocks: [
        // 정답 표현은 [ ]로 감싸 원문 안에서 강조한다.
        { label: "어법 원문", text: `${q.before}[${q.answer}]${q.after}`, emphasis: true },
        { label: "정답", text: q.answer },
        { label: "해설", text: q.explanation || "-" },
      ],
    }));
  }

  return (items as SentenceItemData[]).map((q) => ({
    key: q.id,
    badge: `문제 ${q.order_no}`,
    blocks: [
      { label: "첫 문장", text: q.intro },
      // 문제마다 문장 수가 달라서 한 칸에 번호를 붙여 모으고, 칸 높이는 고정한다.
      {
        label: "이어지는 문장",
        text: q.sentences.map((text, i) => `${i + 2}. ${text}`).join("\n\n"),
        emphasis: true,
      },
    ],
  }));
}
