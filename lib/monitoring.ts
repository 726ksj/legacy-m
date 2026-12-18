import * as Sentry from "@sentry/react-native";

// 오류 수집(Sentry). EXPO_PUBLIC_SENTRY_DSN이 없으면 아무 일도 하지 않는다(개발·테스트용 빌드).
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

export const monitoringEnabled = Boolean(dsn);

if (dsn) {
  Sentry.init({
    dsn,
    // 개발 중에는 보내지 않는다.
    enabled: !__DEV__,
    // 성능 추적은 쓰지 않고 오류만 모은다(학생 개인정보가 담길 수 있는 화면 캡처·세션 기록도 끈다).
    tracesSampleRate: 0,
    sendDefaultPii: false,
  });
}

export const captureError = (error: unknown) => {
  if (dsn) Sentry.captureException(error);
};

export const wrapRoot = <T extends React.ComponentType<any>>(component: T): T =>
  (dsn ? Sentry.wrap(component) : component) as T;
