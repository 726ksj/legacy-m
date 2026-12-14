import { View } from "react-native";
import { Text } from "./AppText";
import type {
  WrongAnswerKind,
  WrongAnswerMap,
  WrongGrammar,
  WrongOrder,
  WrongSentence,
  WrongWriting,
} from "../lib/wrongAnswers";

const CARD =
  "gap-2 rounded-3xl border border-line bg-white px-5 py-4 shadow-sm shadow-brand/20";

// 같은 화면의 오답 박스를 모두 같은 높이로 맞추기 위한 값: minHeight는 가장 큰 박스의 높이,
// onHeight는 박스가 그려질 때 자기 높이를 알려 준다.
export interface BoxSize {
  minHeight?: number;
  onHeight?: (height: number) => void;
}

// 오답 박스 공통 틀(단어 오답도 같이 쓴다).
export function WrongCardBox({
  children,
  minHeight,
  onHeight,
}: BoxSize & { children: React.ReactNode }) {
  return (
    <View
      className={CARD}
      style={minHeight ? { minHeight } : undefined}
      onLayout={onHeight ? (e) => onHeight(e.nativeEvent.layout.height) : undefined}
    >
      {children}
    </View>
  );
}

// 시험 결과에서 쓰는 값: 화면에 보일 번호와 정답 여부(오답노트에서는 없다).
export interface ResultMark {
  no?: number;
  result?: boolean;
}

function Header({ no, blank, result }: { no: number; blank: boolean; result?: boolean }) {
  const badge = result === true ? "정답" : blank ? "미응답" : result === false ? "오답" : null;
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-base font-bold text-ink-soft">{no}번 문제</Text>
      {badge && (
        <View
          className={`rounded-full px-2.5 py-0.5 ${result === true ? "bg-emerald-100" : "bg-red-100"}`}
        >
          <Text
            className={`text-xs font-bold ${result === true ? "text-emerald-700" : "text-red-600"}`}
          >
            {badge}
          </Text>
        </View>
      )}
    </View>
  );
}

// 내가 고른 답(빨강)과 정답(초록) 두 줄.
export function Answers({ mine, correct }: { mine: string | null; correct: string | null }) {
  return (
    <View className="mt-1 gap-1">
      {mine ? <Text className="text-base text-red-500">내가 고른 답: {mine}</Text> : null}
      {correct ? <Text className="text-base text-emerald-700">정답: {correct}</Text> : null}
    </View>
  );
}

type CardProps<T> = { item: T; size: BoxSize } & ResultMark;

function OrderCard({ item, size, no, result }: CardProps<WrongOrder>) {
  const timedOut = item.selected_index === null || item.selected_index === -1;
  const mine =
    item.selected_index !== null && item.selected_index >= 0
      ? (item.options[item.selected_index] ?? null)
      : null;
  const correct = item.correct_index !== null ? (item.options[item.correct_index] ?? null) : null;
  return (
    <WrongCardBox {...size}>
      <Header no={no ?? item.order_no} blank={timedOut} result={result} />
      <Text className="text-base font-semibold text-ink">{item.intro}</Text>
      {item.parts.map((part) => (
        <Text key={part.label} className="text-base text-ink-soft">
          ({part.label}) {part.text}
        </Text>
      ))}
      <Answers mine={result === true ? null : mine} correct={correct} />
    </WrongCardBox>
  );
}

function SentenceCard({ item, size, no, result }: CardProps<WrongSentence>) {
  const selected = item.selected_order ?? [];
  const timedOut = selected.length === 0;
  const mine = selected
    .map((place) => item.sentences[place - 1]?.label)
    .filter(Boolean)
    .map((l) => `(${l})`)
    .join(" → ");
  const correct = item.correct_order?.map((l) => `(${l})`).join(" → ") ?? null;
  return (
    <WrongCardBox {...size}>
      <Header no={no ?? item.order_no} blank={timedOut} result={result} />
      <Text className="text-base font-semibold text-ink">{item.intro}</Text>
      {item.sentences.map((sentence) => (
        <Text key={sentence.label} className="text-base text-ink-soft">
          ({sentence.label}) {sentence.text}
        </Text>
      ))}
      <Answers mine={timedOut || result === true ? null : mine} correct={correct} />
    </WrongCardBox>
  );
}

function GrammarCard({ item, size, no, result }: CardProps<WrongGrammar>) {
  const mine =
    item.selected_index !== null && item.selected_index >= 0
      ? (item.options[item.selected_index] ?? null)
      : null;
  const correct = item.answer ?? (item.correct_index !== null ? item.options[item.correct_index] : null);
  return (
    <WrongCardBox {...size}>
      <Header
        no={no ?? item.order_no}
        blank={item.timed_out || item.selected_index === null}
        result={result}
      />
      <Text className="text-base font-semibold text-ink">
        {item.before}
        <Text className="font-extrabold text-emerald-700">[{correct ?? "  "}]</Text>
        {item.after}
      </Text>
      <Answers mine={result === true ? null : mine} correct={correct} />
      {item.explanation ? (
        <Text className="mt-1 text-sm text-ink-soft">{item.explanation}</Text>
      ) : null}
    </WrongCardBox>
  );
}

function WritingCard({ item, size, no, result }: CardProps<WrongWriting>) {
  const timedOut = item.submitted_chunks.length === 0;
  return (
    <WrongCardBox {...size}>
      <Header no={no ?? item.order_no} blank={timedOut} result={result} />
      <Text className="text-base font-semibold text-ink">{item.korean}</Text>
      <Answers
        mine={timedOut || result === true ? null : item.submitted_chunks.join(" ")}
        correct={item.english}
      />
    </WrongCardBox>
  );
}

// 유형별로 알맞은 카드를 그린다.
export default function WrongAnswerCard<K extends WrongAnswerKind>({
  kind,
  item,
  no,
  result,
  ...size
}: {
  kind: K;
  item: WrongAnswerMap[K];
} & BoxSize &
  ResultMark) {
  switch (kind) {
    case "order":
      return <OrderCard item={item as WrongOrder} size={size} no={no} result={result} />;
    case "sentence":
      return <SentenceCard item={item as WrongSentence} size={size} no={no} result={result} />;
    case "grammar":
      return <GrammarCard item={item as WrongGrammar} size={size} no={no} result={result} />;
    default:
      return <WritingCard item={item as WrongWriting} size={size} no={no} result={result} />;
  }
}
