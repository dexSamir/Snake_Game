import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";

import {
  LEADERBOARD_KEY,
  LeaderboardEntry,
  loadLeaderboard,
} from "../leaderboard";
import { styles } from "../styles";

type LeaderboardModalProps = {
  onClose: () => void;
  visible: boolean;
};

function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatShortDate(isoDate: string): string {
  const parsedDate = new Date(isoDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return isoDate.slice(0, 10);
  }

  return parsedDate.toLocaleDateString();
}

function getRankColor(index: number): string {
  if (index === 0) {
    return "#fbbf24";
  }

  if (index === 1) {
    return "#94a3b8";
  }

  if (index === 2) {
    return "#cd7c2f";
  }

  return "#f8fafc";
}

export function LeaderboardModal({
  onClose,
  visible,
}: LeaderboardModalProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  const refreshEntries = async () => {
    const loadedEntries = await loadLeaderboard();
    setEntries(loadedEntries);
  };

  useEffect(() => {
    if (visible) {
      void refreshEntries();
    }
  }, [visible]);

  const handleClear = async () => {
    try {
      await AsyncStorage.removeItem(LEADERBOARD_KEY);
      setEntries([]);
    } catch {
      setEntries([]);
    }
  };

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.leaderboardBackdrop}>
        <View style={styles.leaderboardCard}>
          <View style={styles.leaderboardHeader}>
            <Text style={styles.leaderboardTitle}>Leaderboard</Text>
            <Pressable onPress={onClose} style={styles.leaderboardCloseButton}>
              <Text style={styles.leaderboardCloseLabel}>✕</Text>
            </Pressable>
          </View>

          <FlatList
            contentContainerStyle={styles.leaderboardListContent}
            data={entries}
            keyExtractor={(item, index) => `${item.date}-${item.score}-${index}`}
            ListEmptyComponent={
              <Text style={styles.leaderboardEmptyText}>
                No runs saved yet. Start hunting.
              </Text>
            }
            renderItem={({ index, item }) => (
              <View style={styles.leaderboardRow}>
                <Text
                  style={[
                    styles.leaderboardRank,
                    {
                      color: getRankColor(index),
                    },
                  ]}
                >
                  #{index + 1}
                </Text>

                <View style={styles.leaderboardEntryMain}>
                  <Text style={styles.leaderboardScore}>{item.score}</Text>
                  <Text style={styles.leaderboardMeta}>
                    {formatDuration(item.duration)} • {formatShortDate(item.date)}
                  </Text>
                </View>

                <View style={styles.leaderboardComboBadge}>
                  <Text style={styles.leaderboardComboLabel}>x{item.combo}</Text>
                </View>
              </View>
            )}
          />

          <View style={styles.leaderboardFooter}>
            <Pressable onPress={handleClear} style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonLabel}>Clear</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
