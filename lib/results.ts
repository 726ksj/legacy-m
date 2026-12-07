import { supabase } from "./supabase";
import { fetchOrderOverview, type OrderOverviewRow } from "./order";
import { fetchSentenceOverview, type SentenceOverviewRow } from "./sentence";
import { fetchGrammarOverview, type GrammarOverviewRow } from "./grammar";
import { fetchWritingOverview, type WritingOverviewRow } from "./writing";
import { fetchWeeklyCourses, type TestKind } from "./weekly";
import type { SetStatus } from "./progress";

export interface TimingTag {
  label: string;
  kind: "late" | "overdue";
}

// 한 주차에 속한 시험 하나(단어장 또는 어순 배열 세트)와 내 결과.
export interface WeekTest {
  kind: TestKind;
  id: string;
  title: string;
  week: number | null;
  status: SetStatus;
  // 완료한 시험의 점수/세부/날짜. 아직 끝내지 않았으면 null.
  scoreLabel: string | null;
  // 성적 흐름 그래프용 숫자 점수. 종합 점수(1차 40% + 2차 60%)와 1차·2차 시험 점수. 끝내지 않았으면 null.
  score: number | null;
  firstScore: number | null;
  finalScore: number | null;
  date: string | null;
  timings: TimingTag[];
}

export interface CourseResults {
  // 강좌 id. 강좌 없이 개인 배정된 단어장은 "personal".
  key: string;
  label: string;
  startDate: string | null;
  // 강사가 설정한 기간(주). 설정이 없으면 시험이 등록된 가장 큰 주차까지.
  totalWeeks: number;
  currentWeek: number | null;
  tests: WeekTest[];
}

export const PERSONAL_KEY = "personal";
// 주차가 지정되지 않은 시험을 모아 보는 주차 값.
export const NO_WEEK = 0;

interface VocabAssignmentRow {
  course_id: string | null;
  vocab_sets: { id: string; title: string; week: number | null } | null;
}

const TIMING_LABEL = { late: "지각", overdue: "기한 초과" } as const;

const kindOf = (row: {
  is_late: boolean;
  is_overdue: boolean;
}): TimingTag["kind"] | null =>
  row.is_overdue ? "overdue" : row.is_late ? "late" : null;

// 단어 시험에서 기한이 걸린 회차(1차 시험, 2차 시험).
const EXAM_PREFIX: Record<number, string> = { 1: "1차 ", 3: "2차 " };

