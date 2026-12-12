import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "./AppText";

// 문제당 제한 시간(초).
export const QUESTION_SECONDS = 10;

// 4지선다 문제의 제한 시간. 남은 시간을 0.01초 단위로 보여 주고, 0이 되면 onExpire를 한 번 부른다
// (시간 초과 = 자동 오답). resetKey가 바뀌면(다음 문제) 다시 10초부터 센다.
// running이 false인 동안(답을 확정하는 중·이미 답한 뒤)에는 멈춘다.
// 시간 초과 제출이 실패해 아직 답이 확정되지 않았다면(running이 다시 true), 2초마다 다시 제출한다.
// 남은 시간은 기기 시각으로 다시 재므로 화면이 잠깐 멈춰도 어긋나지 않는다.
export default function QuestionTimer({
  resetKey,
  running,
  onExpire,
}: {
  resetKey: string | number;
  running: boolean;
  onExpire: () => void;
}) {
  const limitMs = QUESTION_SECONDS * 1000;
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

  const urgent = ms <= 3000;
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
