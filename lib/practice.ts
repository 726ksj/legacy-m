import type { AttemptQuestion } from "./test";

// 암기 연습: 단어(VOCA) 테스트와 같은 4지선다 자체 시험. 점수는 매기지만 저장하지 않고
// 성적에도 반영하지 않으므로, 문제와 보기는 앱에서 바로 만들고 채점한다.
// 문제는 "나만의 암기"에 저장한 단어에서만 내고, 오답 보기는 그 단어장 전체 단어의 뜻에서 가져온다.

export interface PracticeWord {
  id: string;
  word: string;
  meaning: string;
  example: string | null;
  example_meaning: string | null;
}

// 저장한 단어 중 무작위로 이 개수까지 낸다.
export const PRACTICE_MAX_QUESTIONS = 30;

const meaningKey = (meaning: string) => meaning.trim().toLowerCase();

// 단어장 전체에 뜻이 서로 다른 단어가 4개 이상이어야 보기를 만들 수 있다(단어 테스트와 같은 조건).
export function canPractice(pool: PracticeWord[]): boolean {
  return new Set(pool.map((word) => meaningKey(word.meaning))).size >= 4;
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// 무작위로 고른 저장 단어(targets)마다 문제 하나: 정답 뜻 + 단어장 전체(pool)의 다른 단어에서
// 가져온 서로 다른 오답 뜻 3개를 섞는다.
export function buildPracticeQuestions(
  targets: PracticeWord[],
  pool: PracticeWord[],
): AttemptQuestion[] {
  return shuffle(targets)
    .slice(0, PRACTICE_MAX_QUESTIONS)
    .map((word, i) => {
      const correct = word.meaning.trim();
      const seen = new Set([meaningKey(correct)]);
      const wrong: string[] = [];
      for (const other of shuffle(pool)) {
        const key = meaningKey(other.meaning);
        if (seen.has(key)) continue;
        seen.add(key);
        wrong.push(other.meaning.trim());
        if (wrong.length === 3) break;
      }
      const choices = shuffle([correct, ...wrong]);
      return {
        position: i + 1,
        word: word.word,
        choices,
        selected_index: null,
        is_correct: null,
        correct_index: choices.indexOf(correct),
        example: word.example,
        example_meaning: word.example_meaning,
      };
    });
}

// 점수: 정답 비율 × 100, 소수 첫째 자리까지(단어 테스트와 같다).
export function practiceScore(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((correct * 1000) / total) / 10;
}
