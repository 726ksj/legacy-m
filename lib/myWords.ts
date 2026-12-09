import { supabase } from "./supabase";

// 나만의 암기: 학생이 단어장 보기에서 골라 담아 둔 단어(vocab_my_words).

// 이 단어장에서 담아 둔 단어 id들. 아직 목록을 읽을 수 없으면(예: 서버 준비 전) 빈 목록으로 본다.
export async function fetchMyWordIds(setId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("vocab_my_words")
    .select("word_id")
    .eq("vocab_set_id", setId)
    .returns<{ word_id: string }[]>();
  if (error) return new Set();
  return new Set((data ?? []).map((row) => row.word_id));
}

// 이 단어장의 나만의 암기를 `selected`로 맞춘다: 새로 고른 단어는 담고, 뺀 단어는 지운다.
export async function saveMyWords(
  profileId: string,
  setId: string,
  selected: Set<string>,
  saved: Set<string>,
): Promise<void> {
  const toAdd = [...selected].filter((id) => !saved.has(id));
  const toRemove = [...saved].filter((id) => !selected.has(id));

  if (toAdd.length > 0) {
    const { error } = await supabase.from("vocab_my_words").upsert(
      toAdd.map((wordId) => ({ profile_id: profileId, word_id: wordId, vocab_set_id: setId })),
      { onConflict: "profile_id,word_id", ignoreDuplicates: true },
    );
    if (error) throw error;
  }
  if (toRemove.length > 0) {
    const { error } = await supabase
      .from("vocab_my_words")
      .delete()
      .eq("vocab_set_id", setId)
      .in("word_id", toRemove);
    if (error) throw error;
  }
}
