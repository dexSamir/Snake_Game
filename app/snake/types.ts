export type Position = { x: number; y: number };

export type GameState = "idle" | "running" | "gameover";

export type PowerUpKind = "ghost" | "magnet" | "shrink" | "frenzy";

export type PowerUp = {
  id: string;
  kind: PowerUpKind;
  position: Position;
  spawnTime: number;
  lifespan: number;
};

export type ActiveEffect = {
  kind: PowerUpKind;
  endsAt: number;
  duration: number;
};

export type Particle = {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spawnTime: number;
  lifetime: number;
  size: number;
  color: string;
};

export type ComboText = {
  value: string;
  x: number;
  y: number;
  opacity: number;
};

export type SimulationState = {
  activeEffect: ActiveEffect | null;
  angle: number;
  combo: number;
  elapsedTime: number;
  head: Position;
  lastEatTime: number;
  multiplier: number;
  phase: number;
  powerUps: PowerUp[];
  segmentCount: number;
  sizeScale: number;
  speed: number;
  targetAngle: number;
  trail: Position[];
};

export type RenderNode = {
  progress: number;
  rotation: number;
  size: number;
  x: number;
  y: number;
};

export type SceneState = {
  activeEffect: ActiveEffect | null;
  applePulse: number;
  cardScale: number;
  combo: number;
  comboText: ComboText | null;
  food: Position;
  headAngle: number;
  elapsedTime: number;
  leadPoint?: Position | null;
  maxCombo: number;
  multiplier: number;
  nodes: RenderNode[];
  particles: Particle[];
  powerUpPulse: number;
  powerUps: PowerUp[];
  powerUpsCollected: number;
  survivalTime: number;
  tongueLength: number;
};

export type Bounds = {
  height: number;
  width: number;
};

export type Metrics = {
  appleSize: number;
  baseSpeed: number;
  headSize: number;
  minTurnScale: number;
  segmentSpacing: number;
  turnPenaltyRange: number;
  turnPenaltyStartScore: number;
  turnSpeed: number;
  wallPadding: number;
};
