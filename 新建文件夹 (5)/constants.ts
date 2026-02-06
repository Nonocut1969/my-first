export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const WORLD_WIDTH = 2500;
export const WORLD_HEIGHT = 2500;

export const GAME_DURATION_SEC = 180; // 3 minutes
export const MAX_WEAPON_LEVEL = 5;

export const PLAYER_SIZE = 24;
export const PLAYER_COLOR = '#00FFFF'; // Cyan
export const INITIAL_HP = 100;
export const PLAYER_SPEED = 3.0; 

// Initial Cleaver Stats
export const CLEAVER_DAMAGE = 20;
export const CLEAVER_RANGE = 120;
export const CLEAVER_COOLDOWN = 3000;
export const CLEAVER_KNOCKBACK = 20;

// Pistol Stats
export const PISTOL_DAMAGE = 10;
export const PISTOL_COOLDOWN = 250; // 4 shots per sec
export const PISTOL_SPEED = 8.0; // Projectile speed
export const PISTOL_PENETRATION = 0;
export const PISTOL_LIFE_MS = 2000;
export const PISTOL_KNOCKBACK = 10;

// Boomerang Stats
export const BOOMERANG_DAMAGE = 20;
export const BOOMERANG_COOLDOWN = 8000; // 8 seconds cycle
export const BOOMERANG_DURATION_MS = 4000; // 4 seconds active
export const BOOMERANG_SPEED = 2.0; // 2.0 rad/s
export const BOOMERANG_RADIUS = 100;
export const BOOMERANG_INITIAL_COUNT = 3;
export const BOOMERANG_KNOCKBACK = 10;

// Laser Stats
export const LASER_DAMAGE = 2.5;
export const LASER_TICK_FRAMES = 5; // Damage every 5 frames
export const LASER_WIDTH = 2; // Very thin
export const LASER_COLOR = '#FF0055'; // Neon Pink/Red
export const LASER_MAX_RANGE = 1200; // Effectively infinite on screen

// Basic Enemy
export const ENEMY_SIZE = 20;
export const ENEMY_COLOR = '#ff4444';
export const ENEMY_HP = 20;
export const ENEMY_SPEED = 1.5;
export const ENEMY_DAMAGE = 5;

// Dasher Enemy
export const ENEMY_DASHER_SIZE = 40;
export const ENEMY_DASHER_COLOR = '#8A2BE2'; // Blue-Purple
export const ENEMY_DASHER_HP = 300;
export const ENEMY_DASHER_DAMAGE = 50;
export const ENEMY_DASHER_SPEED_IDLE = 0;
export const ENEMY_DASHER_SPEED_DASH = 15.0; // Very fast
export const DASHER_CYCLE_TIME = 3000; // 3 seconds total cycle
export const DASHER_TELEGRAPH_TIME = 1000; // 1 second warning
export const DASHER_DASH_TIME = 500; // 0.5 second dash

// Tower Enemy
export const ENEMY_TOWER_SIZE = 50;
export const ENEMY_TOWER_COLOR = '#3d2b1f'; // Brown-Black
export const ENEMY_TOWER_HP = 9999;
export const ENEMY_TOWER_DAMAGE = 500;

export const XP_PER_GEM = 5;

export const GEM_SIZE = 8;
export const GEM_COLOR = '#33ff33';
export const CHEST_SIZE = 24;
export const CHEST_COLOR = '#FFD700'; // Gold

export const SPAWN_RATE_MS = 800;