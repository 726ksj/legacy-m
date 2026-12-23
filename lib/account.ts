import { supabase } from "./supabase";

// 비밀번호 규칙은 웹 회원가입과 같다: 8자 이상, 영문과 숫자를 모두 포함.
export const isValidPassword = (password: string) =>
  /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password);

export type ChangePasswordResult = "ok" | "wrong_current" | "failed";

// 현재 비밀번호를 한 번 더 확인한 뒤 새 비밀번호로 바꾼다.
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResult> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const email = session?.user.email;
  if (!email) return "failed";

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });
  if (verifyError) {
    // 서버에 닿지 못한 경우와 비밀번호가 틀린 경우를 구분한다.
    return verifyError.status === 400 ? "wrong_current" : "failed";
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return error ? "failed" : "ok";
}

// 대기 중인 계정 삭제 요청의 요청 시각(없으면 null).
export async function getDeletionRequest(): Promise<string | null> {
  const { data, error } = await supabase.rpc("get_account_deletion_request");
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
}

export async function requestAccountDeletion(): Promise<string | null> {
  const { data, error } = await supabase.rpc("request_account_deletion");
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
}

export async function cancelAccountDeletion(): Promise<void> {
  const { error } = await supabase.rpc("cancel_account_deletion_request");
  if (error) throw new Error(error.message);
}
