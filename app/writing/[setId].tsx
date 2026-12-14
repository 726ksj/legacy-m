import { Pressable, ScrollView, View } from "react-native";
import {
  friendlyWritingError,
  getWritingProgress,
  startWritingAttempt,
} from "../../lib/writing";
import RoundExamScreen from "../../components/RoundExamScreen";
import { Text } from "../../components/AppText";

// 고른 단어 조각 번호(고른 순서대로).
const pickedIds = (value: number | number[] | undefined) => (Array.isArray(value) ? value : []);

function SecondaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{ opacity: disabled ? 0.4 : 1 }}
      className="flex-1 items-center rounded-2xl border border-line bg-white py-3"
    >
      <Text className="text-base font-bold text-ink-soft">{label}</Text>
    </Pressable>
  );
}

export default function WritingStudyScreen() {
  return (
    <RoundExamScreen
      kind="writing"
      name="어순 배열"
      getProgress={getWritingProgress}
      startAttempt={startWritingAttempt}
      friendlyError={friendlyWritingError}
      renderQuestion={({ progress, attempt, value, setValue }) => {
        const selectedIds = pickedIds(value);
        const pick = (ids: number[]) => setValue(ids, ids.length === attempt.pieces.length);
        return (
          <>
            <Text className="text-base font-bold text-ink-soft">{progress.title}</Text>

            {progress.is_late && (
              <View className="rounded-xl bg-amber-50 px-4 py-3">
                <Text className="text-base font-bold text-amber-700">지각 응시</Text>
                <Text className="mt-0.5 text-sm text-amber-700">
                  {"주차가 끝난 지 5일 이내예요.\n점수는 반영되고 지각으로 표시돼요."}
                </Text>
              </View>
            )}
            {progress.is_overdue && (
              <View className="rounded-xl bg-red-50 px-4 py-3">
                <Text className="text-base font-bold text-red-600">기한 초과</Text>
                <Text className="mt-0.5 text-sm text-red-600">
                  {"주차가 끝난 지 5일이 지났어요.\n응시는 가능하고 기한 초과로 표시돼요."}
                </Text>
              </View>
            )}

            <View className="rounded-3xl border border-line bg-white px-6 py-6 shadow-sm shadow-brand/20">
              <View className="self-start rounded-full bg-cream px-3 py-1">
                <Text className="text-sm font-bold text-berry">우리말</Text>
              </View>
              <Text className="mt-3 text-xl font-bold leading-7 text-ink">{attempt.korean}</Text>
            </View>

            {/* 내 답안 칸은 높이를 고정한다(단어를 고르는 만큼 아래 영역이 밀리지 않게). 넘치면 칸 안에서 스크롤. */}
            <View className="h-[168px] rounded-3xl border-2 border-dashed border-brand/40 bg-white px-4 py-4">
              <Text className="mb-2 text-sm font-bold text-ink-soft">내 답안</Text>
              {selectedIds.length === 0 ? (
                <Text className="text-base text-ink-soft">아래 단어를 눌러 문장을 만들어요</Text>
              ) : (
                <ScrollView nestedScrollEnabled className="flex-1">
                  <View className="flex-row flex-wrap gap-2">
                    {selectedIds.map((id) => (
                      <Pressable
                        key={id}
                        onPress={() => pick(selectedIds.filter((x) => x !== id))}
                        className="rounded-xl bg-brand px-3 py-2"
                      >
                        <Text className="text-lg font-semibold text-white">
                          {attempt.pieces.find((p) => p.id === id)?.text}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              )}
            </View>

            <View>
              <Text className="mb-2 text-sm font-bold text-ink-soft">단어 목록</Text>
              {/* 고른 단어도 자리를 그대로 두고 안 보이게만 해서, 아래 버튼들이 움직이지 않는다. */}
              <View className="flex-row flex-wrap gap-2">
                {attempt.pieces.map((piece) => {
                  const used = selectedIds.includes(piece.id);
                  return (
                    <Pressable
                      key={piece.id}
                      disabled={used || attempt.answered}
                      onPress={() => pick([...selectedIds, piece.id])}
                      style={{ opacity: used ? 0 : 1 }}
                      className="rounded-xl border border-line bg-white px-3 py-2"
                    >
                      <Text className="text-lg font-semibold text-ink">{piece.text}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </>
        );
      }}
      renderExtraActions={({ attempt, value, setValue }) => {
        const selectedIds = pickedIds(value);
        return (
          <View className="flex-row gap-3">
            <SecondaryButton
              label="단어 취소"
              disabled={selectedIds.length === 0}
              onPress={() => setValue(selectedIds.slice(0, -1), false)}
            />
            <SecondaryButton
              label="처음부터"
              disabled={selectedIds.length === 0 || attempt.answered}
              onPress={() => setValue([], false)}
            />
          </View>
        );
      }}
    />
  );
}
