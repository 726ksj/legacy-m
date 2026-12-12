import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Circle, G, Line, Path, Text as SvgText } from "react-native-svg";
import { Text } from "./AppText";
import type { TrendPoint } from "../lib/trend";

const PLOT_H = 210;
const PAD_TOP = 32; // 100점 위에 붙는 점수 글자가 잘리지 않게
const PAD_BOTTOM = 26;
const SVG_H = PLOT_H + PAD_TOP + PAD_BOTTOM;
const VISIBLE_WEEKS = 4; // 한 화면에 보이는 주차 수(그보다 많으면 가로 스크롤)
const Y_TICKS = [0, 25, 50, 75, 100];

// 주차별 성적 꺾은선 그래프. x축은 주차, y축은 0~100점이다.
//  - 점수가 없는 주차는 선이 끊긴다.
//  - 점을 누르면(주차 칸 어디든) onSelect(week)로 그 주차를 고른다.
//  - 선택한 주차는 세로 점선과 큰 점(흰 테두리 링)으로 표시한다. 칸 전체를 칠하면 점이 하나뿐일 때
//    막대 그래프처럼 보여서 쓰지 않는다.
export default function ScoreTrendChart({
  points,
  selectedWeek,
  onSelect,
  color,
  accent,
}: {
  points: TrendPoint[];
  selectedWeek: number;
  onSelect: (week: number) => void;
  color: string;
  accent: string;
}) {
  const [width, setWidth] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const n = Math.max(points.length, 1);
  // 4주차까지는 화면 너비를 꽉 채우고, 5주차부터는 칸 너비를 유지한 채 가로로 스크롤한다.
  const slot = width > 0 ? width / Math.min(n, VISIBLE_WEEKS) : 60;
  const contentW = slot * n;
  const y = (v: number) => PAD_TOP + (1 - v / 100) * PLOT_H;
  const x = (i: number) => slot * (i + 0.5);

  // 선택한 주차가 보이도록 가로 스크롤을 맞춘다(주차가 많을 때만 의미가 있다). 주차 칸 경계에
  // 맞춰서 4주차가 온전히 보이게 하고(양쪽 점이 반쯤 잘리지 않게), 선택한 주차는 그 안의 두 번째 칸이다.
  useEffect(() => {
    if (width === 0 || contentW <= width) return;
    const first = Math.min(Math.max(selectedWeek - 2, 0), n - VISIBLE_WEEKS);
    // 칸 너비가 막 바뀐 직후에는 스크롤 영역 크기가 아직 갱신되지 않았을 수 있어서 잠시 뒤에 이동한다.
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ x: first * slot, animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [selectedWeek, width, contentW]); // eslint-disable-line react-hooks/exhaustive-deps

  // 점수가 이어지는 구간마다 선과 아래 면을 그린다.
  const segments: { i: number; score: number }[][] = [];
  let current: { i: number; score: number }[] = [];
  points.forEach((p, i) => {
    if (p.score === null) {
      if (current.length > 0) segments.push(current);
      current = [];
    } else {
      current.push({ i, score: p.score });
    }
  });
  if (current.length > 0) segments.push(current);

  return (
    <View className="flex-row" onLayout={(e) => setWidth(e.nativeEvent.layout.width - 34)}>
      {/* y축 눈금 이름은 스크롤 밖에 고정한다. */}
      <View style={{ width: 34, height: SVG_H }}>
        {Y_TICKS.map((v) => (
          <Text
            key={v}
            className="absolute right-1.5 text-[11px] text-ink-soft"
            style={{ top: y(v) - 8 }}
          >
            {v}
          </Text>
        ))}
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flex: 1 }}
      >
        <View style={{ width: contentW, height: SVG_H }}>
        <Svg width={contentW} height={SVG_H}>
          {Y_TICKS.map((v) => (
            <Line
              key={v}
              x1={0}
              x2={contentW}
              y1={y(v)}
              y2={y(v)}
              stroke="#f6dde5"
              strokeWidth={1}
            />
          ))}

          {/* 선택한 주차에 세로 점선을 긋는다. */}
          {selectedWeek >= 1 && selectedWeek <= n && (
            <Line
              x1={x(selectedWeek - 1)}
              x2={x(selectedWeek - 1)}
              y1={PAD_TOP - 4}
              y2={y(0)}
              stroke={color}
              strokeWidth={1.25}
              strokeDasharray="4 4"
              opacity={0.45}
            />
          )}

          {segments.map((seg, k) => {
            const line = seg
              .map((p, idx) => `${idx === 0 ? "M" : "L"} ${x(p.i)} ${y(p.score)}`)
              .join(" ");
            const area =
              seg.length > 1
                ? `${line} L ${x(seg[seg.length - 1].i)} ${y(0)} L ${x(seg[0].i)} ${y(0)} Z`
                : null;
            return (
              <G key={k}>
                {area && <Path d={area} fill={color} opacity={0.1} />}
                {seg.length > 1 && (
                  <Path
                    d={line}
                    stroke={color}
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
              </G>
            );
          })}

          {points.map((p, i) => (
            <G key={p.week}>
              {p.score !== null && (
                <>
                  {p.week === selectedWeek ? (
                    <>
                      <Circle cx={x(i)} cy={y(p.score)} r={9} fill={accent} />
                      <Circle
                        cx={x(i)}
                        cy={y(p.score)}
                        r={5.5}
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                    </>
                  ) : (
                    <Circle cx={x(i)} cy={y(p.score)} r={4.5} fill={color} />
                  )}
                  <SvgText
                    x={x(i)}
                    y={y(p.score) - 14}
                    fontSize={12}
                    fontWeight="bold"
                    fill="#3a1b25"
                    textAnchor="middle"
                  >
                    {p.score}
                  </SvgText>
                </>
              )}
              <SvgText
                x={x(i)}
                y={SVG_H - 8}
                fontSize={12}
                fontWeight={p.week === selectedWeek ? "bold" : "normal"}
                fill={p.week === selectedWeek ? color : "#8c6b76"}
                textAnchor="middle"
              >
                {`${p.week}주`}
              </SvgText>
            </G>
          ))}
        </Svg>
        {/* 주차 칸 전체가 눌리는 영역이다. SVG 도형에 onPress를 달면 웹에서 경고가 떠서 그래프 위에 겹쳐 둔다. */}
        {points.map((p, i) => (
          <Pressable
            key={p.week}
            onPress={() => onSelect(p.week)}
            style={{ position: "absolute", left: slot * i, top: 0, width: slot, height: SVG_H }}
          />
        ))}
        </View>
      </ScrollView>
    </View>
  );
}
