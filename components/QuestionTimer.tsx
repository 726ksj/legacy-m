import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "./AppText";

// 테스트별 문제당 제한 시간(초). 4지선다·어법 선택은 10초, 어순 배열은 20초,
// 지문을 읽는 순서 배열은 40초, 문장 배열은 60초.
export const QUESTION_SECONDS = {
  vocab: 10,
  grammar: 10,
  writing: 20,
  order: 40,
  sentence: 60,
} as const;

// 4지선다 문제의 제한 시간. 남은 시간을 0.01초 단위로 보여 주고, 0이 되면 onExpire를 한 번 부른다
// (시간 초과 = 자동 오답). resetKey가 바뀌면(다음 문제) 다시 seconds초부터 센다.
// running이 false인 동안(답을 확정하는 중·이미 답한 뒤)에는 멈춘다.
// 시간 초과 제출이 실패해 아직 답이 확정되지 않았다면(running이 다시 true), 2초마다 다시 제출한다.
// 남은 시간은 기기 시각으로 다시 재므로 화면이 잠깐 멈춰도 어긋나지 않는다.
export default function QuestionTimer({
  resetKey,
  running,
  seconds = QUESTION_SECONDS.vocab,
  onExpire,
}: {
  resetKey: string | number;
  running: boolean;
  // 이 문제의 제한 시간(초).
  seconds?: number;
  onExpire: () => void;
}) {
  const limitMs = seconds * 1000;
  const [ms, setMs] = useState(limitMs);
  const remaining = useRef(limitMs);
  const expired = useRef(false);
  const [timedOut, setTimedOut] = useState(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    remaining.current = limitMs;
    expired.current = false;
    setTimedOut(false);
    setMs(limitMs);
  }, [resetKey, limitMs]);

  useEffect(() => {
    if (!running || expired.current) return;
    const end = Date.now() + remaining.current;
    const tick = () => {
      const left = Math.max(0, end - Date.now());
      remaining.current = left;
      setMs(left);
      if (left <= 0 && !expired.current) {
        expired.current = true;
        setTimedOut(true);
        clearInterval(timer);
        onExpireRef.current();
      }
    };
    const timer = setInterval(tick, 10);
    return () => clearInterval(timer);
  }, [resetKey, running]);

  // 시간이 지났는데도 아직 답이 확정되지 않았으면(제출 실패) 다시 제출한다.
  useEffect(() => {
    if (!timedOut || !running) return;
    const retry = setInterval(() => onExpireRef.current(), 2000);
    return () => clearInterval(retry);
  }, [timedOut, running, resetKey]);

  // 남은 시간이 제한 시간의 30%(최대 10초) 이하가 되면 빨갛게 바꾼다.
  const urgent = ms <= Math.min(10000, limitMs * 0.3);
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-bold text-ink-soft">남은 시간</Text>
        <Text
          className={`text-xl font-extrabold ${urgent ? "text-red-500" : "text-berry"}`}
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {(ms / 1000).toFixed(2)}초
        </Text>
      </View>
      <View className="h-2.5 overflow-hidden rounded-full bg-white">
        <View
          className={`h-2.5 rounded-full ${urgent ? "bg-red-400" : "bg-berry"}`}
          style={{ width: `${(ms / limitMs) * 100}%` }}
        />
      </View>
    </View>
  );
}

// 시간 초과로 기록된 답(선택 번호 -1).
export const TIMED_OUT_INDEX = -1;
