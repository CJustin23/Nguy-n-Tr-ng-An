import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import QRCode from "qrcode";
import { COLORS } from "../theme";

/** Native SVG QR generator (works offline on iOS & Android without HTML5 canvas). */
export function NativeQrBox({ value, size = 128 }: { value: string; size?: number }) {
  const modules = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
      const count = qr.modules.size;
      const cells: { x: number; y: number }[] = [];
      for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
          if (qr.modules.get(row, col)) {
            cells.push({ x: col, y: row });
          }
        }
      }
      return { count, cells };
    } catch {
      return { count: 21, cells: [] };
    }
  }, [value]);

  const cellSize = size / modules.count;

  return (
    <View style={[styles.wrap, { width: size + 16, height: size + 16 }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect x={0} y={0} width={size} height={size} fill={COLORS.white} />
        {modules.cells.map((c, idx) => (
          <Rect
            key={idx}
            x={c.x * cellSize}
            y={c.y * cellSize}
            width={cellSize + 0.25}
            height={cellSize + 0.25}
            fill={COLORS.espresso}
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
