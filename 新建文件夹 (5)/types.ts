export enum GameStatus {
  MENU,
  PLAYING,
  PAUSED, // For Level Up
  GAME_OVER,
  VICTORY
}

export interface Point {
  x: number;
  y: number;
}

export interface Entity extends Point {
  id: number;
  size: number;
  color: string;
}

export type WeaponType = 'CLEAVER' | 'PISTOL' | 'BOOMERANG' | 'LASER';

export interface Weapon {
  type: WeaponType;
  level: number;
  damage: number;
  cooldownMs: number;
  lastFireTime: number;
  // Specifics
  range?: number;        // For Cleaver and Boomerang Radius
  penetration?: number;  // For Pistol and Laser
  projectileSpeed?: number; // For Pistol
  count?: number;        // For Boomerang quantity
  tickTimer?: number;    // For Laser damage interval
}

export interface Projectile extends Entity {
  vx: number;
  vy: number;
  damage: number;
  penetration: number;
  life: number;
  hitIds: number[];
  knockback: number;
  // Specifics
  type?: 'BULLET' | 'BOOMERANG';
  orbitAngle?: number;
  orbitRadius?: number;
  orbitSpeed?: number;
  tickTimer?: number; // For periodic hit reset (Boomerang)
}

export interface Player extends Entity {
  hp: number;
  maxHp: number;
  xp: number;
  level: number;
  speed: number;
  facing: Point;
  weapons: Weapon[];
}

export type EnemyType = 'BASIC' | 'DASHER' | 'TOWER';

export type EnemyState = 'IDLE' | 'TELEGRAPH' | 'DASH';

export interface Enemy extends Entity {
  hp: number;
  maxHp: number;
  speed: number;
  type: EnemyType;
  damage: number;
  // Dasher Specifics
  state?: EnemyState;
  stateTimer?: number;
  targetDir?: Point; // Normalized vector for dash direction
}

export interface Gem extends Entity {
  value: number;
  type: 'XP' | 'CHEST';
  spawnTime?: number;
}

export interface Particle extends Entity {
  life: number; // frames
  maxLife: number;
  angle?: number; // for fan attack visual
  type: 'text' | 'fan' | 'blood' | 'screen_flash';
  text?: string;
}

export interface UpgradeOption {
  id: string;
  name: string;
  description: string;
  icon?: string; // Emoji
  weaponType?: WeaponType; // If associated with a weapon
  effectType: 'WEAPON_UNLOCK' | 'WEAPON_UPGRADE' | 'PLAYER_STAT';
  target: string; // 'CLEAVER', 'PISTOL', 'BOOMERANG', 'HP', 'SPEED'
  value: number; // Amount to add
  subProperty?: 'DAMAGE' | 'RANGE' | 'COOLDOWN' | 'PENETRATION' | 'COUNT'; // Which property of weapon to upgrade
}