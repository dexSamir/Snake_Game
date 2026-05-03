import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  PanResponder,
  SafeAreaView,
  StatusBar,
  useWindowDimensions,
} from "react-native";

import { saveRun } from "./snake/leaderboard";
import { SnakeBoard } from "./snake/components/SnakeBoard";
import { StartScreen } from "./snake/components/StartScreen";
import {
  buildVisualNodes,
  COMBO_TIMEOUT_SECONDS,
  computeSpeed,
  createSimulation,
  distance,
  getMetrics,
  getTongueLength,
  getPowerUpDuration,
  GROWTH_SEGMENTS,
  HIGH_SCORE_KEY,
  INITIAL_SIZE_SCALE,
  MAX_FRAME_DELTA,
  MAX_SIZE_SCALE,
  rotateTowards,
  sampleTrailNodes,
  SIZE_SCALE_STEP,
  spawnFood,
  tickPowerUps,
} from "./snake/gameEngine";
import { styles } from "./snake/styles";
import {
  Bounds,
  ComboText,
  GameState,
  Particle,
  Position,
  RenderNode,
  SceneState,
  SimulationState,
} from "./snake/types";

type ComboTextRuntime = Omit<ComboText, "opacity"> & {
  spawnTime: number;
};

const COMBO_TEXT_LIFETIME = 0.9;
const FOOD_PARTICLE_COLORS = ["#4ade80", "#86efac", "#fbbf24", "#f87171"];
const GAME_OVER_PARTICLE_COLORS = ["#f87171", "#fca5a5", "#ef4444"];
const GAME_OVER_SCALE_DURATION_MS = 300;

function fireHaptic(task: () => Promise<unknown>) {
  try {
    void task().catch(() => {});
  } catch {
    // Haptics fail silently on simulators and unsupported devices.
  }
}

function getMultiplierForCombo(combo: number): number {
  if (combo >= 15) {
    return 5;
  }

  if (combo >= 7) {
    return 3;
  }

  if (combo >= 3) {
    return 2;
  }

  return 1;
}

function createParticleBurst(
  origin: Position,
  count: number,
  colors: string[],
  elapsedTime: number,
): Particle[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 180 + Math.random() * 140;

    return {
      color: colors[Math.floor(Math.random() * colors.length)],
      id: `particle-${Math.round(elapsedTime * 1000)}-${index}-${Math.random()
        .toString(36)
        .slice(2, 7)}`,
      lifetime: 0.55,
      size: 5 + Math.random() * 4,
      spawnTime: elapsedTime,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      x: origin.x,
      y: origin.y,
    };
  });
}

