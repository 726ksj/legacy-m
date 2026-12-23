import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, View } from "react-native";
import { Text } from "../../components/AppText";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { Ionicons } from "@expo/vector-icons";
import ConfirmModal from "../../components/ConfirmModal";
import {
  cancelAccountDeletion,
  getDeletionRequest,
  requestAccountDeletion,
} from "../../lib/account";
import { APP_VERSION, PRIVACY_POLICY_URL } from "../../lib/appInfo";
import { clearPendingAnswers } from "../../lib/savedAnswers";
import { supabase } from "../../lib/supabase";
import { colors } from "../../lib/theme";
import ScreenHeader from "../../components/ScreenHeader";

export default function SettingsScreen() {
  const [name, setName] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // 대기 중인 계정 삭제 요청의 요청 시각. 없으면 null.
  const [deletionAt, setDeletionAt] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      router.replace("/login");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("name, username")
      .eq("id", session.user.id)
      .single();

    setName(profile?.name ?? null);
    setUsername(profile?.username ?? null);
    // 삭제 요청 상태를 못 불러와도 설정 화면은 보여 준다.
    setDeletionAt(await getDeletionRequest().catch(() => null));
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const logout = async () => {
    await clearPendingAnswers();
    await supabase.auth.signOut();
    router.replace("/login");
  };

  // Alert.alert는 웹에서 동작하지 않아 웹은 브라우저 확인창을 쓴다.
  const handleLogout = () => {
    if (Platform.OS === "web") {
      if (window.confirm("로그아웃 하시겠어요?")) void logout();
      return;
    }
    Alert.alert("로그아웃", "로그아웃 하시겠어요?", [
      { text: "취소", style: "cancel" },
      { text: "로그아웃", style: "destructive", onPress: () => void logout() },
    ]);
  };

  const openPrivacy = () => {
    Linking.openURL(PRIVACY_POLICY_URL).catch(() =>
      setNotice("개인정보처리방침을 열지 못했어요. 잠시 후 다시 시도해 주세요."),
    );
  };

  const requestDeletion = async () => {
    setConfirmDelete(false);
    setBusy(true);
    setNotice(null);
    try {
      setDeletionAt(await requestAccountDeletion());
    } catch {
      setNotice("삭제 요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  const cancelDeletion = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await cancelAccountDeletion();
      setDeletionAt(null);
    } catch {
      setNotice("요청을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-blush">
        <ScreenHeader title="설정" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand} />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-blush">
      <ScreenHeader title="설정" />
      <ScrollView className="flex-1" contentContainerClassName="px-6 pb-10">
        <View className="mt-6 rounded-3xl border border-line bg-white px-5 py-5 shadow-sm shadow-brand/20">
          <Text className="text-lg font-bold text-ink">{name ?? "회원"}</Text>
          {username && <Text className="mt-1 text-base text-ink-soft">@{username}</Text>}
        </View>

        <View className="mt-5 overflow-hidden rounded-3xl border border-line bg-white">
          <SettingRow icon="key-outline" label="비밀번호 변경" onPress={() => router.push("/password")} />
          <SettingRow icon="document-text-outline" label="개인정보처리방침" onPress={openPrivacy} />
          <View className="flex-row items-center justify-between px-5 py-4">
            <Text className="text-base font-medium text-ink">앱 버전</Text>
            <Text className="text-base text-ink-soft">{APP_VERSION || "-"}</Text>
          </View>
        </View>

        {notice && (
          <View className="mt-4 rounded-xl bg-red-50 px-4 py-3">
            <Text className="text-base font-semibold text-red-500">{notice}</Text>
          </View>
        )}

        <Pressable
          onPress={handleLogout}
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
          className="mt-5 items-center rounded-2xl border border-line bg-white py-4"
        >
          <Text className="text-base font-bold text-red-500">로그아웃</Text>
        </Pressable>

        {deletionAt ? (
          <View className="mt-8 items-center gap-2 px-2">
            <Text className="text-center text-sm text-ink-soft">
              계정 삭제를 요청했어요. 학원에서 확인한 뒤 삭제해 드려요.
            </Text>
            <Pressable onPress={cancelDeletion} disabled={busy} hitSlop={8}>
              <Text className="text-sm font-semibold text-brand underline">
                {busy ? "처리 중..." : "삭제 요청 취소"}
              </Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setConfirmDelete(true)} disabled={busy} hitSlop={8} className="mt-8 items-center">
            <Text className="text-sm text-ink-soft underline">{busy ? "처리 중..." : "계정 삭제 요청"}</Text>
          </Pressable>
        )}
      </ScrollView>

      <ConfirmModal
        visible={confirmDelete}
        message={"계정 삭제를 요청할까요?\n학원에서 확인한 뒤 계정과 학습 기록이 삭제돼요."}
        yesLabel="요청"
        noLabel="취소"
        onYes={requestDeletion}
        onNo={() => setConfirmDelete(false)}
      />
    </View>
  );
}

function SettingRow({
  icon,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      className="flex-row items-center justify-between border-b border-line px-5 py-4"
    >
      <View className="flex-row items-center gap-3">
        <Ionicons name={icon} size={20} color="#90243b" />
        <Text className="text-base font-medium text-ink">{label}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#b9a0a8" />
    </Pressable>
  );
}
