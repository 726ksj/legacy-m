import {
  friendlyWritingError,
  getWritingProgress,
  startWritingAttempt,
} from "../../lib/writing";
import RoundExamScreen from "../../components/RoundExamScreen";
import TimingNotice from "../../components/TimingNotice";
import WritingQuestion, { WritingActions } from "../../components/questions/WritingQuestion";
import { Text } from "../../components/AppText";

// 고른 단어 조각 번호(고른 순서대로).
const pickedIds = (value: number | number[] | undefined) => (Array.isArray(value) ? value : []);

export default function WritingStudyScreen() {
  return (
    <RoundExamScreen
      kind="writing"
      name="어순 배열"
      getProgress={getWritingProgress}
      startAttempt={startWritingAttempt}
      friendlyError={friendlyWritingError}
      renderQuestion={({ progress, attempt, value, setValue }) => (
        <>
          <Text className="text-base font-bold text-ink-soft">{progress.title}</Text>

          {progress.is_late && <TimingNotice kind="late" />}
          {progress.is_overdue && <TimingNotice kind="overdue" />}

          <WritingQuestion
            korean={attempt.korean}
            pieces={attempt.pieces}
            selectedIds={pickedIds(value)}
            disabled={attempt.answered}
            onPick={setValue}
          />
        </>
      )}
      renderExtraActions={({ attempt, value, setValue }) => (
        <WritingActions
          selectedIds={pickedIds(value)}
          disabled={attempt.answered}
          onPick={setValue}
        />
      )}
    />
  );
}
