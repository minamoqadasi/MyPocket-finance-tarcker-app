import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";

import {
  createLinkToken,
  exchangePublicToken,
  plaidNeedsDevBuild,
  PlaidLinkedItem,
  PlaidSyncResponse,
  syncPlaidTransactions,
} from "../lib/plaid";

type Theme = {
  surface: string;
  text: string;
  textMuted: string;
  primaryStrong: string;
  primarySoft: string;
  border: string;
  shadow: string;
  success: string;
};

type BankConnectionCardProps = {
  theme: Theme;
  userId: string;
};

export function BankConnectionCard({ theme, userId }: BankConnectionCardProps) {
  const [linkedItem, setLinkedItem] = useState<PlaidLinkedItem | null>(null);
  const [syncSummary, setSyncSummary] = useState<PlaidSyncResponse | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleConnect() {
    if (plaidNeedsDevBuild()) {
      Alert.alert(
        "Plaid needs a dev build",
        "Plaid Link will not open in Expo Go. Use a development build, then tap Connect bank again."
      );
      return;
    }

    setLoading(true);

    try {
      const { linkToken } = await createLinkToken(userId);
      const plaid = await import("react-native-plaid-link-sdk");

      plaid.create({ token: linkToken });
      plaid.open({
        onSuccess: async (success) => {
          try {
            const exchangeResult = await exchangePublicToken(
              success.publicToken,
              success.metadata,
              userId
            );
            setLinkedItem(exchangeResult);

            const syncResult = await syncPlaidTransactions(userId);
            setSyncSummary(syncResult);
          } catch (error) {
            Alert.alert("Plaid sync error", getErrorMessage(error));
          } finally {
            setLoading(false);
          }
        },
        onExit: (exit) => {
          setLoading(false);
          if (exit.error) {
            Alert.alert("Plaid closed", exit.error.displayMessage ?? exit.error.errorMessage);
          }
        },
      });
    } catch (error) {
      setLoading(false);
      Alert.alert("Plaid setup error", getErrorMessage(error));
    }
  }

  async function handleRefresh() {
    setLoading(true);
    try {
      const syncResult = await syncPlaidTransactions(userId);
      setSyncSummary(syncResult);
    } catch (error) {
      Alert.alert("Refresh failed", getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          shadowColor: theme.shadow,
        },
      ]}
    >
      <Text style={[styles.title, { color: theme.text }]}>Connected accounts</Text>
      <Text style={[styles.body, { color: theme.textMuted }]}>
        Use Plaid to securely request bank and credit card access so MyPocket can sync spending
        without manual entry.
      </Text>

      {plaidNeedsDevBuild() ? (
        <View style={[styles.notice, { backgroundColor: theme.primarySoft }]}>
          <Text style={[styles.noticeText, { color: theme.text }]}>
            Expo Go detected on {Constants.platform?.ios ? "iPhone" : "device"}. Plaid Link needs a
            development build or standalone app.
          </Text>
        </View>
      ) : null}

      {linkedItem ? (
        <View style={styles.statusBlock}>
          <Text style={[styles.statusTitle, { color: theme.success }]}>
            Linked: {linkedItem.institutionName ?? "Bank account"}
          </Text>
          {linkedItem.accounts.map((account, index) => (
            <Text
              key={`${account.name ?? "account"}-${index}`}
              style={[styles.meta, { color: theme.textMuted }]}
            >
              {account.name ?? "Account"} {account.mask ? `••${account.mask}` : ""}{" "}
              {account.subtype ? `| ${account.subtype}` : ""}
            </Text>
          ))}
          {syncSummary ? (
            <Text style={[styles.meta, { color: theme.textMuted }]}>
              Latest sync imported {syncSummary.added.length} new transactions.
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.meta, { color: theme.textMuted }]}>
          No bank connected yet. Users authorize access in Plaid Link, not by typing bank passwords
          into MyPocket.
        </Text>
      )}

      <View style={styles.buttonRow}>
        <Pressable
          style={[styles.button, { backgroundColor: theme.primaryStrong }]}
          onPress={handleConnect}
          disabled={loading}
        >
          <Text style={styles.buttonLabel}>{loading ? "Working..." : "Connect bank"}</Text>
        </Pressable>
        <Pressable
          style={[styles.secondaryButton, { borderColor: theme.border }]}
          onPress={handleRefresh}
          disabled={loading || !linkedItem}
        >
          <Text style={[styles.secondaryLabel, { color: linkedItem ? theme.text : theme.textMuted }]}>
            Refresh sync
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong while talking to Plaid.";
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    shadowOpacity: 1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
  },
  body: {
    fontSize: 15,
    lineHeight: 24,
  },
  notice: {
    borderRadius: 16,
    padding: 14,
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
  },
  statusBlock: {
    gap: 4,
  },
  statusTitle: {
    fontSize: 15,
    fontWeight: "800",
  },
  meta: {
    fontSize: 13,
    lineHeight: 20,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  button: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButton: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  buttonLabel: {
    color: "#fffdfc",
    fontWeight: "800",
  },
  secondaryLabel: {
    fontWeight: "700",
  },
});
