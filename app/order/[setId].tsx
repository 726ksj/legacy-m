import { friendlyOrderError, getOrderProgress, startOrderAttempt } from "../../lib/order";
import RoundExamScreen from "../../components/RoundExamScreen";
import OrderQuestion from "../../components/questions/OrderQuestion";

export default function OrderScreen() {
  return (
    <RoundExamScreen
      kind="order"
      name="순서 배열"
      getProgress={getOrderProgress}
      startAttempt={startOrderAttempt}
      friendlyError={friendlyOrderError}
      renderQuestion={({ attempt, value, setValue }) => (
        <OrderQuestion
          intro={attempt.intro}
          parts={attempt.parts}
          options={attempt.options}
          picked={attempt.answered ? attempt.selected_index : value}
          disabled={attempt.answered}
          onPick={(index) => setValue(index, true)}
        />
      )}
    />
  );
}
