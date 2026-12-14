import {
  friendlySentenceError,
  getSentenceProgress,
  startSentenceAttempt,
} from "../../lib/sentence";
import RoundExamScreen from "../../components/RoundExamScreen";
import SentenceQuestion from "../../components/questions/SentenceQuestion";

export default function SentenceScreen() {
  return (
    <RoundExamScreen
      kind="sentence"
      name="문장 배열"
      getProgress={getSentenceProgress}
      startAttempt={startSentenceAttempt}
      friendlyError={friendlySentenceError}
      renderQuestion={({ attempt, value, setValue }) => (
        <SentenceQuestion
          intro={attempt.intro}
          sentences={attempt.sentences}
          picked={
            attempt.answered ? (attempt.selected_order ?? []) : Array.isArray(value) ? value : []
          }
          disabled={attempt.answered}
          onPick={setValue}
        />
      )}
    />
  );
}
