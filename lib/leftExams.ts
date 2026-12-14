import { getTestStatus, submitRound, submitVocabAttempt } from "./test";
import { fetchWeeklyCourses } from "./weekly";

// 시험을 보던 중에 앱을 끄거나 나가서 남은 회차를 제출한다(푼 데까지 채점해 점수를 저장).
// 앱을 새로 켰을 때만 부른다: 이때 남아 있는 진행 중 회차는 모두 도중에 나간 시험이다.
// stillLaunching이 false가 되면(화면이 이미 열렸으면) 새로 시작한 시험일 수 있어 더 제출하지 않는다.
export async function submitLeftExams(stillLaunching: () => boolean): Promise<void> {
  const courses = await fetchWeeklyCourses();
  // "in_progress"에는 다음 시험을 기다리는 세트도 있어서, 회차 현황에서 풀던 회차를 확인한다.
  const started = courses
    .flatMap((course) => course.tasks)
    .filter((task) => task.status === "in_progress");

  await Promise.allSettled(
    started.map(async ({ kind, id }) => {
      const status = await getTestStatus(id, kind);
      const round = status.rounds.find((item) => item.status === "in_progress");
      if (!round || !stillLaunching()) return;
      if (kind !== "vocab") await submitRound(kind, id, round.round_no);
      else if (round.attempt_id) await submitVocabAttempt(round.attempt_id);
    }),
  );
}
