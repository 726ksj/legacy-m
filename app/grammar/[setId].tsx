import {
  friendlyGrammarError,
  getGrammarProgress,
  startGrammarAttempt,
} from "../../lib/grammar";
import RoundExamScreen from "../../components/RoundExamScreen";
import GrammarQuestion from "../../components/questions/GrammarQuestion";

export default function GrammarScreen() {
  return (
    <RoundExamScreen
      kind="grammar"
      name="어법 선택"
      getProgress={getGrammarProgress}
      startAttempt={startGrammarAttempt}
      friendlyError={friendlyGrammarError}
      renderQuestion={({ attempt, value, setValue }) => (
        <GrammarQuestion
          before={attempt.before}
          after={attempt.after}
          options={attempt.options}
          picked={attempt.answered ? attempt.selected_index : value}
          disabled={attempt.answered}
          onPick={(index) => setValue(index, true)}
        />
      )}
    />
  );
}
