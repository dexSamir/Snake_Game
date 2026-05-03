import {
  ActiveEffect,
  Bounds,
  Metrics,
  Position,
  PowerUp,
  PowerUpKind,
  RenderNode,
  SceneState,
  SimulationState,
} from "./types";

export const COMBO_TIMEOUT_SECONDS = 2.5;
export const GROWTH_SEGMENTS = 1;
export const HIGH_SCORE_KEY = "@snake-game/high-score";
export const INITIAL_SEGMENTS = 6;
export const INITIAL_SIZE_SCALE = 0.72;
export const MAX_FRAME_DELTA = 0.034;
export const MAX_SIZE_SCALE = 1;
export const POWER_UP_LIFESPAN_SECONDS = 6;
export const SIZE_SCALE_STEP = 0.006;
export const SWIPE_THRESHOLD = 10;

export function distance(first: Position, second: Position): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function shortestAngleDelta(from: number, to: number): number {
  let delta = (to - from + Math.PI) % (Math.PI * 2);
  if (delta < 0) {
    delta += Math.PI * 2;
  }
  return delta - Math.PI;
}

export function rotateTowards(
  currentAngle: number,
  targetAngle: number,
  maxStep: number,
): number {
  const delta = shortestAngleDelta(currentAngle, targetAngle);

  if (Math.abs(delta) <= maxStep) {
    return currentAngle + delta;
  }

  return currentAngle + Math.sign(delta) * maxStep;
}

export function getMetrics(bounds: Bounds): Metrics {
  const scale = Math.min(bounds.width, bounds.height);

  return {
    appleSize: Math.max(28, scale * 0.082),
    baseSpeed: Math.max(150, scale * 0.42),
    headSize: Math.max(26, scale * 0.07),
    minTurnScale: 0.85,
    segmentSpacing: Math.max(14, scale * 0.043),
    turnPenaltyRange: 20,
    turnPenaltyStartScore: 20,
    turnSpeed: Math.PI * 2.15,
    wallPadding: Math.max(18, scale * 0.055),
  };
}

function createInitialTrail(
  head: Position,
  angle: number,
  segmentCount: number,
  spacing: number,
): Position[] {
  const direction = {
    x: Math.cos(angle),
    y: Math.sin(angle),
  };
  const step = Math.max(3, spacing * 0.24);
  const totalPoints = Math.ceil((segmentCount * spacing) / step) + 24;
  const trail = [head];

  for (let index = 1; index < totalPoints; index += 1) {
    trail.push({
      x: head.x - direction.x * step * index,
      y: head.y - direction.y * step * index,
    });
  }

  return trail;
}

export function sampleTrailNodes(
  trail: Position[],
  segmentCount: number,
  spacing: number,
): Position[] {
  if (trail.length === 0) {
    return [];
  }

  const firstPoint = trail[0];
  if (firstPoint === undefined) return [];
  const sampled: Position[] = [firstPoint];
  let remainingDistance = spacing;
  let anchor: Position = firstPoint;

  for (
    let trailIndex = 1;
    trailIndex < trail.length && sampled.length < segmentCount;
    trailIndex += 1
  ) {
    let from = anchor;
    const to = trail[trailIndex];
    if (to === undefined) break;
    let segmentDistance = distance(from, to);

    while (
      segmentDistance >= remainingDistance &&
      sampled.length < segmentCount
    ) {
      const ratio = remainingDistance / segmentDistance;
      const point = {
        x: from.x + (to.x - from.x) * ratio,
        y: from.y + (to.y - from.y) * ratio,
      };

      sampled.push(point);
      from = point;
      segmentDistance = distance(from, to);
      remainingDistance = spacing;
    }

    remainingDistance -= segmentDistance;
    anchor = to;
  }

  while (sampled.length < segmentCount) {
    const lastPoint = sampled[sampled.length - 1];
    if (lastPoint === undefined) break;
    sampled.push(lastPoint);
  }

  return sampled;
}

export function buildVisualNodes(
  sampledNodes: Position[],
  headSize: number,
  phase: number,
): RenderNode[] {
  return sampledNodes.map((node, index) => {
    const previous = sampledNodes[Math.max(0, index - 1)] ?? node;
    const next =
      sampledNodes[Math.min(sampledNodes.length - 1, index + 1)] ?? node;
    const tangent = {
      x: next.x - previous.x,
      y: next.y - previous.y,
    };
    const tangentLength = Math.max(1, Math.hypot(tangent.x, tangent.y));
    const normal = {
      x: -tangent.y / tangentLength,
      y: tangent.x / tangentLength,
    };
    const progress =
      sampledNodes.length > 1 ? index / (sampledNodes.length - 1) : 0;
    const wobble =
      index === 0
        ? 0
        : Math.sin(phase - index * 0.72) *
          headSize *
          0.18 *
          (1 - progress * 0.82);

    return {
      progress,
      rotation: Math.atan2(tangent.y, tangent.x),
      size: Math.max(headSize * 0.28, headSize * (1 - progress * 0.58)),
      x: node.x + normal.x * wobble,
      y: node.y + normal.y * wobble,
    };
  });
}

