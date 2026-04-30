import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { authColors } from "../theme/colors";

type PinLockScreenProps = {
  mode: "create" | "unlock";
  onSubmit: (pin: string) => Promise<boolean>;
};

export function PinLockScreen({ mode, onSubmit }: PinLockScreenProps) {
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!/^\d{4}$/.test(pin)) {
      Alert.alert("Invalid PIN", "Your PIN must be exactly 4 digits.");
      return;
    }

    if (mode === "create" && pin !== confirmPin) {
      Alert.alert("PIN mismatch", "The confirmation PIN does not match.");
      return;
    }

    setLoading(true);
    const success = await onSubmit(pin);
    setLoading(false);

    if (!success && mode === "unlock") {
      Alert.alert("Wrong PIN", "That PIN did not match. Try again.");
      setPin("");
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.heroCard}>
          <Text style={styles.kicker}>MyPocket</Text>
          <Text style={styles.title}>
            {mode === "create" ? "Create a 4-digit PIN" : "Enter your 4-digit PIN"}
          </Text>
          <Text style={styles.subtitle}>
            {mode === "create"
              ? "After your first credential login, this PIN protects the app on this device."
              : "Use your saved PIN to unlock the app without re-entering your email and password."}
          </Text>
        </View>

        <View style={styles.formCard}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>PIN</Text>
            <TextInput
              keyboardType="number-pad"
              maxLength={4}
              secureTextEntry
              placeholder="4 digits"
              placeholderTextColor={authColors.textMuted}
              style={styles.input}
              value={pin}
              onChangeText={setPin}
            />
          </View>

          {mode === "create" ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Confirm PIN</Text>
              <TextInput
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                placeholder="Repeat PIN"
                placeholderTextColor={authColors.textMuted}
                style={styles.input}
                value={confirmPin}
                onChangeText={setConfirmPin}
              />
            </View>
          ) : null}

          <Pressable style={styles.submitButton} onPress={handleSubmit} disabled={loading}>
            <Text style={styles.submitLabel}>
              {loading
                ? "Working..."
                : mode === "create"
                  ? "Save PIN"
                  : "Unlock app"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 20,
    justifyContent: "center",
    gap: 18,
    backgroundColor: authColors.canvas,
  },
  heroCard: {
    padding: 24,
    borderRadius: 28,
    backgroundColor: authColors.card,
    borderWidth: 1,
    borderColor: authColors.border,
    shadowColor: authColors.shadow,
    shadowOpacity: 1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 4,
  },
  kicker: {
    color: authColors.primary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    marginBottom: 12,
  },
  title: {
    color: authColors.text,
    fontSize: 30,
    fontWeight: "700",
    lineHeight: 36,
  },
  subtitle: {
    marginTop: 12,
    color: authColors.textMuted,
    fontSize: 16,
    lineHeight: 24,
  },
  formCard: {
    padding: 20,
    borderRadius: 28,
    backgroundColor: authColors.card,
    borderWidth: 1,
    borderColor: authColors.border,
    gap: 16,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    color: authColors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  input: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: authColors.border,
    paddingHorizontal: 16,
    backgroundColor: authColors.canvas,
    color: authColors.text,
  },
  submitButton: {
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: authColors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  submitLabel: {
    color: "#fffdfc",
    fontWeight: "700",
    fontSize: 16,
  },
});
