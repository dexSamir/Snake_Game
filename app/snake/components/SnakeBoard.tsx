import React from "react";
import {
  GestureResponderHandlers,
  Pressable,
  Share,
  Text,
  View,
} from "react-native";

import { Apple } from "./Apple";
import { PowerUpToken } from "./PowerUpToken";
import { styles } from "../styles";
import { Bounds, GameState, Metrics, PowerUpKind, SceneState } from "../types";

type SnakeBoardProps = {
  boardBounds: Bounds;
  gameState: GameState;
  highScore: number;
  metrics: Metrics;
  onPlayAgain: () => void;
  panHandlers: GestureResponderHandlers;
  scene: SceneState;
  score: number;
};

const EFFECT_META: Record<Exclude<PowerUpKind, "shrink">, { icon: string; label: string }> = {
  frenzy: { icon: "⚡", label: "Frenzy" },
  ghost: { icon: "👻", label: "Ghost" },
  magnet: { icon: "🧲", label: "Magnet" },
};

type VisualEffectKind = Exclude<PowerUpKind, "shrink"> | null;

function hexToRgb(hex: string) {
  const value = hex.replace("#", "");
  const normalized = value.length === 3
    ? value
        .split("")
        .map((chunk) => `${chunk}${chunk}`)
        .join("")
    : value;

  return {
    b: Number.parseInt(normalized.slice(4, 6), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    r: Number.parseInt(normalized.slice(0, 2), 16),
  };
}

function lerpColor(from: string, to: string, amount: number): string {
  const clamped = Math.max(0, Math.min(1, amount));
  const start = hexToRgb(from);
  const end = hexToRgb(to);
  const channel = (first: number, second: number) =>
    Math.round(first + (second - first) * clamped)
      .toString(16)
      .padStart(2, "0");

  return `#${channel(start.r, end.r)}${channel(start.g, end.g)}${channel(
    start.b,
    end.b,
  )}`;
}

function getBodyColor(effectKind: VisualEffectKind) {
  if (effectKind === "ghost") {
    return "#93c5fd";
  }

  if (effectKind === "frenzy") {
    return "#fdba74";
  }

  return "#3ebd69";
}

function getGlowColor(progress: number, effectKind: VisualEffectKind) {
  if (effectKind === "ghost") {
    return "#bfdbfe";
  }

  if (effectKind === "frenzy") {
    return "#fed7aa";
  }

  if (progress < 0.45) {
    return lerpColor("#86efac", "#4ade80", progress / 0.45);
  }

  return lerpColor("#4ade80", "#22c55e", (progress - 0.45) / 0.55);
}

function getHeadColors(effectKind: VisualEffectKind) {
  if (effectKind === "ghost") {
    return {
      belly: "#dbeafe",
      head: "#93c5fd",
    };
  }

  if (effectKind === "frenzy") {
    return {
      belly: "#fed7aa",
      head: "#fdba74",
    };
  }

  return {
    belly: "#86efac",
    head: "#4ade80",
  };
}

function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function SnakeBoard({
  boardBounds,
  gameState,
  highScore,
  metrics,
  onPlayAgain,
  panHandlers,
  scene,
  score,
}: SnakeBoardProps) {
  const activeEffectKind =
    scene.activeEffect?.kind === "shrink" ? null : scene.activeEffect?.kind ?? null;
  const activeEffectMeta =
    scene.activeEffect && scene.activeEffect.kind !== "shrink"
      ? EFFECT_META[scene.activeEffect.kind]
      : null;
  const activeEffectRemaining = scene.activeEffect
    ? Math.max(0, scene.activeEffect.endsAt - scene.elapsedTime)
    : 0;
  const activeEffectProgress = scene.activeEffect
    ? Math.max(0, activeEffectRemaining / scene.activeEffect.duration)
    : 0;
  const bodyColor = getBodyColor(activeEffectKind);
  const headColors = getHeadColors(activeEffectKind);
  const headNode = scene.nodes[0];
  const bodyNodes = scene.nodes.slice(1).reverse();
  const leadPoint = scene.leadPoint ?? null;

  const handleShareScore = () => {
    void Share.share({
      message: `I scored ${score} in Snake! Combo: x${scene.maxCombo}`,
    }).catch(() => {});
  };

  return (
    <View style={styles.gameScreen}>
      <View style={styles.hud}>
        <View style={styles.hudPill}>
          <Text style={styles.hudLabel}>Score</Text>
          <Text style={styles.hudValue}>{score}</Text>
        </View>
        <View style={styles.hudPill}>
          <Text style={styles.hudLabel}>Best</Text>
          <Text style={styles.hudValue}>{highScore}</Text>
        </View>
        <View style={styles.hudPill}>
          <Text style={styles.hudLabel}>Combo</Text>
          <Text style={styles.hudValue}>
            {scene.combo}x{scene.multiplier}
          </Text>
        </View>
      </View>

      {activeEffectMeta ? (
        <View style={styles.effectHud}>
          <View style={styles.effectPill}>
            <Text style={styles.effectLabel}>
              {activeEffectMeta.icon} {activeEffectMeta.label}
            </Text>
            <Text style={styles.effectValue}>{activeEffectRemaining.toFixed(1)}s</Text>
            <View style={styles.effectBarTrack}>
              <View
                style={[
                  styles.effectBarFill,
                  {
                    width: `${activeEffectProgress * 100}%`,
                  },
                ]}
              />
            </View>
          </View>
        </View>
      ) : null}

      <View style={styles.boardWrapper}>
        <View
          style={[
            styles.board,
            {
              height: boardBounds.height,
              width: boardBounds.width,
            },
          ]}
          {...panHandlers}
        >
          <View style={styles.boardGlow} />
          <View style={styles.boardMist} />

          <Apple
            position={scene.food}
            scale={scene.applePulse}
            size={metrics.appleSize}
          />

          {scene.powerUps.map((powerUp) => (
            <PowerUpToken
              key={powerUp.id}
              elapsedTime={scene.elapsedTime}
              powerUp={powerUp}
              scale={scene.powerUpPulse}
              size={metrics.appleSize * 1.1}
            />
          ))}

          {scene.comboText ? (
            <View
              pointerEvents="none"
              style={[
                styles.comboTextWrap,
                {
                  left: scene.comboText.x - 34,
                  opacity: scene.comboText.opacity,
                  top: scene.comboText.y - 34,
                },
              ]}
            >
              <Text style={styles.comboText}>{scene.comboText.value}</Text>
            </View>
          ) : null}

          {bodyNodes.map((node, index) => {
            const originalIndex = scene.nodes.length - index - 1;
            const segmentWidth = node.size * 1.28;
            const segmentHeight = node.size * 0.88;
            const stripeVisible =
              originalIndex > 2 &&
              originalIndex < scene.nodes.length - 3 &&
              originalIndex % 3 === 0;
            const glowColor = getGlowColor(node.progress, activeEffectKind);

            return (
              <React.Fragment key={`body-${originalIndex}`}>
                <View
                  pointerEvents="none"
                  style={[
                    styles.bodyGlow,
                    {
                      backgroundColor: glowColor,
                      borderRadius: (segmentHeight * 1.55) / 2,
                      height: segmentHeight * 1.55,
                      left: node.x - (segmentWidth * 1.55) / 2,
                      opacity: (1 - node.progress) * 0.28,
                      top: node.y - (segmentHeight * 1.55) / 2,
                      transform: [{ rotate: `${node.rotation}rad` }],
                      width: segmentWidth * 1.55,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bodySegment,
                    {
                      backgroundColor: bodyColor,
                      borderRadius: segmentHeight / 2,
                      height: segmentHeight,
                      left: node.x - segmentWidth / 2,
                      top: node.y - segmentHeight / 2,
                      transform: [{ rotate: `${node.rotation}rad` }],
                      width: segmentWidth,
                    },
                  ]}
                >
                  <View style={styles.bodyHighlight} />
                  <View style={styles.bodyShadow} />
                  {stripeVisible ? <View style={styles.bodyStripe} /> : null}
                </View>
              </React.Fragment>
            );
          })}

          {scene.particles.map((particle) => {
            const age = scene.elapsedTime - particle.spawnTime;
            const opacity = Math.max(0, 1 - age / particle.lifetime);

            return (
              <View
                key={particle.id}
                pointerEvents="none"
                style={[
                  styles.particle,
                  {
                    backgroundColor: particle.color,
                    borderRadius: particle.size / 2,
                    height: particle.size,
                    left: particle.x - particle.size / 2,
                    opacity,
                    top: particle.y - particle.size / 2,
                    width: particle.size,
                  },
                ]}
              />
            );
          })}

          {headNode ? (
            <View
              style={[
                styles.headWrap,
                {
                  height: headNode.size * 1.14,
                  left: headNode.x - (headNode.size * 1.56) / 2,
                  top: headNode.y - (headNode.size * 1.14) / 2,
                  transform: [{ rotate: `${scene.headAngle}rad` }],
                  width: headNode.size * 1.56,
                },
              ]}
            >
              <View
                style={[
                  styles.headShape,
                  {
                    backgroundColor: headColors.head,
                  },
                ]}
              >
                <View style={styles.headCrown} />
                <View
                  style={[
                    styles.headBelly,
                    {
                      backgroundColor: headColors.belly,
                    },
                  ]}
                />
                <View style={[styles.headEye, styles.headEyeLeft]}>
                  <View style={styles.headPupil} />
                </View>
                <View style={[styles.headEye, styles.headEyeRight]}>
                  <View style={styles.headPupil} />
                </View>
                <View style={[styles.headNostril, styles.headNostrilLeft]} />
                <View style={[styles.headNostril, styles.headNostrilRight]} />
                {scene.tongueLength > 0 ? (
                  <View
                    style={[
                      styles.tongue,
                      {
                        width: scene.tongueLength,
                      },
                    ]}
                  >
                    <View style={[styles.tongueFork, styles.tongueForkTop]} />
                    <View
                      style={[styles.tongueFork, styles.tongueForkBottom]}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {gameState === "gameover" ? (
            <View style={styles.gameOverOverlay}>
              <View
                style={[
                  styles.gameOverCard,
                  {
                    transform: [{ scale: scene.cardScale }],
                  },
                ]}
              >
                <Text style={styles.gameOverTitle}>Game Over</Text>
                <Text style={styles.gameOverText}>Final Score: {score}</Text>
                <Text style={styles.gameOverText}>High Score: {highScore}</Text>
                <Text style={styles.gameOverText}>Max Combo: {scene.maxCombo}</Text>
                <Text style={styles.gameOverText}>
                  Survival Time: {formatDuration(scene.survivalTime)}
                </Text>
                <Text style={styles.gameOverText}>
                  Power-ups: {scene.powerUpsCollected}
                </Text>

                <Pressable
                  onPress={onPlayAgain}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && styles.primaryButtonPressed,
                  ]}
                >
                  <Text style={styles.primaryButtonLabel}>Play Again</Text>
                </Pressable>

                <Pressable
                  onPress={handleShareScore}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    pressed && styles.primaryButtonPressed,
                  ]}
                >
                  <Text style={styles.secondaryButtonLabel}>Share Score</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {leadPoint !== null && headNode !== undefined
            ? (() => {
                const dx = leadPoint.x - headNode.x;
                const dy = leadPoint.y - headNode.y;
                const length = Math.hypot(dx, dy);
                const angle = Math.atan2(dy, dx);

                return (
                  <View
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      left: headNode.x,
                      top: headNode.y - 1,
                      width: length,
                      height: 2,
                      borderRadius: 999,
                      backgroundColor: "rgba(125, 211, 252, 0.55)",
                      shadowColor: "#38bdf8",
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: 0.6,
                      shadowRadius: 8,
                      transform: [{ rotate: `${angle}rad` }],
                      transformOrigin: "left center",
                    }}
                  />
                );
              })()
            : null}

          {leadPoint !== null ? (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: leadPoint.x - 8,
                top: leadPoint.y - 8,
                width: 16,
                height: 16,
                borderRadius: 999,
                borderWidth: 2,
                borderColor: "rgba(224, 242, 254, 0.95)",
                backgroundColor: "#7dd3fc",
                shadowColor: "#38bdf8",
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.9,
                shadowRadius: 12,
                elevation: 8,
              }}
            />
          ) : null}
        </View>
      </View>

      <Text style={styles.floatingHint}>Touch and drag to lead the snake</Text>
    </View>
  );
}
