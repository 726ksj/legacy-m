import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { router } from "expo-router";
import { FONT, Text } from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { changePassword, isValidPassword } from "../lib/account";
import { colors } from "../lib/theme";

function Field({
  label,
  focused,
  ...props
}: React.ComponentProps<typeof TextInput> & { label: string; focused: boolean }) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-bold uppercase tracking-wider text-ink-soft">{label}</Text>
      <TextInput
        placeholderTextColor={colors.inkMuted}
        style={{ fontFamily: FONT.medium }}
        className={`rounded-2xl bg-blush px-4 py-4 text-lg text-ink border-2 ${
          focused ? "border-brand bg-white" : "border-transparent"
        }`}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
      />
    </View>
  );
}

export default function PasswordScreen() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [focused, setFocused] = useState<"current" | "next" | "again" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (saving) return;
    setError(null);
    if (!current) return setError("현재 비밀번호를 입력해 주세요.");
    if (!isValidPassword(next)) return setError("새 비밀번호는 8자 이상, 영문과 숫자를 모두 포함해야 해요.");
    if (next !== again) return setError("새 비밀번호가 서로 달라요.");
    if (next === current) return setError("현재 비밀번호와 다른 비밀번호를 입력해 주세요.");
    setSaving(true);
    try {
      const result = await changePassword(current, next);
      if (result === "ok") setDone(true);
      else if (result === "wrong_current") setError("현재 비밀번호가 맞지 않아요.");
      else setError("비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.");
    } catch {
      setError("비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title="비밀번호 변경" back />
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView className="flex-1" contentContainerClassName="px-6 py-6 gap-5" keyboardShouldPersistTaps="handled">
          {done ? (
            <View className="items-center gap-4 rounded-3xl border border-line bg-white px-5 py-8">
              <Text className="text-lg font-bold text-ink">비밀번호를 바꿨어요.</Text>
              <Pressable
                onPress={() => router.back()}
                className="rounded-2xl bg-brand px-8 py-3"
                style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
              >
                <Text className="text-base font-bold text-white">확인</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View className="gap-5 rounded-3xl border border-line bg-white px-5 py-5">
                <Field
                  label="현재 비밀번호"
                  value={current}
                  onChangeText={setCurrent}
                  onFocus={() => setFocused("current")}
                  onBlur={() => setFocused(null)}
                  focused={focused === "current"}
                  autoComplete="current-password"
                />
                <Field
                  label="새 비밀번호"
                  value={next}
                  onChangeText={setNext}
                  onFocus={() => setFocused("next")}
                  onBlur={() => setFocused(null)}
                  focused={focused === "next"}
                  autoComplete="new-password"
                  placeholder="8자 이상, 영문+숫자"
                />
                <Field
                  label="새 비밀번호 확인"
                  value={again}
                  onChangeText={setAgain}
                  onFocus={() => setFocused("again")}
                  onBlur={() => setFocused(null)}
                  focused={focused === "again"}
                  autoComplete="new-password"
                  returnKeyType="done"
                  onSubmitEditing={submit}
                />
              </View>
              {error && (
                <View className="rounded-xl bg-red-50 px-4 py-3">
                  <Text className="text-base font-semibold text-red-500">{error}</Text>
                </View>
              )}
              <Pressable
                onPress={submit}
                disabled={saving}
                className="items-center rounded-2xl bg-brand py-4"
                style={({ pressed }) => ({ opacity: pressed || saving ? 0.7 : 1 })}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text className="text-lg font-bold text-white">비밀번호 변경</Text>
                )}
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
