import "../global.css";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FONT, Text } from "../components/AppText";
import { captureError, wrapRoot } from "../lib/monitoring";
import { colors } from "../lib/theme";
import { submitLeftExams } from "../lib/leftExams";
import { supabase } from "../lib/supabase";

// 남은 시험을 제출하느라 앱이 열리지 않는 일이 없게, 이 시간이 지나면 화면을 연다.
const LAUNCH_TIMEOUT_MS = 5000;

// 앱을 켤 때 도중에 나간 시험을 먼저 제출한다. 끝나야(또는 시간이 지나야) true.
function useLeftExamsSubmitted() {
  const [done, setDone] = useState(false);

  useEffect(() => {
    let launching = true;
    const open = () => {
      launching = false;
      setDone(true);
    };
    const timeout = setTimeout(open, LAUNCH_TIMEOUT_MS);
    supabase.auth
      .getSession()
      .then(({ data: { session } }) =>
        session ? submitLeftExams(() => launching) : undefined,
      )
      // 제출하지 못한 시험은 시험 현황 화면에서 다시 제출한다.
      .catch(() => {})
      .finally(() => {
        clearTimeout(timeout);
        open();
      });
    return () => clearTimeout(timeout);
  }, []);

  return done;
}

// 화면을 그리다 예상하지 못한 오류가 나도 빈 화면 대신 안내와 다시 시도 버튼을 보여 준다.
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<unknown> }) {
  useEffect(() => {
    captureError(error);
  }, [error]);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, backgroundColor: colors.blush }}>
      <Text className="text-xl font-extrabold text-ink">문제가 생겼어요</Text>
      <Text className="mt-2 text-center text-base text-ink-soft">
        잠시 후 다시 시도해 주세요. 계속되면 선생님께 알려 주세요.
      </Text>
      <Pressable
        onPress={() => void retry()}
        style={{ marginTop: 24, borderRadius: 16, backgroundColor: colors.brand, paddingHorizontal: 32, paddingVertical: 14 }}
      >
        <Text className="text-lg font-bold text-white">다시 시도</Text>
      </Pressable>
    </View>
  );
}

function RootLayout() {
  // 앱 글꼴(Pretendard)을 불러온 뒤에 화면을 그린다.
  const [fontsLoaded, fontError] = useFonts({
    [FONT.regular]: require("../assets/fonts/Pretendard-Regular.otf"),
    [FONT.medium]: require("../assets/fonts/Pretendard-Medium.otf"),
    [FONT.semibold]: require("../assets/fonts/Pretendard-SemiBold.otf"),
    [FONT.bold]: require("../assets/fonts/Pretendard-Bold.otf"),
    [FONT.extrabold]: require("../assets/fonts/Pretendard-ExtraBold.otf"),
  });

  const submitted = useLeftExamsSubmitted();

  // 글꼴을 못 불러와도(fontError) 시스템 글꼴로 앱은 계속 쓸 수 있게 한다.
  // 글꼴을 불러오거나 남은 시험을 제출하는 동안(최대 5초) 빈 화면 대신 로딩 표시를 보여 준다.
  if ((!fontsLoaded && !fontError) || !submitted) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.blush }}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaProvider>
  );
}

export default wrapRoot(RootLayout);
