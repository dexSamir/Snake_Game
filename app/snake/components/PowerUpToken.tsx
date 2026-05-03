import React from "react";
import { Text, View } from "react-native";

import { styles } from "../styles";
import { PowerUp } from "../types";

type PowerUpTokenProps = {
  elapsedTime: number;
  powerUp: PowerUp;
  scale: number;
  size: number;
};

const POWER_UP_META = {
  frenzy: { color: "#fb923c", label: "⚡" },
  ghost: { color: "#60a5fa", label: "👻" },
  magnet: { color: "#facc15", label: "🧲" },
  shrink: { color: "#4ade80", label: "✂" },
} as const;

export function PowerUpToken({
  elapsedTime,
  powerUp,
  scale,
  size,
}: PowerUpTokenProps) {
  const meta = POWER_UP_META[powerUp.kind];
  const remaining = Math.max(
    0,
    powerUp.lifespan - (elapsedTime - powerUp.spawnTime),
  );
  const remainingLabel = Math.max(0, Math.ceil(remaining));
  const borderOpacity = Math.max(0.2, remaining / powerUp.lifespan);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.powerUpToken,
        {
          backgroundColor: meta.color,
          borderColor: `rgba(255,255,255,${borderOpacity})`,
          borderRadius: size / 2,
          height: size,
          left: powerUp.position.x - size / 2,
          top: powerUp.position.y - size / 2,
          transform: [{ scale }],
          width: size,
        },
      ]}
    >
      <View
        style={[
          styles.powerUpTokenRing,
          {
            borderColor: `rgba(255,255,255,${borderOpacity})`,
            borderRadius: size / 2,
          },
        ]}
      />
      <Text style={styles.powerUpTokenLabel}>{meta.label}</Text>
      <Text style={styles.powerUpTokenTime}>{remainingLabel}</Text>
    </View>
  );
}
