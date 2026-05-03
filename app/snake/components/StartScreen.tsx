import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { LeaderboardModal } from "./LeaderboardModal";
import { styles } from "../styles";

type StartScreenProps = {
  highScore: number;
  onStart: () => void;
};

export function StartScreen({ highScore, onStart }: StartScreenProps) {
  const [isLeaderboardVisible, setIsLeaderboardVisible] = useState(false);

  return (
    <View style={styles.startScreen}>
      <Text style={styles.title}>Snake</Text>
      <Text style={styles.subtitle}>
        Start as a tiny snake, then grow longer and thicker as you hunt.
      </Text>

      <View style={styles.highScoreCard}>
        <Text style={styles.highScoreLabel}>High Score</Text>
        <Text style={styles.highScoreValue}>{highScore}</Text>
      </View>

      <Pressable
        onPress={onStart}
        style={({ pressed }) => [
          styles.primaryButton,
          pressed && styles.primaryButtonPressed,
        ]}
      >
        <Text style={styles.primaryButtonLabel}>Start Hunt</Text>
      </Pressable>

      <Pressable
        onPress={() => setIsLeaderboardVisible(true)}
        style={({ pressed }) => [
          styles.secondaryButton,
          pressed && styles.primaryButtonPressed,
        ]}
      >
        <Text style={styles.secondaryButtonLabel}>Trophy 🏆</Text>
      </Pressable>

      <Text style={styles.helperText}>
        Swipe anywhere on the screen to steer the snake smoothly.
      </Text>

      <LeaderboardModal
        onClose={() => setIsLeaderboardVisible(false)}
        visible={isLeaderboardVisible}
      />
    </View>
  );
}
