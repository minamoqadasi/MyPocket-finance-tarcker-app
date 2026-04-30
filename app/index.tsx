import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { ActivityIndicator, SafeAreaView, StyleSheet, View } from "react-native";
import type { Session } from "@supabase/supabase-js";

import { AuthScreen } from "../src/components/AuthScreen";
import { AppShell } from "../src/components/AppShell";
import { PinLockScreen } from "../src/components/PinLockScreen";
import { supabase } from "../src/lib/supabase";
import { authColors } from "../src/theme/colors";

type PinState = "checking" | "create" | "unlock" | "ready";

export default function IndexScreen() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [pinState, setPinState] = useState<PinState>("checking");

  function getPinStorageKey(userId: string) {
    return `mypocket-pin:${userId}`;
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    async function resolvePinState() {
      if (!session?.user?.id) {
        setPinState("checking");
        return;
      }

      const savedPin = await AsyncStorage.getItem(getPinStorageKey(session.user.id));
      setPinState(savedPin ? "unlock" : "create");
    }

    resolvePinState();
  }, [session?.user?.id]);

  async function handleCreatePin(pin: string) {
    if (!session?.user?.id) {
      return false;
    }

    await AsyncStorage.setItem(getPinStorageKey(session.user.id), pin);
    setPinState("ready");
    return true;
  }

  async function handleUnlock(pin: string) {
    if (!session?.user?.id) {
      return false;
    }

    const savedPin = await AsyncStorage.getItem(getPinStorageKey(session.user.id));
    const success = savedPin === pin;

    if (success) {
      setPinState("ready");
    }

    return success;
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={authColors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {!session ? <AuthScreen /> : null}
        {session && pinState === "create" ? <PinLockScreen mode="create" onSubmit={handleCreatePin} /> : null}
        {session && pinState === "unlock" ? <PinLockScreen mode="unlock" onSubmit={handleUnlock} /> : null}
        {session && pinState === "ready" ? <AppShell session={session} /> : null}
        {session && pinState === "checking" ? (
          <SafeAreaView style={styles.loadingScreen}>
            <ActivityIndicator size="large" color={authColors.primary} />
          </SafeAreaView>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: authColors.canvas,
  },
  container: {
    flex: 1,
  },
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: authColors.canvas,
  },
});
