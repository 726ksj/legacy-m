import { supabase } from "./supabase";
import type { TextKind } from "./memorize";

// 나만의 암기(어순·순서·문장 배열, 어법 선택): 저장해 둔 문장·문제(my_memorize_items).

export async function fetchMyItemIds(setId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("my_memorize_items")
    .select("item_id")
    .eq("set_id", setId)
    .returns<{ item_id: string }[]>();
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((row) => row.item_id));
}

export async function setMyItem(
  profileId: string,
  kind: TextKind,
  setId: string,
  itemId: string,
  saved: boolean,
): Promise<void> {
  const { error } = saved
    ? await supabase
        .from("my_memorize_items")
        .upsert(
          { profile_id: profileId, kind, set_id: setId, item_id: itemId },
          { onConflict: "profile_id,item_id", ignoreDuplicates: true },
        )
    : await supabase.from("my_memorize_items").delete().eq("item_id", itemId);
  if (error) throw new Error(error.message);
}