export default function SnakeGameScreen() {
  const { height, width } = useWindowDimensions();
  const boardBounds = {
    height: Math.max(320, height - 140),
    width: Math.max(280, width - 10),
  };

  const initialState = useRef(createSimulation(boardBounds));
  const [scene, setScene] = useState<SceneState>({
    ...initialState.current.scene,
    leadPoint: null,
  });
  const [gameState, setGameState] = useState<GameState>("idle");
  const [highScore, setHighScore] = useState(0);
  const [score, setScore] = useState(0);

  const boardBoundsRef = useRef<Bounds>(boardBounds);
  const comboTextRef = useRef<ComboTextRuntime | null>(null);
  const foodRef = useRef<Position>(initialState.current.scene.food);
  const frameIdRef = useRef<number | null>(null);
  const gameOverAnimStartRef = useRef<number | null>(null);
  const gameStateRef = useRef<GameState>("idle");
  const highScoreRef = useRef(0);
  const lastFrameTimeRef = useRef<number | null>(null);
  const leadPointRef = useRef<Position | null>(null);
  const maxComboRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const powerUpsCollectedRef = useRef(0);
  const sceneRef = useRef<SceneState>({
    ...initialState.current.scene,
    leadPoint: null,
  });
  const scoreRef = useRef(0);
  const simulationRef = useRef<SimulationState>(
    initialState.current.simulation,
  );
  const survivalTimeRef = useRef(0);

  const commitScene = (nextScene: SceneState) => {
    sceneRef.current = nextScene;
    setScene(nextScene);
  };

  const getVisibleComboText = (elapsedTime: number): ComboText | null => {
    const runtimeComboText = comboTextRef.current;

    if (!runtimeComboText) {
      return null;
    }

    const age = elapsedTime - runtimeComboText.spawnTime;
    const opacity = Math.max(0, 1 - age / COMBO_TEXT_LIFETIME);

    if (opacity <= 0) {
      comboTextRef.current = null;
      return null;
    }

    return {
      opacity,
      value: runtimeComboText.value,
      x: runtimeComboText.x,
      y: runtimeComboText.y,
    };
  };

  const buildSceneSnapshot = ({
    activeEffect = simulationRef.current.activeEffect,
    cardScale = gameStateRef.current === "gameover" ? 0.85 : 1,
    elapsedTime,
    food,
    headAngle,
    nodes,
    tongueLength,
  }: {
    activeEffect?: SimulationState["activeEffect"];
    cardScale?: number;
    elapsedTime: number;
    food: Position;
    headAngle: number;
    nodes: RenderNode[];
    tongueLength: number;
  }): SceneState => ({
    activeEffect,
    applePulse: 1 + Math.sin(elapsedTime * 5) * 0.04,
    cardScale,
    combo: simulationRef.current.combo,
    comboText: getVisibleComboText(elapsedTime),
    elapsedTime,
    food,
    headAngle,
    leadPoint: leadPointRef.current,
    maxCombo: maxComboRef.current,
    multiplier: simulationRef.current.multiplier,
    nodes,
    particles: particlesRef.current,
    powerUpPulse: Math.sin(elapsedTime * 4) * 0.06 + 1,
    powerUps: simulationRef.current.powerUps,
    powerUpsCollected: powerUpsCollectedRef.current,
    survivalTime: survivalTimeRef.current,
    tongueLength,
  });

  const updateParticles = (deltaTime: number, elapsedTime: number) => {
    particlesRef.current = particlesRef.current
      .map((particle) => ({
        ...particle,
        vx: particle.vx * 0.92,
        vy: particle.vy * 0.92,
        x: particle.x + particle.vx * deltaTime,
        y: particle.y + particle.vy * deltaTime,
      }))
      .filter(
        (particle) => elapsedTime - particle.spawnTime <= particle.lifetime,
      );
  };

  const emitParticles = (
    origin: Position,
    count: number,
    colors: string[],
    elapsedTime: number,
  ) => {
    particlesRef.current = [
      ...particlesRef.current,
      ...createParticleBurst(origin, count, colors, elapsedTime),
    ];
  };

  const stopLoop = () => {
    if (frameIdRef.current !== null) {
      cancelAnimationFrame(frameIdRef.current);
      frameIdRef.current = null;
    }
    lastFrameTimeRef.current = null;
  };

  const getGameOverCardScale = (timestamp: number): number => {
    const animationStart = gameOverAnimStartRef.current;

    if (animationStart === null) {
      return 1;
    }

    const progress = Math.min(
      1,
      (timestamp - animationStart) / GAME_OVER_SCALE_DURATION_MS,
    );

    return 0.85 + progress * 0.15;
  };

  useEffect(() => {
    boardBoundsRef.current = boardBounds;

    if (gameStateRef.current === "idle") {
      const next = createSimulation(boardBounds);
      const nextScene = {
        ...next.scene,
        leadPoint: null,
      };

      leadPointRef.current = null;
      simulationRef.current = next.simulation;
      sceneRef.current = nextScene;
      foodRef.current = next.scene.food;
      particlesRef.current = [];
      comboTextRef.current = null;
      commitScene(nextScene);
    }
  }, [boardBounds.height, boardBounds.width]);

  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const storedScore = await AsyncStorage.getItem(HIGH_SCORE_KEY);
        const parsedScore = storedScore ? Number.parseInt(storedScore, 10) : 0;
        const safeScore = Number.isNaN(parsedScore) ? 0 : parsedScore;

        setHighScore(safeScore);
        highScoreRef.current = safeScore;
      } catch {
        setHighScore(0);
        highScoreRef.current = 0;
      }
    };

    void loadHighScore();
  }, []);

  useEffect(() => {
    return () => {
      stopLoop();
    };
  }, []);

  const updateHighScore = async (nextHighScore: number) => {
    setHighScore(nextHighScore);
    highScoreRef.current = nextHighScore;

    try {
      await AsyncStorage.setItem(HIGH_SCORE_KEY, String(nextHighScore));
    } catch {
      // The game should continue working even if high-score persistence fails.
    }
  };

  const endGame = (finalScore: number, elapsedTime: number) => {
    leadPointRef.current = null;
    survivalTimeRef.current = elapsedTime;
    gameOverAnimStartRef.current = performance.now();
    setGameState("gameover");
    gameStateRef.current = "gameover";

    fireHaptic(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    );

    if (finalScore > highScoreRef.current) {
      void updateHighScore(finalScore);
    }

    void saveRun({
      combo: maxComboRef.current,
      date: new Date().toISOString(),
      duration: Math.floor(elapsedTime),
      score: finalScore,
    });
  };

  const resetGame = () => {
    const next = createSimulation(boardBoundsRef.current);
    const nextScene = {
      ...next.scene,
      leadPoint: null,
    };

    leadPointRef.current = null;
    simulationRef.current = next.simulation;
    foodRef.current = next.scene.food;
    comboTextRef.current = null;
    gameOverAnimStartRef.current = null;
    maxComboRef.current = 0;
    particlesRef.current = [];
    powerUpsCollectedRef.current = 0;
    scoreRef.current = 0;
    survivalTimeRef.current = 0;
    stopLoop();
    commitScene(nextScene);
    setScore(0);
  };

  const startGame = () => {
    resetGame();
    setGameState("running");
    gameStateRef.current = "running";
  };

  const setLeadPoint = (x: number, y: number) => {
    if (gameStateRef.current !== "running") {
      return;
    }

    const nextLeadPoint = { x, y };
    leadPointRef.current = nextLeadPoint;
    commitScene({
      ...sceneRef.current,
      leadPoint: nextLeadPoint,
    });
  };

  const clearLeadPoint = () => {
    leadPointRef.current = null;

    if ((sceneRef.current.leadPoint ?? null) === null) {
      return;
    }

    commitScene({
      ...sceneRef.current,
      leadPoint: null,
    });
  };

  const advanceGame = (deltaTime: number) => {
    const simulation = simulationRef.current;
    const bounds = boardBoundsRef.current;
    const metrics = getMetrics(bounds);
    const lead = leadPointRef.current;
    const headSize = metrics.headSize * simulation.sizeScale;

    if (lead !== null) {
      const dx = lead.x - simulation.head.x;
      const dy = lead.y - simulation.head.y;
      const dist = Math.hypot(dx, dy);

      if (dist > headSize * 1.5) {
        simulation.targetAngle = Math.atan2(dy, dx);
      }
    }

    simulation.elapsedTime += deltaTime;
    survivalTimeRef.current = simulation.elapsedTime;

    if (
      simulation.combo > 0 &&
      simulation.elapsedTime - simulation.lastEatTime > COMBO_TIMEOUT_SECONDS
    ) {
      simulation.combo = 0;
      simulation.multiplier = 1;
    }

    tickPowerUps(simulation, bounds, metrics);

    const turnScale =
      scoreRef.current > metrics.turnPenaltyStartScore
        ? Math.max(
            metrics.minTurnScale,
            1 -
              Math.min(
                scoreRef.current - metrics.turnPenaltyStartScore,
                metrics.turnPenaltyRange,
              ) *
                0.0075,
          )
        : 1;
    const nextAngle = rotateTowards(
      simulation.angle,
      simulation.targetAngle,
      metrics.turnSpeed * turnScale * deltaTime,
    );
    const nextSpeed = computeSpeed(
      metrics.baseSpeed,
      scoreRef.current,
      simulation.activeEffect,
    );
    const nextHead = {
      x: simulation.head.x + Math.cos(nextAngle) * nextSpeed * deltaTime,
      y: simulation.head.y + Math.sin(nextAngle) * nextSpeed * deltaTime,
    };
    const nextTrail = [nextHead, ...simulation.trail];
    const maxTrailPoints = Math.max(220, simulation.segmentCount * 20);

    if (nextTrail.length > maxTrailPoints) {
      nextTrail.length = maxTrailPoints;
    }

    simulation.angle = nextAngle;
    simulation.head = nextHead;
    simulation.phase += deltaTime * 11;
    simulation.speed = nextSpeed;
    simulation.trail = nextTrail;

    updateParticles(deltaTime, simulation.elapsedTime);

    let sampledNodes = sampleTrailNodes(
      nextTrail,
      simulation.segmentCount,
      metrics.segmentSpacing,
    );
    let scaledHeadSize = metrics.headSize * simulation.sizeScale;
    let renderNodes = buildVisualNodes(
      sampledNodes,
      scaledHeadSize,
      simulation.phase,
    );

    const collectedPowerUp = simulation.powerUps.find(
      (powerUp) =>
        distance(nextHead, powerUp.position) <
        scaledHeadSize * 0.62 + metrics.appleSize * 0.44,
    );

    if (collectedPowerUp) {
      simulation.powerUps = simulation.powerUps.filter(
        (powerUp) => powerUp.id !== collectedPowerUp.id,
      );
      powerUpsCollectedRef.current += 1;

      fireHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));

      if (collectedPowerUp.kind === "shrink") {
        simulation.segmentCount = Math.max(
          3,
          simulation.segmentCount - Math.floor(simulation.segmentCount * 0.35),
        );
        simulation.sizeScale = Math.max(
          INITIAL_SIZE_SCALE,
          simulation.sizeScale - 0.12,
        );
      } else {
        const duration = getPowerUpDuration(collectedPowerUp.kind);

        simulation.activeEffect = {
          duration,
          endsAt: simulation.elapsedTime + duration,
          kind: collectedPowerUp.kind,
        };
      }

      sampledNodes = sampleTrailNodes(
        nextTrail,
        simulation.segmentCount,
        metrics.segmentSpacing,
      );
      scaledHeadSize = metrics.headSize * simulation.sizeScale;
      renderNodes = buildVisualNodes(
        sampledNodes,
        scaledHeadSize,
        simulation.phase,
      );
    }

    let nextFood = foodRef.current;

    if (simulation.activeEffect?.kind === "magnet") {
      nextFood = {
        x: nextFood.x + (nextHead.x - nextFood.x) * 0.04,
        y: nextFood.y + (nextHead.y - nextFood.y) * 0.04,
      };
      foodRef.current = nextFood;
    }

    const hitWall =
      simulation.activeEffect?.kind === "ghost"
        ? false
        : nextHead.x < metrics.wallPadding ||
          nextHead.x > bounds.width - metrics.wallPadding ||
          nextHead.y < metrics.wallPadding ||
          nextHead.y > bounds.height - metrics.wallPadding;
    const hitSelf = sampledNodes
      .slice(7)
      .some((node) => distance(nextHead, node) < scaledHeadSize * 0.66);

    if (hitWall || hitSelf) {
      leadPointRef.current = null;
      emitParticles(
        nextHead,
        22,
        GAME_OVER_PARTICLE_COLORS,
        simulation.elapsedTime,
      );

      commitScene(
        buildSceneSnapshot({
          activeEffect: simulation.activeEffect,
          cardScale: 0.85,
          elapsedTime: simulation.elapsedTime,
          food: nextFood,
          headAngle: nextAngle,
          nodes: renderNodes,
          tongueLength: getTongueLength(simulation.elapsedTime, scaledHeadSize),
        }),
      );
      endGame(scoreRef.current, simulation.elapsedTime);
      return;
    }

    if (
      distance(nextHead, nextFood) <
      scaledHeadSize * 0.62 + metrics.appleSize * 0.44
    ) {
      simulation.combo += 1;
      simulation.multiplier = getMultiplierForCombo(simulation.combo);
      simulation.lastEatTime = simulation.elapsedTime;
      maxComboRef.current = Math.max(maxComboRef.current, simulation.combo);

      const milestoneReached =
        simulation.combo === 3 ||
        simulation.combo === 7 ||
        simulation.combo === 15;
      const pointsEarned =
        simulation.activeEffect?.kind === "frenzy"
          ? 3
          : 1 * simulation.multiplier;
      const nextScore = scoreRef.current + pointsEarned;

      simulation.segmentCount += GROWTH_SEGMENTS;
      simulation.sizeScale = Math.min(
        MAX_SIZE_SCALE,
        simulation.sizeScale + SIZE_SCALE_STEP,
      );
      scoreRef.current = nextScore;

      setScore(nextScore);

      if (nextScore > highScoreRef.current) {
        void updateHighScore(nextScore);
      }

      comboTextRef.current = {
        spawnTime: simulation.elapsedTime,
        value: `+${pointsEarned} x${simulation.multiplier}`,
        x: nextFood.x,
        y: nextFood.y,
      };

      emitParticles(nextFood, 10, FOOD_PARTICLE_COLORS, simulation.elapsedTime);

      fireHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));

      if (milestoneReached) {
        fireHaptic(() =>
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
        );
      }

      sampledNodes = sampleTrailNodes(
        nextTrail,
        simulation.segmentCount,
        metrics.segmentSpacing,
      );
      scaledHeadSize = metrics.headSize * simulation.sizeScale;
      renderNodes = buildVisualNodes(
        sampledNodes,
        scaledHeadSize,
        simulation.phase,
      );

      nextFood = spawnFood(bounds, renderNodes, metrics.appleSize);
      foodRef.current = nextFood;

      commitScene(
        buildSceneSnapshot({
          elapsedTime: simulation.elapsedTime,
          food: nextFood,
          headAngle: nextAngle,
          nodes: renderNodes,
          tongueLength: getTongueLength(simulation.elapsedTime, scaledHeadSize),
        }),
      );
      return;
    }

    commitScene(
      buildSceneSnapshot({
        elapsedTime: simulation.elapsedTime,
        food: nextFood,
        headAngle: nextAngle,
        nodes: renderNodes,
        tongueLength: getTongueLength(simulation.elapsedTime, scaledHeadSize),
      }),
    );
  };

  useEffect(() => {
    if (gameState === "idle") {
      stopLoop();
      return;
    }

    if (gameState === "running") {
      const runFrame = (timestamp: number) => {
        if (gameStateRef.current !== "running") {
          stopLoop();
          return;
        }

        if (lastFrameTimeRef.current === null) {
          lastFrameTimeRef.current = timestamp;
        }

        const deltaTime = Math.min(
          (timestamp - lastFrameTimeRef.current) / 1000,
          MAX_FRAME_DELTA,
        );
        lastFrameTimeRef.current = timestamp;

        advanceGame(deltaTime);
        frameIdRef.current = requestAnimationFrame(runFrame);
      };

      frameIdRef.current = requestAnimationFrame(runFrame);
      return () => {
        stopLoop();
      };
    }

    const runGameOverFrame = (timestamp: number) => {
      if (gameStateRef.current !== "gameover") {
        stopLoop();
        return;
      }

      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = timestamp;
      }

      const deltaTime = Math.min(
        (timestamp - lastFrameTimeRef.current) / 1000,
        MAX_FRAME_DELTA,
      );
      lastFrameTimeRef.current = timestamp;

      const nextElapsedTime = sceneRef.current.elapsedTime + deltaTime;
      const headNode = sceneRef.current.nodes[0];

      updateParticles(deltaTime, nextElapsedTime);

      commitScene({
        ...sceneRef.current,
        cardScale: getGameOverCardScale(timestamp),
        comboText: getVisibleComboText(nextElapsedTime),
        elapsedTime: nextElapsedTime,
        particles: particlesRef.current,
        powerUpPulse: Math.sin(nextElapsedTime * 4) * 0.06 + 1,
        survivalTime: survivalTimeRef.current,
        leadPoint: leadPointRef.current,
        tongueLength: headNode
          ? getTongueLength(nextElapsedTime, headNode.size)
          : sceneRef.current.tongueLength,
      });

      if (
        particlesRef.current.length === 0 &&
        getGameOverCardScale(timestamp) >= 1 &&
        comboTextRef.current === null
      ) {
        stopLoop();
        return;
      }

      frameIdRef.current = requestAnimationFrame(runGameOverFrame);
    };

    frameIdRef.current = requestAnimationFrame(runGameOverFrame);
    return () => {
      stopLoop();
    };
  }, [gameState]);

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => gameStateRef.current === "running",
    onMoveShouldSetPanResponder: () => gameStateRef.current === "running",
    onPanResponderGrant: (evt) => {
      const { locationX, locationY } = evt.nativeEvent;
      setLeadPoint(locationX, locationY);
    },
    onPanResponderMove: (evt) => {
      const { locationX, locationY } = evt.nativeEvent;
      setLeadPoint(locationX, locationY);
    },
    onPanResponderRelease: () => {
      clearLeadPoint();
    },
    onPanResponderTerminate: () => {
      clearLeadPoint();
    },
  });

  const metrics = getMetrics(boardBounds);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#06111b" />
      {gameState === "idle" ? (
        <StartScreen highScore={highScore} onStart={startGame} />
      ) : (
        <SnakeBoard
          boardBounds={boardBounds}
          gameState={gameState}
          highScore={highScore}
          metrics={metrics}
          onPlayAgain={startGame}
          panHandlers={panResponder.panHandlers}
          scene={scene}
          score={score}
        />
      )}
    </SafeAreaView>
  );
}
