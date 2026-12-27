import { ParticleState } from '../types/firework';

export class FireworkParticle implements ParticleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  secondaryColor: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  brightness: number;
  twinkle: boolean;
  history: Array<{ x: number; y: number }>;
  private maxHistory: number;

  constructor(params: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: string;
    secondaryColor?: string;
    size?: number;
    maxLife: number;
    gravity?: number;
    drag?: number;
    brightness?: number;
    twinkle?: boolean;
    maxHistory?: number;
  }) {
    this.x = params.x;
    this.y = params.y;
    this.vx = params.vx;
    this.vy = params.vy;
    this.color = params.color;
    this.secondaryColor = params.secondaryColor ?? params.color;
    this.size = params.size ?? 2.4;
    this.alpha = 1;
    this.life = 0;
    this.maxLife = Math.max(0.1, params.maxLife);
    this.gravity = params.gravity ?? 95;
    this.drag = params.drag ?? 0.965;
    this.brightness = params.brightness ?? 1;
    this.twinkle = params.twinkle ?? false;
    this.maxHistory = params.maxHistory ?? 7;
    this.history = [{ x: this.x, y: this.y }];
  }

  get progress(): number {
    return Math.min(1, this.life / this.maxLife);
  }

  get isAlive(): boolean {
    return this.life < this.maxLife && this.alpha > 0.01;
  }

  recordTrail(): void {
    this.history.push({ x: this.x, y: this.y });
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
  }
}
