import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "./AppText";
import type { TestTimer } from "../lib/testTimer";

// 남은 시간 글자. 초 단위로 올림해서 "6분 20초", "42초"처럼 보여 준다(0초가 되기 전까지는 0초로 보이지 않는다).
// 강사가 초로 정한 값을 학생이 보기 편하게 바꾼 것이다.
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return `${seconds}초`;
  return seconds === 0 ? `${minutes}분` : `${minutes}분 ${seconds}초`;
}

// 남은 시간 글자와 막대.
function TimerView({ ms, limitMs }: { ms: number; limitMs: number }) {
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
          {formatRemaining(ms)}
        </Text>
      </View>
      <View className="h-2.5 overflow-hidden rounded-full bg-white">
        <View
          className={`h-2.5 rounded-full ${urgent ? "bg-red-400" : "bg-berry"}`}
          style={{ width: `${Math.max(0, Math.min(1, ms / limitMs)) * 100}%` }}
        />
      </View>
    </View>
  );
}

// 시험 전체 남은 시간. 종료 시각(deadline)으로 다시 재므로 문제를 넘기거나 화면이 다시 그려져도 이어진다.
// 시간이 다 되면 onExpire를 부르고, 제출에 실패해 화면이 그대로면 2초마다 다시 부른다.
function Countdown({
  timer,
  onExpire,
}: {
  timer: TestTimer;
  onExpire: () => void;
}) {
  const [ms, setMs] = useState(() => Math.max(0, timer.deadline - Date.now()));
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    let retry: ReturnType<typeof setInterval> | null = null;
    const tick = () => {
      const left = Math.max(0, timer.deadline - Date.now());
      setMs(left);
      if (left <= 0 && retry === null) {
        clearInterval(interval);
        onExpireRef.current();
        retry = setInterval(() => onExpireRef.current(), 2000);
      }
    };
    // 화면 갱신은 50ms면 충분하다(10ms는 저사양 기기에서 배터리와 렌더링 부담).
    const interval = setInterval(tick, 50);
    tick();
    return () => {
      clearInterval(interval);
      if (retry) clearInterval(retry);
    };
  }, [timer.deadline]);

  return <TimerView ms={ms} limitMs={timer.seconds * 1000} />;
}

export default function TestTimerBar({
  timer,
  onExpire,
}: {
  // undefined면 설정을 불러오는 중(같은 높이를 비워 둔다), null이면 제한 시간 없음.
  timer: TestTimer | null | undefined;
  onExpire: () => void;
}) {
  if (timer === undefined) return <View style={{ height: 46 }} />;
  if (timer === null) return null;
  return <Countdown timer={timer} onExpire={onExpire} />;
}
