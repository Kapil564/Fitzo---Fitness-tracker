/**
 * Small Skia line / bar chart for the Trends screen.
 *
 * Drawn with @shopify/react-native-skia (the Skia build Expo Go ships) rather than
 * victory-native 45: victory-native 45 imports the renamed `react-native-skia`
 * 2.15 package, whose <Canvas> calls a native API (SkiaViewApi.allocateNativeId)
 * that the Skia 2.14 native code in Expo Go does not have.
 *
 * Null values are gaps (the line breaks; no bar), never zeros.
 */
import {
  Canvas,
  Circle,
  DashPathEffect,
  Line,
  Path,
  RoundedRect,
  Skia,
  Text as SkiaText,
  matchFont,
  vec,
  type SkFont,
} from '@shopify/react-native-skia';
import { useState } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/src/theme';

export const CHART_HEIGHT = 180;

const PAD = { left: 34, right: 8, top: 10, bottom: 22 } as const;
const FONT_SIZE = 11;

let cachedFont: SkFont | null = null;
/** System font (no font file): Helvetica on iOS, the default sans-serif on Android. */
function axisFont(): SkFont {
  if (!cachedFont) {
    cachedFont = matchFont({
      fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }),
      fontSize: FONT_SIZE,
      fontStyle: 'normal',
      fontWeight: 'normal',
    });
  }
  return cachedFont;
}

export interface ChartReference {
  value: number;
  label: string;
}

export interface TrendChartProps {
  kind: 'line' | 'bar';
  /** One value per day, oldest first; null = no data that day. */
  values: readonly (number | null)[];
  /** x-axis labels by index (only the indices present are drawn). */
  xLabels: ReadonlyMap<number, string>;
  /** y-axis range [min, max]. */
  domain: readonly [number, number];
  yTicks: readonly number[];
  formatY?: (v: number) => string;
  /** Optional dashed reference line, e.g. a 5 km daily target. */
  reference?: ChartReference;
  color: string;
  /** Spoken summary; the chart is a single image to screen readers. */
  accessibilityLabel: string;
  height?: number;
}

export function TrendChart({
  kind,
  values,
  xLabels,
  domain,
  yTicks,
  formatY = String,
  reference,
  color,
  accessibilityLabel,
  height = CHART_HEIGHT,
}: TrendChartProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      onLayout={onLayout}
      style={[styles.box, { height }]}>
      {width > 0 ? (
        <ChartCanvas
          kind={kind}
          values={values}
          xLabels={xLabels}
          domain={domain}
          yTicks={yTicks}
          formatY={formatY}
          reference={reference}
          color={color}
          width={width}
          height={height}
          gridColor={colors.border}
          labelColor={colors.textMuted}
          dotFill={colors.surface}
        />
      ) : null}
    </View>
  );
}

interface ChartCanvasProps extends Required<Pick<TrendChartProps, 'kind' | 'values' | 'xLabels' | 'domain' | 'yTicks' | 'formatY' | 'color'>> {
  reference?: ChartReference;
  width: number;
  height: number;
  gridColor: string;
  labelColor: string;
  dotFill: string;
}

function ChartCanvas({
  kind,
  values,
  xLabels,
  domain,
  yTicks,
  formatY,
  reference,
  color,
  width,
  height,
  gridColor,
  labelColor,
  dotFill,
}: ChartCanvasProps) {
  const font = axisFont();
  const plotLeft = PAD.left;
  const plotRight = width - PAD.right;
  const plotTop = PAD.top;
  const plotBottom = height - PAD.bottom;
  const plotW = Math.max(1, plotRight - plotLeft);
  const plotH = Math.max(1, plotBottom - plotTop);
  const n = Math.max(1, values.length);
  const step = plotW / n;
  const [yMin, yMax] = domain;
  const span = yMax - yMin || 1;

  const xAt = (i: number) => plotLeft + step * (i + 0.5);
  const yAt = (v: number) => {
    const clamped = Math.min(yMax, Math.max(yMin, v));
    return plotBottom - ((clamped - yMin) / span) * plotH;
  };

  // Line path with a break at every null.
  const builder = Skia.PathBuilder.Make();
  const dots: { x: number; y: number }[] = [];
  if (kind === 'line') {
    let penDown = false;
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (v == null) {
        penDown = false;
        continue;
      }
      const x = xAt(i);
      const y = yAt(v);
      if (penDown) builder.lineTo(x, y);
      else builder.moveTo(x, y);
      penDown = true;
      dots.push({ x, y });
    }
  }
  const linePath = builder.detach();
  const dotRadius = n <= 7 ? 4 : 2.5;
  const barWidth = Math.max(2, step * (n <= 7 ? 0.55 : 0.65));

  return (
    <Canvas style={{ width, height }}>
      {/* Grid lines and y labels */}
      {yTicks.map((t) => {
        const y = yAt(t);
        const label = formatY(t);
        const w = font.measureText(label).width;
        return [
          <Line key={`g${t}`} p1={vec(plotLeft, y)} p2={vec(plotRight, y)} color={gridColor} strokeWidth={1} />,
          <SkiaText
            key={`y${t}`}
            x={plotLeft - 6 - w}
            y={y + FONT_SIZE / 2 - 1}
            text={label}
            font={font}
            color={labelColor}
          />,
        ];
      })}

      {/* Reference line */}
      {reference ? (
        <>
          <Line
            p1={vec(plotLeft, yAt(reference.value))}
            p2={vec(plotRight, yAt(reference.value))}
            color={labelColor}
            strokeWidth={1}>
            <DashPathEffect intervals={[5, 4]} />
          </Line>
          <SkiaText
            x={plotRight - font.measureText(reference.label).width - 2}
            y={yAt(reference.value) - 4}
            text={reference.label}
            font={font}
            color={labelColor}
          />
        </>
      ) : null}

      {/* Bars */}
      {kind === 'bar'
        ? values.map((v, i) => {
            if (v == null || v <= yMin) return null;
            const top = yAt(v);
            return (
              <RoundedRect
                key={`b${i}`}
                x={xAt(i) - barWidth / 2}
                y={top}
                width={barWidth}
                height={Math.max(1, plotBottom - top)}
                r={Math.min(3, barWidth / 2)}
                color={color}
              />
            );
          })
        : null}

      {/* Line and points */}
      {kind === 'line' ? (
        <>
          <Path path={linePath} color={color} style="stroke" strokeWidth={2.5} strokeJoin="round" strokeCap="round" />
          {dots.map((d, i) => [
            <Circle key={`d${i}`} cx={d.x} cy={d.y} r={dotRadius} color={dotFill} />,
            <Circle key={`o${i}`} cx={d.x} cy={d.y} r={dotRadius} color={color} style="stroke" strokeWidth={2} />,
          ])}
        </>
      ) : null}

      {/* Baseline and x labels */}
      <Line p1={vec(plotLeft, plotBottom)} p2={vec(plotRight, plotBottom)} color={gridColor} strokeWidth={1} />
      {[...xLabels].map(([i, label]) => {
        const w = font.measureText(label).width;
        const x = Math.min(width - w, Math.max(0, xAt(i) - w / 2));
        return <SkiaText key={`x${i}`} x={x} y={height - 6} text={label} font={font} color={labelColor} />;
      })}
    </Canvas>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%' },
});
