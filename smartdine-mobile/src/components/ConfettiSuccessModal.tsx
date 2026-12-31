import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../theme";

export interface SuccessModalData {
  title: string;
  message: string;
  detail?: string;
}

export function ConfettiSuccessModal({
  info,
  onClose,
}: {
  info: SuccessModalData | null;
  onClose: () => void;
}) {
  return (
    <Modal visible={Boolean(info)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, SHADOWS.dark]}>
          <View style={[styles.badgeCircle, SHADOWS.red]}>
            <Ionicons name="checkmark" size={34} color={COLORS.white} />
          </View>
          <Text style={styles.title}>{info?.title ?? "Thành công!"}</Text>
          <Text style={styles.message}>{info?.message}</Text>
          {info?.detail ? (
            <View style={styles.detailBox}>
              <Text style={styles.detailText}>{info.detail}</Text>
            </View>
          ) : null}
          <Pressable onPress={onClose} style={[styles.btn, SHADOWS.red]}>
            <Text style={styles.btnText}>Tuyệt vời!</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.48)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 330,
    backgroundColor: COLORS.white,
    borderRadius: 28,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  badgeCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
    color: COLORS.red,
    textAlign: "center",
  },
  message: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 19,
  },
  detailBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    width: "100%",
  },
  detailText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.dark,
    textAlign: "center",
  },
  btn: {
    width: "100%",
    height: 46,
    borderRadius: 16,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  btnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
});