export function getTongueLength(
  elapsedTime: number,
  headSize: number,
): number {
  const cycle = elapsedTime % 2.3;

  if (cycle > 0.2) {
    return 0;
  }

  const phase = cycle / 0.2;
  return Math.sin(phase * Math.PI) * headSize * 0.68;
}

export function computeSpeed(
  baseSpeed: number,
  score: number,
  activeEffect: ActiveEffect | null,
): number {
  const scoreFactor =
    Math.min(score, 30) * 3.2 + Math.max(0, score - 30) * 1.1;
  const speed = baseSpeed + scoreFactor;

  if (activeEffect?.kind === "frenzy") {
    return speed * 1.6;
  }

  return speed;
}

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function createRuntimeId(prefix: string, elapsedTime: number): string {
  return `${prefix}-${Math.round(elapsedTime * 1000)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function getRandomWeightedPowerUpKind(): PowerUpKind {
  const roll = Math.random();

  if (roll < 0.25) {
    return "ghost";
  }

  if (roll < 0.55) {
    return "magnet";
  }

  if (roll < 0.75) {
    return "shrink";
  }

  return "frenzy";
}

export function getPowerUpDuration(kind: PowerUpKind): number {
  switch (kind) {
    case "ghost":
      return 5;
    case "magnet":
      return 4;
    case "frenzy":
      return 6;
    case "shrink":
      return 0;
  }
}

export function spawnFood(
  bounds: Bounds,
  nodes: RenderNode[],
  appleSize: number,
): Position {
  const minX = appleSize;
  const maxX = bounds.width - appleSize;
  const minY = Math.max(appleSize + 72, bounds.height * 0.14);
  const maxY = bounds.height - appleSize;

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const candidate = {
      x: randomInRange(minX, maxX),
      y: randomInRange(minY, maxY),
    };

    const collidesWithSnake = nodes.some(
      (node) => distance(candidate, node) < node.size * 0.8 + appleSize * 0.64,
    );

    if (!collidesWithSnake) {
      return candidate;
    }
  }

  return {
    x: bounds.width * 0.72,
    y: bounds.height * 0.55,
  };
}

export function tickPowerUps(
  simulation: SimulationState,
  bounds: Bounds,
  metrics: Metrics,
): void {
  simulation.powerUps = simulation.powerUps.filter(
    (powerUp) =>
      simulation.elapsedTime - powerUp.spawnTime <= powerUp.lifespan,
  );

  if (
    simulation.activeEffect &&
    simulation.elapsedTime >= simulation.activeEffect.endsAt
  ) {
    simulation.activeEffect = null;
  }

  if (simulation.powerUps.length > 0 || Math.random() >= 0.004) {
    return;
  }

  const sampledNodes = sampleTrailNodes(
    simulation.trail,
    simulation.segmentCount,
    metrics.segmentSpacing,
  );
  const renderNodes = buildVisualNodes(
    sampledNodes,
    metrics.headSize * simulation.sizeScale,
    simulation.phase,
  );
  const powerUp: PowerUp = {
    id: createRuntimeId("power-up", simulation.elapsedTime),
    kind: getRandomWeightedPowerUpKind(),
    lifespan: POWER_UP_LIFESPAN_SECONDS,
    position: spawnFood(bounds, renderNodes, metrics.appleSize * 1.1),
    spawnTime: simulation.elapsedTime,
  };

  simulation.powerUps = [powerUp];
}

export function createSimulation(bounds: Bounds): {
  scene: SceneState;
  simulation: SimulationState;
} {
  const metrics = getMetrics(bounds);
  const head = {
    x: bounds.width * 0.34,
    y: bounds.height * 0.56,
  };
  const simulation: SimulationState = {
    activeEffect: null,
    angle: 0,
    combo: 0,
    elapsedTime: 0,
    head,
    lastEatTime: Number.NEGATIVE_INFINITY,
    multiplier: 1,
    phase: 0,
    powerUps: [],
    segmentCount: INITIAL_SEGMENTS,
    sizeScale: INITIAL_SIZE_SCALE,
    speed: metrics.baseSpeed,
    targetAngle: 0,
    trail: createInitialTrail(
      head,
      0,
      INITIAL_SEGMENTS,
      metrics.segmentSpacing,
    ),
  };
  const sampledNodes = sampleTrailNodes(
    simulation.trail,
    simulation.segmentCount,
    metrics.segmentSpacing,
  );
  const renderNodes = buildVisualNodes(
    sampledNodes,
    metrics.headSize * simulation.sizeScale,
    simulation.phase,
  );
  const food = spawnFood(bounds, renderNodes, metrics.appleSize);

  return {
    scene: {
      activeEffect: null,
      applePulse: 1,
      cardScale: 1,
      combo: 0,
      comboText: null,
      food,
      headAngle: 0,
      elapsedTime: 0,
      maxCombo: 0,
      multiplier: 1,
      nodes: renderNodes,
      particles: [],
      powerUpPulse: 1,
      powerUps: [],
      powerUpsCollected: 0,
      survivalTime: 0,
      tongueLength: 0,
    },
    simulation,
  };
}
