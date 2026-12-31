import React, { useEffect, useRef, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { KawaiiYumMascot } from "./KawaiiYumMascot";
import { COLORS, GRADIENT_FOODGO } from "../theme";

/** Full-screen Foodgo × Kawaii Splash Screen with Yum Yum! animated celebration on tap. */
export function FoodgoSplash({
  visible,
  onDone,
}: {
  visible: boolean;
  onDone: () => void;
}) {
  const [stage, setStage] = useState<"idle" | "yum" | "exit">("idle");
  const slideAnim = useRef(new Animated.Value(0)).current;
  const yumScale = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (visible) {
      setStage("idle");
      slideAnim.setValue(0);
      yumScale.setValue(0.3);
    }
  }, [visible, slideAnim, yumScale]);

  if (!visible) return null;

  const triggerYumAndEnter = () => {
    if (stage !== "idle") return;
    setStage("yum");

    const useNative = Platform.OS !== "web";
    Animated.spring(yumScale, {
      toValue: 1,
      friction: 4,
      tension: 80,
      useNativeDriver: useNative,
    }).start();

    setTimeout(() => {
      setStage("exit");
      Animated.timing(slideAnim, {
        toValue: -900,
        duration: 420,
        useNativeDriver: useNative,
      }).start(() => {
        onDone();
      });
    }, 980);
  };

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.overlay,
        { transform: [{ translateY: slideAnim }] },
      ]}
    >
      <LinearGradient colors={GRADIENT_FOODGO} style={styles.gradient}>
        <Pressable style={styles.pressArea} onPress={triggerYumAndEnter}>
          <View style={styles.topArea}>
            <Text style={styles.logoTitle}>SmartDine</Text>
            <Text style={styles.tagline}>Ẩm thực Việt · Đặt món &amp; Đặt bàn thông minh</Text>
          </View>

          <View style={styles.centerArea}>
            <KawaiiYumMascot excited={stage !== "idle"} size="lg" />
            {stage === "yum" ? (
              <Animated.View style={[styles.yumBubble, { transform: [{ scale: yumScale }] }]}>
                <Text style={styles.yumText}>Yum Yum! ~♡</Text>
              </Animated.View>
            ) : (
              <View style={styles.tapPill}>
                <Ionicons name="sparkles" size={14} color={COLORS.yellow} />
                <Text style={styles.tapText}>Chạm vào màn hình để khám phá món ngon!</Text>
              </View>
            )}
          </View>

          <View style={styles.footerArea}>
            <Text style={styles.footerText}>SMARTDINE MOBILE · REACT NATIVE EXPO</Text>
          </View>
        </Pressable>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 100,
  },
  gradient: {
    flex: 1,
  },
  pressArea: {
    flex: 1,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 64,
    paddingHorizontal: 24,
  },
  topArea: {
    alignItems: "center",
    gap: 8,
    marginTop: 18,
  },
  logoTitle: {
    fontSize: 42,
    fontWeight: "900",
    fontStyle: "italic",
    color: COLORS.white,
    paddingHorizontal: 10,
    textAlign: "center",
  },
  tagline: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(255,255,255,0.92)",
    textAlign: "center",
    paddingHorizontal: 8,
  },
  centerArea: {
    alignItems: "center",
    gap: 18,
  },
  yumBubble: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: COLORS.white,
  },
  yumText: {
    fontSize: 22,
    fontWeight: "900",
    color: COLORS.red,
  },
  tapPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.22)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  tapText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },
  footerArea: {
    paddingBottom: 12,
  },
  footerText: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
});
