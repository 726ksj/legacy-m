import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./AppText";

const NOTICE = {
  overdue: {
    title: "기한 초과",
    message: "응시할 수 있고 점수는 반영돼요.",
    box: "border-red-300 bg-red-100",
    text: "text-red-600",
    icon: "#dc2626",
  },
  late: {
    title: "지각 응시",
    message: "지각 표시되고 점수는 반영돼요.",
    box: "border-amber-300 bg-amber-100",
    text: "text-amber-700",
    icon: "#b45309",
  },
};

// 시험 기한 안내: 한 줄 높이의 작은 상자지만 제목은 크고 진하게 보여 준다.
export default function TimingNotice({ kind }: { kind: keyof typeof NOTICE }) {
  const notice = NOTICE[kind];
  return (
    <View className={`flex-row items-center gap-2 rounded-xl border px-4 py-1.5 ${notice.box}`}>
      <Ionicons name="alert-circle" size={20} color={notice.icon} />
      <Text className={`text-lg font-extrabold ${notice.text}`}>{notice.title}</Text>
      <Text className={`flex-1 text-sm font-semibold ${notice.text}`}>{notice.message}</Text>
    </View>
  );
}
