import Constants from "expo-constants";

// 개인정보처리방침 주소. 스토어 심사에 제출하는 주소와 같아야 한다.
// 아직 페이지가 없으면 임시 주소이므로, 페이지가 생기면 이 한 줄만 바꾼다.
export const PRIVACY_POLICY_URL = "https://legacyedu.co.kr/privacy";

// 앱 버전(app.json의 version).
export const APP_VERSION: string = Constants.expoConfig?.version ?? "";
