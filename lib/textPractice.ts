import type {
  GrammarItem,
  MemorizeItems,
  OrderItem,
  SentenceItemData,
  TextKind,
  WritingItem,
} from "./memorize";

// 암기 연습(어순·순서·문장 배열, 어법 선택): 시험과 같은 모양의 문제를 앱에서 만들고 채점한다.
// 연습이므로 아무것도 저장하지 않는다. 섞는 방식은 시험(서버)과 같다.

export type PracticeQuestion =
  | { kind: "writing"; item: WritingItem; pieces: { id: number; text: string }[] }
  | {
      kind: "order";
      item: OrderItem;
      parts: { label: string; text: string }[];
      options: string[];
      correctIndex: number;
    }
  | {
      kind: "sentence";
      item: SentenceItemData;
      // correct_no: 정답 순서로 몇 번째 문장인지.
      sentences: { label: string; text: string; correct_no: number }[];
      correctOrder: string[];
    }
  | { kind: "grammar"; item: GrammarItem; options: string[]; correctIndex: number };

// 고른 답: 보기 번호, 또는 단어 조각 번호/문장 자리 번호를 고른 순서대로. 안 골랐으면 undefined.
export type PracticeAnswer = number | number[] | undefined;

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// 원래 순서와 다르게 섞는다(항목이 모두 같으면 그대로).
function scramble(texts: string[]): { text: string; from: number }[] {
  const indexed = texts.map((text, from) => ({ text, from }));
  let result = shuffle(indexed);
  for (let i = 0; i < 10 && result.every((r, k) => r.text === texts[k]); i++) {
    result = shuffle(indexed);
  }
  return result;
}

const letter = (i: number) => String.fromCharCode(65 + i);

// 순서 배열: 덩어리 배치는 정답 순서(1,2,3)가 아닌 다섯 가지 중 하나.
const PERMS = [
  [1, 3, 2],
  [2, 1, 3],
  [2, 3, 1],
  [3, 1, 2],
  [3, 2, 1],
];
const sequence = (order: number[]) => order.map((n) => `(${letter(n - 1)})`).join(" - ");

function orderQuestion(item: OrderItem): PracticeQuestion {
  const shown = shuffle(PERMS)[0];
  const parts = shown.map((n, i) => ({ label: letter(i), text: item.parts[n - 1] }));
  const correct = sequence([1, 2, 3].map((n) => shown.indexOf(n) + 1));
  const wrong = shuffle(PERMS.map(sequence).filter((o) => o !== correct)).slice(0, 3);
  const options = shuffle([correct, ...wrong]);
  return { kind: "order", item, parts, options, correctIndex: options.indexOf(correct) };
}

function sentenceQuestion(item: SentenceItemData): PracticeQuestion {
  const sentences = scramble(item.sentences).map((s, i) => ({
    label: letter(i),
    text: s.text,
    correct_no: s.from + 1,
  }));
  const correctOrder = [...sentences]
    .sort((a, b) => a.correct_no - b.correct_no)
    .map((s) => s.label);
  return { kind: "sentence", item, sentences, correctOrder };
}

function grammarQuestion(item: GrammarItem): PracticeQuestion {
  const options = shuffle([item.answer, item.distractor]);
  return { kind: "grammar", item, options, correctIndex: options.indexOf(item.answer) };
}

// 저장해 둔 문장·문제(items)를 모두 무작위 순서로 낸다.
export function buildPractice<K extends TextKind>(
  kind: K,
  items: MemorizeItems[K][],
): PracticeQuestion[] {
  return shuffle(items).map((item) => {
    if (kind === "writing") {
      const writing = item as WritingItem;
      const pieces = scramble(writing.chunks).map((c, i) => ({ id: i + 1, text: c.text }));
      return { kind: "writing", item: writing, pieces };
    }
    if (kind === "order") return orderQuestion(item as OrderItem);
    if (kind === "sentence") return sentenceQuestion(item as SentenceItemData);
    return grammarQuestion(item as GrammarItem);
  });
}

// 답을 다 골랐는지(일부만 고른 배열은 시험과 같이 미응답이다).
export function isAnswered(question: PracticeQuestion, answer: PracticeAnswer): boolean {
  if (question.kind === "order" || question.kind === "grammar") return typeof answer === "number";
  const total = question.kind === "writing" ? question.pieces.length : question.sentences.length;
  return Array.isArray(answer) && answer.length === total;
}

// 고른 순서대로의 글.
function pickedTexts(question: PracticeQuestion, answer: PracticeAnswer): string[] {
  if (!Array.isArray(answer)) return [];
  if (question.kind === "writing") {
    return answer.map((id) => question.pieces.find((p) => p.id === id)?.text ?? "");
  }
  if (question.kind === "sentence") {
    return answer.map((place) => question.sentences[place - 1]?.text ?? "");
  }
  return [];
}

const sameTexts = (a: string[], b: string[]) =>
  a.length === b.length && a.every((text, i) => text === b[i]);

export function isCorrect(question: PracticeQuestion, answer: PracticeAnswer): boolean {
  if (!isAnswered(question, answer)) return false;
  switch (question.kind) {
    case "writing":
      return sameTexts(pickedTexts(question, answer), question.item.chunks);
    case "sentence":
      return sameTexts(pickedTexts(question, answer), question.item.sentences);
    default:
      return answer === question.correctIndex;
  }
}

// 결과 카드(시험 결과와 같은 WrongAnswerCard)에 넣을 값.
export function toResult(question: PracticeQuestion, answer: PracticeAnswer) {
  const { item } = question;
  const base = {
    attempt_id: item.id,
    question_id: item.id,
    order_no: item.order_no,
    set_id: "",
    set_title: "",
    week: null,
    round_no: 0,
    answered_at: "",
    is_correct: isCorrect(question, answer),
  };
  const answered = isAnswered(question, answer);
  switch (question.kind) {
    case "writing":
      return {
        ...base,
        korean: question.item.korean,
        english: question.item.english,
        chunks: question.item.chunks,
        submitted_chunks: answered ? pickedTexts(question, answer) : [],
      };
    case "order":
      return {
        ...base,
        intro: question.item.intro,
        parts: question.parts,
        options: question.options,
        selected_index: answered ? (answer as number) : null,
        correct_index: question.correctIndex,
      };
    case "sentence":
      return {
        ...base,
        intro: question.item.intro,
        sentences: question.sentences,
        selected_order: answered ? (answer as number[]) : [],
        correct_order: question.correctOrder,
      };
    case "grammar":
      return {
        ...base,
        before: question.item.before,
        after: question.item.after,
        options: question.options,
        selected_index: answered ? (answer as number) : null,
        correct_index: question.correctIndex,
        answer: question.item.answer,
        explanation: question.item.explanation,
        timed_out: false,
      };
  }
}
