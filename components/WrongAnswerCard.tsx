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

function Header({ no, timedOut }: { no: number; timedOut: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-base font-bold text-ink-soft">{no}번 문제</Text>
      {timedOut && (
        <View className="rounded-full bg-red-100 px-2.5 py-0.5">
          <Text className="text-xs font-bold text-red-600">시간 초과</Text>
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

function OrderCard({ item, size }: { item: WrongOrder; size: BoxSize }) {
  const timedOut = item.selected_index === -1;
  const mine =
    item.selected_index !== null && item.selected_index >= 0
      ? (item.options[item.selected_index] ?? null)
      : null;
  const correct = item.correct_index !== null ? (item.options[item.correct_index] ?? null) : null;
  return (
    <WrongCardBox {...size}>
      <Header no={item.order_no} timedOut={timedOut} />
      <Text className="text-base font-semibold text-ink">{item.intro}</Text>
      {item.parts.map((part) => (
        <Text key={part.label} className="text-base text-ink-soft">
          ({part.label}) {part.text}
        </Text>
      ))}
      <Answers mine={mine} correct={correct} />
    </WrongCardBox>
  );
}

function SentenceCard({ item, size }: { item: WrongSentence; size: BoxSize }) {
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
      <Header no={item.order_no} timedOut={timedOut} />
      <Text className="text-base font-semibold text-ink">{item.intro}</Text>
      {item.sentences.map((sentence) => (
        <Text key={sentence.label} className="text-base text-ink-soft">
          ({sentence.label}) {sentence.text}
        </Text>
      ))}
      <Answers mine={timedOut ? null : mine} correct={correct} />
    </WrongCardBox>
  );
}

function GrammarCard({ item, size }: { item: WrongGrammar; size: BoxSize }) {
  const mine =
    item.selected_index !== null && item.selected_index >= 0
      ? (item.options[item.selected_index] ?? null)
      : null;
  const correct = item.answer ?? (item.correct_index !== null ? item.options[item.correct_index] : null);
  return (
    <WrongCardBox {...size}>
      <Header no={item.order_no} timedOut={item.timed_out || item.selected_index === null} />
      <Text className="text-base font-semibold text-ink">
        {item.before}
        <Text className="font-extrabold text-emerald-700">[{correct ?? "  "}]</Text>
        {item.after}
      </Text>
      <Answers mine={mine} correct={correct} />
      {item.explanation ? (
        <Text className="mt-1 text-sm text-ink-soft">{item.explanation}</Text>
      ) : null}
    </WrongCardBox>
  );
}

function WritingCard({ item, size }: { item: WrongWriting; size: BoxSize }) {
  const timedOut = item.submitted_chunks.length === 0;
  return (
    <WrongCardBox {...size}>
      <Header no={item.order_no} timedOut={timedOut} />
      <Text className="text-base font-semibold text-ink">{item.korean}</Text>
      <Answers mine={timedOut ? null : item.submitted_chunks.join(" ")} correct={item.english} />
    </WrongCardBox>
  );
}

// 유형별로 알맞은 카드를 그린다.
export default function WrongAnswerCard<K extends WrongAnswerKind>({
  kind,
  item,
  ...size
}: {
  kind: K;
  item: WrongAnswerMap[K];
} & BoxSize) {
  switch (kind) {
    case "order":
      return <OrderCard item={item as WrongOrder} size={size} />;
    case "sentence":
      return <SentenceCard item={item as WrongSentence} size={size} />;
    case "grammar":
      return <GrammarCard item={item as WrongGrammar} size={size} />;
    default:
      return <WritingCard item={item as WrongWriting} size={size} />;
  }
}
