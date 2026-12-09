import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from "react-native-svg";
import { FONT } from "./AppText";
import { colors } from "../lib/theme";

// 오각형(방사형) 점수 그래프. 축은 labels 순서대로 맨 위에서 시작해 시계 방향으로 놓이고,
// 중심이 0점, 바깥 꼭짓점이 100점이다.
//  - series는 앞에서부터 그리므로, 비교용(지난 주차)을 먼저, 강조할 것(이번 주차)을 나중에 넣는다.
//  - 점수가 없는 축(null)은 0점 자리(중심)로 그린다.

export interface RadarSeries {
  key: string;
  values: (number | null)[];
  color: string;
  // 안쪽을 채우는 색의 투명도(0~1).
  fillOpacity: number;
  // 점선으로 그릴지(비교용 데이터).
  dashed?: boolean;
}

const RINGS = [20, 40, 60, 80, 100];
// 축 이름이 들어갈 바깥 여백. 옆 꼭짓점의 이름은 두 줄(두 글자씩)이라 좌우 여백이 작아도 된다.
const LABEL_GAP = 12;
const LABEL_FONT = 13;
const PAD_X = 34;
const PAD_Y = 34;

export default function RadarChart({
  labels,
  series,
  maxSize = 440,
}: {
  labels: string[];
  series: RadarSeries[];
  maxSize?: number;
}) {
  const [width, setWidth] = useState(0);
  const n = labels.length;
  // 화면 너비에 맞추되, 너무 커지지 않게 한다.
  const size = Math.min(width, maxSize + PAD_X * 2);
  const radius = Math.max(0, Math.min(size / 2 - PAD_X, maxSize / 2));
  const svgW = size;
  const svgH = radius * 2 + PAD_Y * 2;
  const cx = svgW / 2;
  const cy = svgH / 2 + 4;

  // i번째 축의 각도(맨 위에서 시계 방향).
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const point = (i: number, value: number) => {
    const r = (Math.max(0, Math.min(100, value)) / 100) * radius;
    return { x: cx + r * Math.cos(angle(i)), y: cy + r * Math.sin(angle(i)) };
  };
  const polygon = (values: number[]) =>
    values.map((v, i) => {
      const p = point(i, v);
      return `${p.x},${p.y}`;
    }).join(" ");

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} className="w-full items-center">
      {width > 0 && radius > 0 && (
        <Svg width={svgW} height={svgH}>
          {/* 눈금(20점 간격 오각형)과 축 */}
          {RINGS.map((ring) => (
            <Polygon
              key={ring}
              points={polygon(Array(n).fill(ring))}
              fill={ring === 100 ? "#ffffff" : "none"}
              stroke={colors.line}
              strokeWidth={ring === 100 ? 1.5 : 1}
            />
          ))}
          {labels.map((_, i) => {
            const end = point(i, 100);
            return (
              <Line key={i} x1={cx} y1={cy} x2={end.x} y2={end.y} stroke={colors.line} strokeWidth={1} />
            );
          })}
          {/* 맨 위 축에 점수 눈금 */}
          {RINGS.map((ring) => {
            const p = point(0, ring);
            return (
              <SvgText
                key={ring}
                x={p.x + 4}
                y={p.y + 3}
                fontSize={9}
                fontFamily={FONT.regular}
                fill={colors.inkMuted}
              >
                {ring}
              </SvgText>
            );
          })}

          {series.map((s) => {
            const values = s.values.map((v) => v ?? 0);
            return (
              <G key={s.key}>
                <Polygon
                  points={polygon(values)}
                  fill={s.color}
                  fillOpacity={s.fillOpacity}
                  stroke={s.color}
                  strokeWidth={s.dashed ? 1.75 : 2.5}
                  strokeDasharray={s.dashed ? "5 4" : undefined}
                  strokeLinejoin="round"
                />
                {values.map((v, i) => {
                  if (s.values[i] === null) return null;
                  const p = point(i, v);
                  return s.dashed ? (
                    <Circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={3.5}
                      fill="#ffffff"
                      stroke={s.color}
                      strokeWidth={1.75}
                    />
                  ) : (
                    <Circle key={i} cx={p.x} cy={p.y} r={4} fill={s.color} />
                  );
                })}
              </G>
            );
          })}

          {/* 축 이름 */}
          {labels.map((label, i) => {
            const a = angle(i);
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            const vx = cx + radius * cos;
            const vy = cy + radius * sin;
            // 옆 꼭짓점(어순 배열·어법 선택)은 두 줄로 나눠 꼭짓점 바깥에 붙인다(좌우 여백을 줄이려고).
            // 위·아래 꼭짓점은 한 줄로 꼭짓점 위·아래 가운데에 놓는다.
            const side = Math.abs(cos) > 0.8;
            const lines = side ? label.split(" ") : [label];
            const anchor = side ? (cos > 0 ? "start" : "end") : "middle";
            const x = side ? vx + (cos > 0 ? LABEL_GAP - 4 : -(LABEL_GAP - 4)) : vx;
            const lineH = LABEL_FONT + 3;
            const top = side
              ? vy - ((lines.length - 1) * lineH) / 2 + LABEL_FONT * 0.35
              : sin < 0
                ? vy - LABEL_GAP + 2
                : vy + LABEL_GAP + LABEL_FONT;
            return lines.map((line, k) => (
              <SvgText
                key={`${label}-${k}`}
                x={x}
                y={top + k * lineH}
                fontSize={LABEL_FONT}
                fontFamily={FONT.semibold}
                fill={colors.ink}
                textAnchor={anchor}
              >
                {line}
              </SvgText>
            ));
          })}
        </Svg>
      )}
    </View>
  );
}
