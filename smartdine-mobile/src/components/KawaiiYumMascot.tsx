import React, { useEffect, useRef } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, Line, Path, Rect } from "react-native-svg";
import { COLORS } from "../theme";

/** Native React Native SVG Kawaii Noodle Bowl Mascot with Animated Floating / Jumping Motion. */
export function KawaiiYumMascot({
  excited = false,
  size = "lg",
}: {
  excited?: boolean;
  size?: "sm" | "lg";
}) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const steamAnim = useRef(new Animated.Value(0)).current;
  const dim = size === "sm" ? 48 : 144;

  useEffect(() => {
    const useNative = Platform.OS !== "web";
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: excited ? 420 : 1450,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: excited ? 420 : 1450,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    const steamLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(steamAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.quad),
          useNativeDriver: useNative,
        }),
        Animated.timing(steamAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: useNative,
        }),
      ])
    );

    floatLoop.start();
    steamLoop.start();
    return () => {
      floatLoop.stop();
      steamLoop.stop();
    };
  }, [excited, floatAnim, steamAnim]);

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, excited ? -14 : -7],
  });

  const rotate = floatAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ["0deg", excited ? "-4deg" : "1.5deg", excited ? "4deg" : "-1.5deg"],
  });

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          width: dim,
          height: dim,
          transform: [{ translateY }, { rotate }],
        },
      ]}
    >
      {size === "lg" && <View style={styles.halo} />}
      <Svg viewBox="0 0 140 140" width={dim} height={dim}>
        {/* Steam */}
        <Path
          d="M46 36 C42 26, 52 20, 48 10"
          fill="none"
          stroke={COLORS.white}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <Path
          d="M70 32 C66 20, 76 16, 72 6"
          fill="none"
          stroke={COLORS.white}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <Path
          d="M94 36 C90 26, 100 20, 96 10"
          fill="none"
          stroke={COLORS.white}
          strokeWidth={3.5}
          strokeLinecap="round"
        />

        {/* Chopsticks */}
        <Line
          x1="88"
          y1="56"
          x2="124"
          y2="24"
          stroke={COLORS.dark}
          strokeWidth={4.5}
          strokeLinecap="round"
        />
        <Line
          x1="95"
          y1="62"
          x2="128"
          y2="36"
          stroke="#5C4438"
          strokeWidth={4.5}
          strokeLinecap="round"
        />

        {/* Broth & Noodles */}
        <Ellipse cx="70" cy="64" rx="46" ry="16" fill="#FFF4D9" />
        <Path
          d="M36 62 Q52 49 68 62 Q84 49 102 62"
          fill="none"
          stroke="#F6C453"
          strokeWidth={4.2}
          strokeLinecap="round"
        />
        <Circle cx="52" cy="56" r="5" fill="#4ADE80" />
        <Circle cx="84" cy="55" r="4.5" fill="#FF6B6B" />
        <Circle cx="68" cy="52" r="3.5" fill="#FBBF24" />

        {/* Bowl Body */}
        <Path d="M20 64 C20 103, 42 120, 70 120 C98 120, 120 103, 120 64 Z" fill={COLORS.white} />
        <Path
          d="M31 76 C31 88, 37 98, 44 104"
          fill="none"
          stroke="#FFF1F2"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <Rect x="48" y="116" width="44" height="9" rx="4.5" fill="#FDE2E4" />
        <Path d="M22 64 Q70 75 118 64" fill="none" stroke="#FFE4E6" strokeWidth={3.2} />

        {/* Kawaii Face */}
        {excited ? (
          <>
            <Path
              d="M45 84 Q52 75 59 84"
              fill="none"
              stroke={COLORS.dark}
              strokeWidth={3.6}
              strokeLinecap="round"
            />
            <Path
              d="M81 84 Q88 75 95 84"
              fill="none"
              stroke={COLORS.dark}
              strokeWidth={3.6}
              strokeLinecap="round"
            />
            <Ellipse cx="41" cy="92" rx="8" ry="4.8" fill={COLORS.pink} opacity={0.9} />
            <Ellipse cx="99" cy="92" rx="8" ry="4.8" fill={COLORS.pink} opacity={0.9} />
            <Path d="M59 90 Q70 108 81 90 Z" fill={COLORS.dark} />
            <Path d="M66 97 Q72 108 78 96" fill={COLORS.red} />
          </>
        ) : (
          <>
            <Circle cx="52" cy="84" r="5" fill={COLORS.dark} />
            <Circle cx="50.3" cy="82.2" r="1.8" fill={COLORS.white} />
            <Circle cx="88" cy="84" r="5" fill={COLORS.dark} />
            <Circle cx="86.3" cy="82.2" r="1.8" fill={COLORS.white} />
            <Ellipse cx="41" cy="91" rx="6.5" ry="3.8" fill={COLORS.pink} opacity={0.75} />
            <Ellipse cx="99" cy="91" rx="6.5" ry="3.8" fill={COLORS.pink} opacity={0.75} />
            <Path
              d="M62 91 Q66 96.5 70 91 Q74 96.5 78 91"
              fill="none"
              stroke={COLORS.dark}
              strokeWidth={3.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  halo: {
    position: "absolute",
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
});