// 수강 중인 강좌별로 주차에 속한 모든 시험과 내 결과를 모아 온다.
export async function fetchCourseResults(): Promise<CourseResults[]> {
  const [
    courses,
    { data: assignments },
    { data: vocabResults },
    { data: vocabAttempts },
    writingOverview,
    orderOverview,
    sentenceOverview,
    grammarOverview,
  ] = await Promise.all([
    fetchWeeklyCourses(),
    supabase
      .from("vocab_assignments")
      .select("course_id, vocab_sets(id, title, week)")
      .returns<VocabAssignmentRow[]>(),
    supabase
      .from("vocab_test_results")
      .select("vocab_set_id, score, total_count, correct_count, tested_at")
      .order("tested_at", { ascending: false }),
    supabase
      .from("vocab_test_attempts")
      .select("vocab_set_id, round_no, status, score, is_late, is_overdue")
      .order("round_no", { ascending: true }),
    // 순서 배열은 정답이 걸려 있어 서버 함수로만 진행 상황을 받는다. 불러오지 못해도
    // 나머지 결과는 보여 준다.
    fetchWritingOverview().catch(() => [] as WritingOverviewRow[]),
    fetchOrderOverview().catch(() => [] as OrderOverviewRow[]),
    fetchSentenceOverview().catch(() => [] as SentenceOverviewRow[]),
    fetchGrammarOverview().catch(() => [] as GrammarOverviewRow[]),
  ]);

  const vocabResultBySet = new Map<
    string,
    { score: number; total: number; correct: number; at: string }
  >();
  for (const r of vocabResults ?? []) {
    if (!vocabResultBySet.has(r.vocab_set_id)) {
      vocabResultBySet.set(r.vocab_set_id, {
        score: r.score,
        total: r.total_count,
        correct: r.correct_count,
        at: r.tested_at,
      });
    }
  }
  // 응시 기록이 있는 세트(진행 중 판단)와 지각/기한 초과 표시.
  // 단어의 1차·2차 시험 점수(완료한 회차만).
  const vocabRoundScore = new Map<string, { first: number | null; final: number | null }>();
  for (const row of vocabAttempts ?? []) {
    if (row.status !== "completed" || (row.round_no !== 1 && row.round_no !== 3)) continue;
    const entry = vocabRoundScore.get(row.vocab_set_id) ?? { first: null, final: null };
    if (row.round_no === 1) entry.first = Number(row.score);
    else entry.final = Number(row.score);
    vocabRoundScore.set(row.vocab_set_id, entry);
  }
  const vocabStarted = new Set<string>();
  const vocabTimings = new Map<string, TimingTag[]>();
  for (const row of vocabAttempts ?? []) {
    vocabStarted.add(row.vocab_set_id);
    if (row.round_no !== 1 && row.round_no !== 3) continue;
    const kind = kindOf(row);
    if (!kind) continue;
    const tags = vocabTimings.get(row.vocab_set_id) ?? [];
    tags.push({
      label: `${EXAM_PREFIX[row.round_no]}${TIMING_LABEL[kind]}`,
      kind,
    });
    vocabTimings.set(row.vocab_set_id, tags);
  }
  const vocabTest = (
    set: NonNullable<VocabAssignmentRow["vocab_sets"]>,
  ): WeekTest => {
    const result = vocabResultBySet.get(set.id);
    return {
      kind: "vocab",
      id: set.id,
      title: set.title,
      week: set.week,
      status: result
        ? "completed"
        : vocabStarted.has(set.id)
          ? "in_progress"
          : "not_started",
      scoreLabel: result ? `${result.score}점` : null,
      score: result ? Number(result.score) : null,
      firstScore: vocabRoundScore.get(set.id)?.first ?? null,
      finalScore: vocabRoundScore.get(set.id)?.final ?? null,
      date: result?.at ?? null,
      timings: vocabTimings.get(set.id) ?? [],
    };
  };

  const orderTest = (row: OrderOverviewRow): WeekTest => {
    const kind = row.is_overdue ? "overdue" : row.is_late ? "late" : null;
    return {
      kind: "order",
      id: row.id,
      title: row.title,
      week: row.week,
      status: row.completed
        ? "completed"
        : row.answered > 0
          ? "in_progress"
          : "not_started",
      scoreLabel: row.completed ? `${row.score}점` : null,
      score: row.completed && row.score !== null ? Number(row.score) : null,
      firstScore: row.completed ? row.first_score : null,
      finalScore: row.completed ? row.final_score : null,
      date: row.completed_at,
      timings: kind ? [{ label: TIMING_LABEL[kind], kind }] : [],
    };
  };

  const writingTest = (row: WritingOverviewRow): WeekTest => ({
    ...orderTest(row as unknown as OrderOverviewRow),
    kind: "writing",
  });

  const sentenceTest = (row: SentenceOverviewRow): WeekTest => ({
    ...orderTest(row as unknown as OrderOverviewRow),
    kind: "sentence",
  });

  const grammarTest = (row: GrammarOverviewRow): WeekTest => ({
    ...orderTest(row as unknown as OrderOverviewRow),
    kind: "grammar",
  });

  const finish = (
    base: Omit<CourseResults, "totalWeeks" | "tests">,
    totalWeeks: number | null,
    tests: WeekTest[],
  ): CourseResults => ({
    ...base,
    totalWeeks: Math.max(
      totalWeeks ?? 0,
      ...tests.map((t) => t.week ?? 0),
    ),
    tests,
  });

  const result: CourseResults[] = courses.map((course) => {
    const tests: WeekTest[] = [
      ...(assignments ?? [])
        .filter((a) => a.course_id === course.course_id && a.vocab_sets)
        .map((a) => vocabTest(a.vocab_sets!)),
      ...writingOverview
        .filter((o) => o.course_id === course.course_id)
        .map(writingTest),
      ...orderOverview
        .filter((o) => o.course_id === course.course_id)
        .map(orderTest),
      ...sentenceOverview
        .filter((o) => o.course_id === course.course_id)
        .map(sentenceTest),
      ...grammarOverview
        .filter((o) => o.course_id === course.course_id)
        .map(grammarTest),
    ];
    return finish(
      {
        key: course.course_id,
        label: `[${course.subject}] ${course.title}`,
        startDate: course.start_date,
        currentWeek: course.current_week,
      },
      course.total_weeks,
      tests,
    );
  });

  // 강좌 없이 개인에게 배정된 단어장.
  const personal = (assignments ?? [])
    .filter((a) => a.course_id === null && a.vocab_sets)
    .map((a) => vocabTest(a.vocab_sets!));
  if (personal.length > 0) {
    result.push(
      finish(
        {
          key: PERSONAL_KEY,
          label: "개인 배정 단어장",
          startDate: null,
          currentWeek: null,
        },
        null,
        personal,
      ),
    );
  }

  return result;
}

// 처음 보여 줄 주차: 이번 주차. 모르거나 범위를 벗어나면 시험이 있는 가장 최근 주차.
export function defaultWeek(course: CourseResults): number {
  const { currentWeek, totalWeeks } = course;
  if (currentWeek !== null && currentWeek >= 1 && currentWeek <= totalWeeks) {
    return currentWeek;
  }
  if (currentWeek !== null && currentWeek > totalWeeks && totalWeeks >= 1) {
    return totalWeeks;
  }
  const withTests = course.tests
    .map((t) => t.week)
    .filter((w): w is number => w !== null);
  return withTests.length > 0 ? Math.max(...withTests) : 1;
}

// 한 주차에 속한 시험. week가 NO_WEEK(0)이면 주차가 지정되지 않은 시험.
export const testsOfWeek = (course: CourseResults, week: number) =>
  course.tests
    .filter((t) => (t.week ?? NO_WEEK) === week)
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));

// 강좌 시작일 기준 주차의 기간 "10.12 ~ 10.18". 시작일이 없으면 null.
export function weekRange(startDate: string | null, week: number) {
  if (!startDate) return null;
  const [y, m, d] = startDate.split("-").map(Number);
  const fmt = (offset: number) => {
    const date = new Date(Date.UTC(y, m - 1, d + offset));
    return `${String(date.getUTCMonth() + 1).padStart(2, "0")}.${String(
      date.getUTCDate(),
    ).padStart(2, "0")}`;
  };
  return `${fmt((week - 1) * 7)} ~ ${fmt((week - 1) * 7 + 6)}`;
}
