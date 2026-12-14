import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "./AppText";

function Button({
  label,
  primary,
  disabled,
  loading,
  onPress,
}: {
  label: string;
  primary?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={{ opacity: disabled ? 0.4 : 1 }}
      className={`flex-1 items-center rounded-2xl py-4 ${
        primary ? "bg-brand shadow-md shadow-brand/40" : "border border-line bg-white"
      }`}
    >
      {loading ? (
        <ActivityIndicator color="#ffffff" />
      ) : (
        <Text className={`text-lg font-bold ${primary ? "text-white" : "text-ink-soft"}`}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// 시험 하단 버튼: 이전/다음으로 오가며 풀고, 마지막 문제에서 한 번 더 확인한 뒤 제출한다.
export default function ExamActions({
  position,
  total,
  unanswered,
  submitting,
  onMove,
  onSubmit,
}: {
  // 지금 문제(0부터).
  position: number;
  total: number;
  unanswered: number;
  submitting: boolean;
  onMove: (position: number) => void;
  onSubmit: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setConfirming(false), [position]);
  const isLast = position >= total - 1;

  if (confirming) {
    return (
      <View className="gap-3">
        <Text className="text-center text-base font-semibold text-ink">
          {unanswered > 0
            ? `안 푼 문제가 ${unanswered}개 있어요.\n지금 제출하면 오답 처리돼요.`
            : "제출하면 답을 고칠 수 없어요."}
        </Text>
        <View className="flex-row gap-3">
          <Button label="계속 풀기" disabled={submitting} onPress={() => setConfirming(false)} />
          <Button label="제출" primary loading={submitting} onPress={onSubmit} />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-row gap-3">
      <Button
        label="이전"
        disabled={position <= 0 || submitting}
        onPress={() => onMove(position - 1)}
      />
      <Button
        label={isLast ? "제출하기" : "다음"}
        primary
        loading={submitting}
        onPress={() => (isLast ? setConfirming(true) : onMove(position + 1))}
      />
    </View>
  );
}
