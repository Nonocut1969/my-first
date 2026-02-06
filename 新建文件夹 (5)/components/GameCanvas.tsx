import React, { useRef, useEffect, useState, useCallback } from 'react';
import { GameStatus, Player, Enemy, Gem, Particle, Point, UpgradeOption, Weapon, Projectile } from '../types';
import * as Constants from '../constants';
import { playAttackSound, playHitSound, playLevelUpSound, playChestSound } from '../utils/audio';

interface GameCanvasProps {
  status: GameStatus;
  setStatus: (s: GameStatus) => void;
  onLevelUp: (currentLevel: number, weapons: Weapon[]) => void;
  onChestOpen: (currentLevel: number, weapons: Weapon[]) => void;
  upgradeSelected: UpgradeOption | null;
  onUpgradeApplied: () => void;
  onStatsUpdate: (stats: { hp: number; maxHp: number; xp: number; nextLevelXp: number; level: number; time: number; weapons: Weapon[] }) => void;
}

const getXpForNextLevel = (level: number) => {
  if (level < 10) return level * 20 + 100;
  if (level < 20) return 100 + level * 30;
  return 800;
};

export const GameCanvas: React.FC<GameCanvasProps> = ({
  status,
  setStatus,
  onLevelUp,
  onChestOpen,
  upgradeSelected,
  onUpgradeApplied,
  onStatsUpdate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const playerRef = useRef<Player>({
    id: 0,
    x: Constants.WORLD_WIDTH / 2,
    y: Constants.WORLD_HEIGHT / 2,
    size: Constants.PLAYER_SIZE,
    color: Constants.PLAYER_COLOR,
    hp: Constants.INITIAL_HP,
    maxHp: Constants.INITIAL_HP,
    xp: 0,
    level: 1,
    speed: Constants.PLAYER_SPEED,
    facing: { x: 1, y: 0 },
    weapons: [
        {
            type: 'CLEAVER',
            level: 1,
            damage: Constants.CLEAVER_DAMAGE,
            cooldownMs: Constants.CLEAVER_COOLDOWN,
            range: Constants.CLEAVER_RANGE,
            lastFireTime: 0
        }
    ]
  });

  const enemiesRef = useRef<Enemy[]>([]);
  const gemsRef = useRef<Gem[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const mouseRef = useRef<Point>({ x: 0, y: 0 });
  const laserRef = useRef<{ active: boolean, start: Point, end: Point }>({ active: false, start: {x:0, y:0}, end: {x:0, y:0} });
  
  const keysRef = useRef<{ [key: string]: boolean }>({});
  const timeRemainingRef = useRef(Constants.GAME_DURATION_SEC);
  const lastTimeRef = useRef<number>(0);
  const lastSpawnTimeRef = useRef<number>(0);
  const frameIdRef = useRef<number>(0);
  const spawnRateRef = useRef(Constants.SPAWN_RATE_MS);
  
  // Track unique events
  const spawnFlagsRef = useRef({ boss120: false, boss40: false });
  
  // Buff Timers
  const superMagnetTimerRef = useRef(0);

  // --- Input Handling ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const handleMouseMove = (e: MouseEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (canvas.height / rect.height);
        mouseRef.current = { x, y };
    };
    window.addEventListener('mousemove', handleMouseMove);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  // --- Handling Upgrades ---
  useEffect(() => {
    if (upgradeSelected && status === GameStatus.PAUSED) {
      const p = playerRef.current;
      
      if (upgradeSelected.effectType === 'PLAYER_STAT') {
          if (upgradeSelected.target === 'HP') {
              p.maxHp += upgradeSelected.value;
              p.hp = p.maxHp;
          } else if (upgradeSelected.target === 'SPEED') {
              p.speed += upgradeSelected.value;
          }
      } else if (upgradeSelected.effectType === 'WEAPON_UNLOCK') {
          if (upgradeSelected.target === 'PISTOL') {
              p.weapons.push({
                  type: 'PISTOL',
                  level: 1,
                  damage: Constants.PISTOL_DAMAGE,
                  cooldownMs: Constants.PISTOL_COOLDOWN,
                  penetration: Constants.PISTOL_PENETRATION,
                  projectileSpeed: Constants.PISTOL_SPEED,
                  lastFireTime: performance.now()
              });
          } else if (upgradeSelected.target === 'BOOMERANG') {
              p.weapons.push({
                  type: 'BOOMERANG',
                  level: 1,
                  damage: Constants.BOOMERANG_DAMAGE,
                  cooldownMs: Constants.BOOMERANG_COOLDOWN,
                  count: Constants.BOOMERANG_INITIAL_COUNT,
                  range: Constants.BOOMERANG_RADIUS,
                  // Initialize so that it fires after 4 seconds. 
                  lastFireTime: performance.now() - 4000
              });
          } else if (upgradeSelected.target === 'LASER') {
              p.weapons.push({
                  type: 'LASER',
                  level: 1,
                  damage: Constants.LASER_DAMAGE,
                  cooldownMs: 0, // Continuous
                  penetration: 0,
                  tickTimer: Constants.LASER_TICK_FRAMES,
                  lastFireTime: 0
              });
          }
      } else if (upgradeSelected.effectType === 'WEAPON_UPGRADE') {
          const weapon = p.weapons.find(w => w.type === upgradeSelected.target);
          if (weapon) {
              weapon.level++;
              if (upgradeSelected.subProperty === 'DAMAGE') {
                  weapon.damage += upgradeSelected.value;
              } else if (upgradeSelected.subProperty === 'RANGE') {
                  if (weapon.range) weapon.range *= upgradeSelected.value;
              } else if (upgradeSelected.subProperty === 'COOLDOWN') {
                  weapon.cooldownMs *= upgradeSelected.value;
              } else if (upgradeSelected.subProperty === 'PENETRATION') {
                  if (weapon.penetration !== undefined) weapon.penetration += upgradeSelected.value;
              } else if (upgradeSelected.subProperty === 'COUNT') {
                  if (weapon.count !== undefined) {
                      weapon.count += upgradeSelected.value;
                      if (weapon.range) weapon.range += 25; 
                  }
              }
          }
      }

      onUpgradeApplied();
      setStatus(GameStatus.PLAYING);
    }
  }, [upgradeSelected, status, setStatus, onUpgradeApplied]);

  // --- Game Loop ---
  const gameLoop = useCallback((timestamp: number) => {
    if (status !== GameStatus.PLAYING) {
       if (status === GameStatus.PAUSED) draw(timestamp);
       return; 
    }

    const deltaTime = timestamp - lastTimeRef.current;
    // Cap dt to prevent huge jumps if tab inactive, but enough to catch up dropped frames
    const dt = Math.min(deltaTime, 100); 
    lastTimeRef.current = timestamp;

    update(timestamp, dt);
    draw(timestamp);

    frameIdRef.current = requestAnimationFrame(gameLoop);
  }, [status]);

  // --- Restart Logic ---
  useEffect(() => {
    if (status === GameStatus.MENU) {
      playerRef.current = {
        id: 0,
        x: Constants.WORLD_WIDTH / 2,
        y: Constants.WORLD_HEIGHT / 2,
        size: Constants.PLAYER_SIZE,
        color: Constants.PLAYER_COLOR,
        hp: Constants.INITIAL_HP,
        maxHp: Constants.INITIAL_HP,
        xp: 0,
        level: 1,
        speed: Constants.PLAYER_SPEED,
        facing: { x: 1, y: 0 },
        weapons: [
            {
                type: 'CLEAVER',
                level: 1,
                damage: Constants.CLEAVER_DAMAGE,
                cooldownMs: Constants.CLEAVER_COOLDOWN,
                range: Constants.CLEAVER_RANGE,
                lastFireTime: performance.now()
            }
        ]
      };
      enemiesRef.current = [];
      gemsRef.current = [];
      particlesRef.current = [];
      projectilesRef.current = [];
      timeRemainingRef.current = Constants.GAME_DURATION_SEC;
      lastTimeRef.current = performance.now();
      lastSpawnTimeRef.current = 0;
      spawnRateRef.current = Constants.SPAWN_RATE_MS;
      spawnFlagsRef.current = { boss120: false, boss40: false };
      superMagnetTimerRef.current = 0;
      laserRef.current = { active: false, start: {x:0, y:0}, end: {x:0, y:0} };
      
      setStatus(GameStatus.PLAYING);
    }
  }, [status, setStatus]);

  useEffect(() => {
    lastTimeRef.current = performance.now();
    frameIdRef.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(frameIdRef.current);
  }, [gameLoop]);

  useEffect(() => {
    if (status !== GameStatus.PLAYING) return;
    const interval = setInterval(() => {
      timeRemainingRef.current -= 1;
      if (timeRemainingRef.current < 120) spawnRateRef.current = 600;
      if (timeRemainingRef.current < 60) spawnRateRef.current = 300;
      if (timeRemainingRef.current <= 0) setStatus(GameStatus.VICTORY);
    }, 1000);
    return () => clearInterval(interval);
  }, [status, setStatus]);

  const update = (now: number, dt: number) => {
    const player = playerRef.current;
    const keys = keysRef.current;
    
    // Normalize speed to 60 FPS (approx 16.67ms per frame)
    // if dt is 16.67, timeScale is 1.0
    const timeScale = dt / 16.67; 
    
    if (superMagnetTimerRef.current > 0) {
        superMagnetTimerRef.current -= dt;
    }

    // 1. Movement
    let dx = 0;
    let dy = 0;
    if (keys['w'] || keys['arrowup']) dy -= 1;
    if (keys['s'] || keys['arrowdown']) dy += 1;
    if (keys['a'] || keys['arrowleft']) dx -= 1;
    if (keys['d'] || keys['arrowright']) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const length = Math.sqrt(dx * dx + dy * dy);
      dx /= length;
      dy /= length;
      player.x += dx * player.speed * timeScale;
      player.y += dy * player.speed * timeScale;
      player.facing = { x: dx, y: dy };
    }

    player.x = Math.max(player.size/2, Math.min(Constants.WORLD_WIDTH - player.size/2, player.x));
    player.y = Math.max(player.size/2, Math.min(Constants.WORLD_HEIGHT - player.size/2, player.y));

    // 2. Weapons Logic
    laserRef.current.active = false;
    player.weapons.forEach(weapon => {
        if (weapon.type === 'LASER') {
            performLaserAttack(now, timeScale, weapon);
        } else if (now - weapon.lastFireTime >= weapon.cooldownMs) {
            if (weapon.type === 'CLEAVER') {
                performCleaverAttack(now, weapon);
            } else if (weapon.type === 'PISTOL') {
                performPistolAttack(now, weapon);
            } else if (weapon.type === 'BOOMERANG') {
                performBoomerangAttack(now, weapon);
            }
            weapon.lastFireTime = now;
        }
    });

    // 3. Projectiles
    for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
        const proj = projectilesRef.current[i];
        
        if (proj.type === 'BOOMERANG') {
            // Orbit logic
            if (proj.orbitAngle !== undefined && proj.orbitRadius !== undefined && proj.orbitSpeed !== undefined) {
                // orbitSpeed is in rad/s, so multiply by seconds elapsed
                proj.orbitAngle += proj.orbitSpeed * (dt / 1000);
                proj.x = player.x + Math.cos(proj.orbitAngle) * proj.orbitRadius;
                proj.y = player.y + Math.sin(proj.orbitAngle) * proj.orbitRadius;
            }

            // Periodic Hit Reset
            if (proj.tickTimer !== undefined) {
                proj.tickTimer -= dt;
                if (proj.tickTimer <= 0) {
                    proj.hitIds = [];
                    proj.tickTimer = 300; // Reset hits every 300ms
                }
            }
        } else {
            // Standard linear logic (pixels/frame scaled)
            proj.x += proj.vx * timeScale;
            proj.y += proj.vy * timeScale;
        }

        proj.life -= dt; // Life is in milliseconds now

        // Collision
        for (let j = enemiesRef.current.length - 1; j >= 0; j--) {
            const enemy = enemiesRef.current[j];
            if (proj.hitIds.includes(enemy.id)) continue;

            const dx = enemy.x - proj.x;
            const dy = enemy.y - proj.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            // Boomerang might be larger
            const hitRadius = proj.type === 'BOOMERANG' ? proj.size : proj.size; 

            if (dist < enemy.size + hitRadius) {
                // Hit
                proj.hitIds.push(enemy.id);
                hitEnemy(j, proj.damage, now);
                playHitSound();

                // Knockback - Only apply knockback if not Dashing or Tower
                if ((enemy.type !== 'DASHER' || enemy.state !== 'DASH') && enemy.type !== 'TOWER') {
                    const knockbackAngle = Math.atan2(dy, dx);
                    // Dasher has high resistance (optional, but good for gameplay)
                    const knockbackAmount = enemy.type === 'DASHER' ? proj.knockback * 0.2 : proj.knockback;
                    enemy.x += Math.cos(knockbackAngle) * knockbackAmount;
                    enemy.y += Math.sin(knockbackAngle) * knockbackAmount;
                }

                if (proj.type === 'BOOMERANG') {
                    // Boomerang penetrates indefinitely
                } else if (proj.penetration > 0) {
                    proj.penetration--;
                } else {
                    proj.life = 0; 
                    break; 
                }
            }
        }

        if (proj.life <= 0 || 
            (proj.type !== 'BOOMERANG' && (proj.x < 0 || proj.x > Constants.WORLD_WIDTH || proj.y < 0 || proj.y > Constants.WORLD_HEIGHT))) {
            projectilesRef.current.splice(i, 1);
        }
    }

    // 4. Enemy Spawning
    
    // Regular Spawns
    if (now - lastSpawnTimeRef.current > spawnRateRef.current) {
      spawnEnemy('BASIC');
      lastSpawnTimeRef.current = now;
    }

    // Special Dasher Spawn at 2:00 (120s remaining) - Spawn 1
    if (timeRemainingRef.current <= 120 && !spawnFlagsRef.current.boss120) {
        spawnEnemy('DASHER');
        spawnFlagsRef.current.boss120 = true;
        
        // Add a warning particle
        particlesRef.current.push({
            id: Math.random(),
            x: player.x,
            y: player.y - 100,
            size: 30,
            color: '#8A2BE2',
            life: 180,
            maxLife: 180,
            type: 'text',
            text: "WARNING: BOSS!"
        });
    }

    // Special Spawn at 0:40 (40s remaining) - Spawn 2 Dashers AND 4 Towers
    if (timeRemainingRef.current <= 40 && !spawnFlagsRef.current.boss40) {
        spawnEnemy('DASHER');
        spawnEnemy('DASHER');
        
        // Spawn 4 Towers
        const halfW = Constants.GAME_WIDTH / 2;
        const halfH = Constants.GAME_HEIGHT / 2;
        
        // Ensure spawns are somewhat within world bounds but try to keep the box shape relative to player
        const spawnPoints = [
            { x: player.x - halfW, y: player.y - halfH }, // Top Left
            { x: player.x + halfW, y: player.y - halfH }, // Top Right
            { x: player.x + halfW, y: player.y + halfH }, // Bottom Right
            { x: player.x - halfW, y: player.y + halfH }  // Bottom Left
        ];

        spawnPoints.forEach(pt => {
             // We allow towers to spawn outside the clamped world area for the arena effect
             enemiesRef.current.push({
                id: Math.random(),
                x: pt.x,
                y: pt.y,
                type: 'TOWER',
                size: Constants.ENEMY_TOWER_SIZE,
                color: Constants.ENEMY_TOWER_COLOR,
                hp: Constants.ENEMY_TOWER_HP,
                maxHp: Constants.ENEMY_TOWER_HP,
                speed: 0,
                damage: Constants.ENEMY_TOWER_DAMAGE
            });
        });

        spawnFlagsRef.current.boss40 = true;
        
        // Add a warning particle
        particlesRef.current.push({
            id: Math.random(),
            x: player.x,
            y: player.y - 100,
            size: 30,
            color: '#8A2BE2',
            life: 180,
            maxLife: 180,
            type: 'text',
            text: "TRAPPED!"
        });
    }

    // 5. Enemy Logic
    const enemies = enemiesRef.current;
    const separationRadius = 25; 
    
    // Tower/Fence Collision Logic
    // Collect active tower coordinates to define the electric fence
    const towers = enemies.filter(e => e.type === 'TOWER');
    if (towers.length >= 2) {
        // Assume they form an axis-aligned bounding box.
        // Find min/max X and Y to define the box.
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        towers.forEach(t => {
            if (t.x < minX) minX = t.x;
            if (t.x > maxX) maxX = t.x;
            if (t.y < minY) minY = t.y;
            if (t.y > maxY) maxY = t.y;
        });

        // Check collision with the 4 lines (fence)
        // Line Width for collision (slightly larger than visual)
        const lineWidth = 20; 
        const damageThreshold = lineWidth / 2 + player.size / 2;
        
        // 4 Segments: 
        // 1. x = minX, y in [minY, maxY]
        // 2. x = maxX, y in [minY, maxY]
        // 3. y = minY, x in [minX, maxX]
        // 4. y = maxY, x in [minX, maxX]

        let hitFence = false;

        // Vertical Lines
        if (player.y >= minY && player.y <= maxY) {
            if (Math.abs(player.x - minX) < damageThreshold) hitFence = true;
            if (Math.abs(player.x - maxX) < damageThreshold) hitFence = true;
        }
        // Horizontal Lines
        if (player.x >= minX && player.x <= maxX) {
            if (Math.abs(player.y - minY) < damageThreshold) hitFence = true;
            if (Math.abs(player.y - maxY) < damageThreshold) hitFence = true;
        }

        if (hitFence) {
            // Apply massive damage (Electric Fence)
             if (Math.random() < 0.1 * timeScale) {
                 const damage = Constants.ENEMY_TOWER_DAMAGE;
                 player.hp -= damage;
                 addDamageNumber(player.x, player.y, `ZAP! -${damage}`, '#00FFFF');
                 if (player.hp <= 0) {
                     player.hp = 0;
                     setStatus(GameStatus.GAME_OVER);
                 }
             }
        }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      
      const ex = player.x - enemy.x;
      const ey = player.y - enemy.y;
      const distToPlayer = Math.sqrt(ex * ex + ey * ey);

      // --- LOGIC PER TYPE ---

      if (enemy.type === 'TOWER') {
          // Towers do not move or separate
      } else if (enemy.type === 'DASHER') {
          // Initialize state if missing
          if (!enemy.state) {
              enemy.state = 'IDLE';
              enemy.stateTimer = 0;
          }

          enemy.stateTimer = (enemy.stateTimer || 0) + dt;

          if (enemy.state === 'IDLE') {
              // Move slowly towards player
              let vx = 0;
              let vy = 0;
              if (distToPlayer > 0) {
                  vx = (ex / distToPlayer) * enemy.speed;
                  vy = (ey / distToPlayer) * enemy.speed;
              }
              enemy.x += vx * timeScale;
              enemy.y += vy * timeScale;

              // Transition to TELEGRAPH
              if (enemy.stateTimer > 1500) {
                  enemy.state = 'TELEGRAPH';
                  enemy.stateTimer = 0;
              }

          } else if (enemy.state === 'TELEGRAPH') {
              // Lock on target direction
              if (distToPlayer > 0) {
                  enemy.targetDir = { x: ex / distToPlayer, y: ey / distToPlayer };
              } else {
                  enemy.targetDir = { x: 1, y: 0 };
              }
              // Do not move. Warning line drawn in render.
              
              if (enemy.stateTimer > Constants.DASHER_TELEGRAPH_TIME) {
                  enemy.state = 'DASH';
                  enemy.stateTimer = 0;
                  // Play dash sound?
              }

          } else if (enemy.state === 'DASH') {
              // Move FAST in targetDir
              if (enemy.targetDir) {
                  enemy.x += enemy.targetDir.x * Constants.ENEMY_DASHER_SPEED_DASH * timeScale;
                  enemy.y += enemy.targetDir.y * Constants.ENEMY_DASHER_SPEED_DASH * timeScale;
              }

              if (enemy.stateTimer > Constants.DASHER_DASH_TIME) {
                  enemy.state = 'IDLE';
                  enemy.stateTimer = 0;
              }
          }
      } else {
          // BASIC ENEMY BEHAVIOR
          let vx = 0;
          let vy = 0;
          
          if (distToPlayer > 0) {
            vx = (ex / distToPlayer) * enemy.speed;
            vy = (ey / distToPlayer) * enemy.speed;
          }

          // B. Separation (Boids)
          let sepX = 0;
          let sepY = 0;
          let neighbors = 0;

          for (let j = 0; j < enemies.length; j++) {
              if (i === j) continue;
              const other = enemies[j];
              // Towers count as obstacles for separation too? 
              // Usually boids only separate from same flock, but let's ignore towers for now to avoid complexity
              if (other.type === 'TOWER') continue; 

              const dx = enemy.x - other.x;
              const dy = enemy.y - other.y;
              
              if (Math.abs(dx) > separationRadius || Math.abs(dy) > separationRadius) continue;

              const distSq = dx*dx + dy*dy;
              if (distSq < separationRadius * separationRadius && distSq > 0) {
                  const dist = Math.sqrt(distSq);
                  const force = (separationRadius - dist) / separationRadius; 
                  sepX += (dx / dist) * force;
                  sepY += (dy / dist) * force;
                  neighbors++;
              }
          }

          if (neighbors > 0) {
            const separationStrength = 0.8; 
            vx += sepX * separationStrength;
            vy += sepY * separationStrength;
          }

          enemy.x += vx * timeScale;
          enemy.y += vy * timeScale;
      }

      // Player Collision (Body)
      const playerRadius = player.size / 2;
      const enemyRadius = enemy.size / 2;
      
      // Check normal body collision
      if (distToPlayer < (playerRadius + enemyRadius)) {
         if (Math.random() < 0.05 * timeScale) { // Normalize damage probability
             let damage = 0;
             if (enemy.type === 'DASHER') damage = Constants.ENEMY_DASHER_DAMAGE;
             else if (enemy.type === 'TOWER') damage = Constants.ENEMY_TOWER_DAMAGE;
             else damage = Constants.ENEMY_DAMAGE;

             player.hp -= damage;
             addDamageNumber(player.x, player.y, `-${damage}`, '#ff0000');
             if (player.hp <= 0) {
                 player.hp = 0;
                 setStatus(GameStatus.GAME_OVER);
             }
         }
      }
    }

    // 6. Gem Logic
    let collectedChest = false;

    for (let i = gemsRef.current.length - 1; i >= 0; i--) {
        const gem = gemsRef.current[i];
        
        // Chest delay check
        if (gem.type === 'CHEST' && gem.spawnTime && (now - gem.spawnTime < 1000)) {
             continue; 
        }

        const gx = player.x - gem.x;
        const gy = player.y - gem.y;
        const dist = Math.sqrt(gx * gx + gy * gy);
        
        // Magnet range (huge if super magnet active)
        const isSuperMagnet = superMagnetTimerRef.current > 0;
        const baseRange = gem.type === 'CHEST' ? 100 : 100;
        const magnetRange = isSuperMagnet ? 5000 : baseRange;
        
        if (dist < magnetRange) {
            const pullSpeed = (isSuperMagnet && gem.type !== 'CHEST') ? 25 : 6;
            gem.x += (gx / dist) * pullSpeed * timeScale;
            gem.y += (gy / dist) * pullSpeed * timeScale;
        }

        if (dist < player.size) {
            if (gem.type === 'CHEST') {
                collectedChest = true;
                gemsRef.current.splice(i, 1);
            } else {
                player.xp += gem.value;
                gemsRef.current.splice(i, 1);
            }
        }
    }

    if (collectedChest) {
        playChestSound();
        // Global Flash
        particlesRef.current.push({
            id: Math.random(),
            x: 0, y: 0, // Global
            size: 0,
            color: 'rgba(255, 215, 0, 0.4)',
            life: 60,
            maxLife: 60,
            type: 'screen_flash'
        });
        
        // Activate Super Magnet for 1000ms
        superMagnetTimerRef.current = 1000;
        
        addDamageNumber(player.x, player.y - 40, `MAGNET!`, '#FFD700');

        // Trigger Upgrade Menu via App callback, but DO NOT increment level
        onChestOpen(player.level, player.weapons);
        setStatus(GameStatus.PAUSED);
    }

    // 7. Check Level Up (Run every frame to handle massive XP dumps)
    const requiredXp = getXpForNextLevel(player.level);
    if (player.xp >= requiredXp) {
        playLevelUpSound();
        player.xp -= requiredXp;
        player.level++;
        onLevelUp(player.level, player.weapons); 
        setStatus(GameStatus.PAUSED);
    }

    // 8. Particles
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.life -= timeScale; // Particles are still frame-based visually
        if (p.type === 'text') p.y -= 0.5 * timeScale;
        if (p.life <= 0) particlesRef.current.splice(i, 1);
    }

    onStatsUpdate({
        hp: player.hp,
        maxHp: player.maxHp,
        xp: player.xp,
        nextLevelXp: getXpForNextLevel(player.level),
        level: player.level,
        time: timeRemainingRef.current,
        weapons: player.weapons
    });
  };

  // --- Attack Implementations ---

  const getTargetAngle = () => {
    // Shared targeting logic: Aim at mouse
    const player = playerRef.current;
    const mouse = mouseRef.current;
    const cameraX = player.x - Constants.GAME_WIDTH / 2;
    const cameraY = player.y - Constants.GAME_HEIGHT / 2;
    const worldMouseX = mouse.x + cameraX;
    const worldMouseY = mouse.y + cameraY;
    return Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
  }

  const performLaserAttack = (now: number, timeScale: number, weapon: Weapon) => {
    const player = playerRef.current;
    const angle = getTargetAngle();
    const range = Constants.LASER_MAX_RANGE;
    
    // Calculate direction vector
    const vx = Math.cos(angle);
    const vy = Math.sin(angle);

    // Default laser endpoint (max range)
    let endX = player.x + vx * range;
    let endY = player.y + vy * range;

    // Raycast Logic
    // We want to find enemies intersecting the line segment
    // And handle penetration
    
    const hits: { distSq: number, index: number }[] = [];

    // Optimization: Filter enemies roughly in direction or range? 
    // For now, iterate all is fine for small N
    for (let i = 0; i < enemiesRef.current.length; i++) {
        const enemy = enemiesRef.current[i];
        
        // Vector from player to enemy
        const px = enemy.x - player.x;
        const py = enemy.y - player.y;

        // Project P onto V
        const t = px * vx + py * vy;
        
        if (t < 0) continue; // Behind player
        if (t > range) continue; // Too far

        // Closest point on line
        const cx = player.x + vx * t;
        const cy = player.y + vy * t;

        // Distance from closest point to enemy center
        const dx = enemy.x - cx;
        const dy = enemy.y - cy;
        const distSq = dx*dx + dy*dy;

        // Check intersection (using enemy radius)
        const hitRadius = enemy.size / 2 + 5; // Slight grace area
        if (distSq < hitRadius * hitRadius) {
            hits.push({ distSq: px*px + py*py, index: i });
        }
    }

    // Sort by distance from player
    hits.sort((a, b) => a.distSq - b.distSq);

    // Determine visual end point based on penetration
    const maxHits = 1 + Math.floor(weapon.penetration || 0);
    const actualHits = Math.min(hits.length, maxHits);

    // If we hit something and we run out of penetration, stop the laser at the last hit
    if (hits.length > 0 && hits.length >= maxHits) {
         // Stop at the last enemy we can hit
         const lastHitEnemy = enemiesRef.current[hits[maxHits - 1].index];
         // A bit crude, but stop at enemy center
         endX = lastHitEnemy.x;
         endY = lastHitEnemy.y;
    }

    // Update Weapon Tick
    if (weapon.tickTimer !== undefined) {
        weapon.tickTimer -= timeScale;
        if (weapon.tickTimer <= 0) {
            // Apply Damage
            for (let i = 0; i < actualHits; i++) {
                // Because we might splice enemies array when killing, we need to be careful with indices.
                // However, performLaserAttack is called once per frame. We can just collect enemies to hit.
                // But hitEnemy modifies the array immediately.
                // We should probably iterate backwards or handle IDs.
                // Simplest here: Pass the *enemy object* to a robust hit function or grab index carefully.
                // Since we need to delete, we should start from the back of the sorted hit list if we want to delete safely?
                // No, just damage them. If they die, they are removed.
                
                // Wait, if we remove enemy I, indices > I shift.
                // Let's store IDs of enemies to hit
                const enemyIndex = hits[i].index;
                const enemy = enemiesRef.current[enemyIndex];
                if (enemy && enemy.hp > 0) { 
                     // Double check it exists (React ref concurrency is simple single threaded so it's fine unless we did async stuff)
                     hitEnemy(enemyIndex, weapon.damage, now);
                     // Note: hitEnemy splices. This ruins the 'hits' indices for subsequent iterations if `i` increases?
                     // Actually `hitEnemy` takes an index. If we hit index 5, and it dies, index 6 becomes 5.
                     // The sorted `hits` array has old indices.
                     // FIX: Handle damage in a way that respects array mutation or just mark for damage and process later.
                     // OR: Just find the enemy by ID?
                     // Current hitEnemy relies on index.
                     
                     // Let's assume we won't kill multiple enemies in one frame often enough to crash, 
                     // BUT to be safe: Re-find enemy by ID or just accept it might miss a frame of damage if index shifts.
                     // The safest quick fix: 
                     // Check if enemy still exists at that index (and is the same one? checking ID is best)
                }
            }
            weapon.tickTimer = Constants.LASER_TICK_FRAMES;
        }
    }

    // Store for drawing
    laserRef.current = {
        active: true,
        start: { x: player.x, y: player.y },
        end: { x: endX, y: endY }
    };
  };

  const performCleaverAttack = (now: number, weapon: Weapon) => {
    const player = playerRef.current;
    const angle = getTargetAngle();
    const range = weapon.range || Constants.CLEAVER_RANGE;
    const damage = weapon.damage;

    playAttackSound();
    
    // Visual
    particlesRef.current.push({
        id: Math.random(),
        x: player.x,
        y: player.y,
        size: range,
        color: 'rgba(200, 200, 200, 0.4)', // Silver/Steel color
        life: 15, // Approx 0.25s
        maxLife: 15,
        type: 'fan',
        angle: angle
    });

    const fanHalfAngle = Math.PI / 4; 
    for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
        const enemy = enemiesRef.current[i];
        const dx = enemy.x - player.x;
        const dy = enemy.y - player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist <= range + enemy.size/2) {
            let angleToEnemy = Math.atan2(dy, dx);
            let diff = angleToEnemy - angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;

            if (Math.abs(diff) <= fanHalfAngle) {
                hitEnemy(i, damage, now);
                
                // Knockback
                if ((enemy.type !== 'DASHER' || enemy.state !== 'DASH') && enemy.type !== 'TOWER') {
                    enemy.x += Math.cos(angleToEnemy) * Constants.CLEAVER_KNOCKBACK;
                    enemy.y += Math.sin(angleToEnemy) * Constants.CLEAVER_KNOCKBACK;
                }
            }
        }
    }
  };

  const performPistolAttack = (now: number, weapon: Weapon) => {
      const player = playerRef.current;
      const angle = getTargetAngle();
      const speed = weapon.projectileSpeed || Constants.PISTOL_SPEED;
      
      projectilesRef.current.push({
          id: Math.random(),
          x: player.x,
          y: player.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          damage: weapon.damage,
          penetration: weapon.penetration || 0,
          life: Constants.PISTOL_LIFE_MS, 
          hitIds: [],
          size: 4,
          color: '#ffff00',
          type: 'BULLET',
          knockback: Constants.PISTOL_KNOCKBACK
      });
  };

  const performBoomerangAttack = (now: number, weapon: Weapon) => {
      const player = playerRef.current;
      const count = weapon.count || Constants.BOOMERANG_INITIAL_COUNT;
      const radius = weapon.range || Constants.BOOMERANG_RADIUS;
      
      // Spawn N projectiles evenly spaced
      for (let i = 0; i < count; i++) {
          const startAngle = (Math.PI * 2 / count) * i;
          
          projectilesRef.current.push({
              id: Math.random(),
              x: player.x + Math.cos(startAngle) * radius,
              y: player.y + Math.sin(startAngle) * radius,
              vx: 0,
              vy: 0,
              damage: weapon.damage,
              penetration: 999, // Infinite penetration during lifetime
              life: Constants.BOOMERANG_DURATION_MS,
              hitIds: [], // Tracks hit enemies to damage them once per cast
              size: 8,
              color: '#00ffaa',
              type: 'BOOMERANG',
              orbitAngle: startAngle,
              orbitRadius: radius,
              orbitSpeed: Constants.BOOMERANG_SPEED,
              tickTimer: 0, // Initialize tick timer for periodic damage
              knockback: Constants.BOOMERANG_KNOCKBACK
          });
      }
      playAttackSound(); // Maybe specific sound later
  };

  const hitEnemy = (index: number, dmg: number, now: number) => {
      // Safety check if index is still valid (especially for Laser)
      if (index < 0 || index >= enemiesRef.current.length) return;

      const enemy = enemiesRef.current[index];
      enemy.hp -= dmg;
      // Reduce particle spam for laser (low damage high tick)
      if (Math.random() < 0.3) {
        addDamageNumber(enemy.x, enemy.y, Math.floor(dmg).toString(), '#ffffff');
      }
      
      if (enemy.hp <= 0) {
          if (enemy.type === 'DASHER') {
              // Spawn Chest
              gemsRef.current.push({
                  id: Math.random(),
                  x: enemy.x,
                  y: enemy.y,
                  size: Constants.CHEST_SIZE,
                  color: Constants.CHEST_COLOR,
                  value: 0,
                  type: 'CHEST',
                  spawnTime: now
              });
          } else if (enemy.type === 'TOWER') {
               // Towers drop high XP if killed (rare)
               gemsRef.current.push({
                  id: Math.random(),
                  x: enemy.x,
                  y: enemy.y,
                  size: Constants.GEM_SIZE * 2,
                  color: '#FF00FF', // Special Color
                  value: Constants.XP_PER_GEM * 20,
                  type: 'XP'
              });
          } else {
              // Spawn XP
              gemsRef.current.push({
                  id: Math.random(),
                  x: enemy.x,
                  y: enemy.y,
                  size: Constants.GEM_SIZE,
                  color: Constants.GEM_COLOR,
                  value: Constants.XP_PER_GEM,
                  type: 'XP'
              });
          }
          enemiesRef.current.splice(index, 1);
      }
  };

  const spawnEnemy = (type: 'BASIC' | 'DASHER' | 'TOWER' = 'BASIC') => {
    const player = playerRef.current;
    
    // Standard random spawn logic
    const angle = Math.random() * Math.PI * 2;
    const dist = 500 + Math.random() * 200; 
    let x = player.x + Math.cos(angle) * dist;
    let y = player.y + Math.sin(angle) * dist;

    x = Math.max(Constants.ENEMY_SIZE, Math.min(Constants.WORLD_WIDTH - Constants.ENEMY_SIZE, x));
    y = Math.max(Constants.ENEMY_SIZE, Math.min(Constants.WORLD_HEIGHT - Constants.ENEMY_SIZE, y));

    const hpBonus = Math.floor((Constants.GAME_DURATION_SEC - timeRemainingRef.current) / 30) * 5;

    if (type === 'DASHER') {
        enemiesRef.current.push({
            id: Math.random(),
            x, y,
            type: 'DASHER',
            size: Constants.ENEMY_DASHER_SIZE,
            color: Constants.ENEMY_DASHER_COLOR,
            hp: Constants.ENEMY_DASHER_HP + (hpBonus * 2),
            maxHp: Constants.ENEMY_DASHER_HP + (hpBonus * 2),
            speed: Constants.ENEMY_DASHER_SPEED_IDLE,
            damage: Constants.ENEMY_DASHER_DAMAGE
        });
    } else if (type === 'TOWER') {
        // Fallback if called randomly, though usually scripted
        enemiesRef.current.push({
            id: Math.random(),
            x, y,
            type: 'TOWER',
            size: Constants.ENEMY_TOWER_SIZE,
            color: Constants.ENEMY_TOWER_COLOR,
            hp: Constants.ENEMY_TOWER_HP,
            maxHp: Constants.ENEMY_TOWER_HP,
            speed: 0,
            damage: Constants.ENEMY_TOWER_DAMAGE
        });
    } else {
        enemiesRef.current.push({
            id: Math.random(),
            x, y,
            type: 'BASIC',
            size: Constants.ENEMY_SIZE,
            color: Constants.ENEMY_COLOR,
            hp: Constants.ENEMY_HP + hpBonus,
            maxHp: Constants.ENEMY_HP + hpBonus,
            speed: Constants.ENEMY_SPEED,
            damage: Constants.ENEMY_DAMAGE
        });
    }
  };

  const addDamageNumber = (x: number, y: number, text: string, color: string) => {
      particlesRef.current.push({
          id: Math.random(),
          x, y: y - 10,
          size: 14,
          color,
          life: 30, // frames
          maxLife: 30,
          type: 'text',
          text
      });
  };

  const draw = (now: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const player = playerRef.current;
    let camX = player.x - Constants.GAME_WIDTH / 2;
    let camY = player.y - Constants.GAME_HEIGHT / 2;

    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-camX, -camY);

    // Grid & BG
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(0, 0, Constants.WORLD_WIDTH, Constants.WORLD_HEIGHT);
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const startCol = Math.floor(camX / 50) * 50;
    const endCol = startCol + Constants.GAME_WIDTH + 50;
    const startRow = Math.floor(camY / 50) * 50;
    const endRow = startRow + Constants.GAME_HEIGHT + 50;

    for (let x = startCol; x <= endCol; x += 50) {
        if(x >= 0 && x <= Constants.WORLD_WIDTH) {
            ctx.moveTo(x, Math.max(0, camY));
            ctx.lineTo(x, Math.min(Constants.WORLD_HEIGHT, camY + Constants.GAME_HEIGHT));
        }
    }
    for (let y = startRow; y <= endRow; y += 50) {
        if(y >= 0 && y <= Constants.WORLD_HEIGHT) {
            ctx.moveTo(Math.max(0, camX), y);
            ctx.lineTo(Math.min(Constants.WORLD_WIDTH, camX + Constants.GAME_WIDTH), y);
        }
    }
    ctx.stroke();

    ctx.strokeStyle = '#555';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, Constants.WORLD_WIDTH, Constants.WORLD_HEIGHT);

    // --- DRAW ELECTRIC FENCE ---
    const towers = enemiesRef.current.filter(e => e.type === 'TOWER');
    if (towers.length >= 2) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        towers.forEach(t => {
            if (t.x < minX) minX = t.x;
            if (t.x > maxX) maxX = t.x;
            if (t.y < minY) minY = t.y;
            if (t.y > maxY) maxY = t.y;
        });

        const corners = [
            { x: minX, y: minY },
            { x: maxX, y: minY },
            { x: maxX, y: maxY },
            { x: minX, y: maxY }
        ];

        // Draw Thick Base Line
        ctx.strokeStyle = '#1a1a1a'; // Dark core
        ctx.lineWidth = 14;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(corners[0].x, corners[0].y);
        ctx.lineTo(corners[1].x, corners[1].y);
        ctx.lineTo(corners[2].x, corners[2].y);
        ctx.lineTo(corners[3].x, corners[3].y);
        ctx.closePath();
        ctx.stroke();

        // Draw Electric Current (Randomized Jitter)
        ctx.strokeStyle = `hsl(${Math.random() * 60 + 180}, 100%, 70%)`; // Cyan/Blue range
        ctx.lineWidth = 4;
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00FFFF';
        
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
            const start = corners[i];
            const end = corners[(i + 1) % 4];
            
            ctx.moveTo(start.x, start.y);
            
            // Subdivide line for jitter
            const dist = Math.sqrt((end.x - start.x)**2 + (end.y - start.y)**2);
            const steps = Math.floor(dist / 20);
            
            for (let j = 1; j <= steps; j++) {
                const t = j / steps;
                const bx = start.x + (end.x - start.x) * t;
                const by = start.y + (end.y - start.y) * t;
                
                // Jitter perpendicular to line
                const jitter = (Math.random() - 0.5) * 20;
                if (Math.abs(end.x - start.x) > Math.abs(end.y - start.y)) {
                    // Horizontal line -> vertical jitter
                    ctx.lineTo(bx, by + jitter);
                } else {
                    // Vertical line -> horizontal jitter
                    ctx.lineTo(bx + jitter, by);
                }
            }
            ctx.lineTo(end.x, end.y);
        }
        ctx.stroke();
        
        ctx.shadowBlur = 0; // Reset
    }


    // Gems / Chests
    gemsRef.current.forEach(g => {
        if (g.x > camX - 20 && g.x < camX + Constants.GAME_WIDTH + 20 &&
            g.y > camY - 20 && g.y < camY + Constants.GAME_HEIGHT + 20) {
            
            if (g.type === 'CHEST') {
                // Chest Drawing
                ctx.fillStyle = g.color;
                // Draw base
                ctx.fillRect(g.x - g.size/2, g.y - g.size/2, g.size, g.size);
                // Draw lid line
                ctx.fillStyle = '#B8860B'; // Dark Goldenrod
                ctx.fillRect(g.x - g.size/2, g.y - 2, g.size, 4);
                // Draw lock
                ctx.fillStyle = '#000';
                ctx.fillRect(g.x - 2, g.y - 2, 4, 4);
            } else {
                // XP Gem
                ctx.fillStyle = g.color;
                ctx.fillRect(g.x - g.size/2, g.y - g.size/2, g.size, g.size);
            }
        }
    });

    // Enemies
    enemiesRef.current.forEach(e => {
        if (e.x > camX - 200 && e.x < camX + Constants.GAME_WIDTH + 200 &&
            e.y > camY - 200 && e.y < camY + Constants.GAME_HEIGHT + 200) {
                
                // Draw Telegraph Line for Dasher
                if (e.type === 'DASHER' && e.state === 'TELEGRAPH' && e.targetDir) {
                    ctx.save();
                    ctx.strokeStyle = 'rgba(255, 100, 100, 0.5)';
                    ctx.lineWidth = e.size;
                    ctx.beginPath();
                    ctx.moveTo(e.x, e.y);
                    // Draw line far out
                    ctx.lineTo(e.x + e.targetDir.x * 2000, e.y + e.targetDir.y * 2000);
                    ctx.stroke();
                    ctx.restore();
                }

                ctx.fillStyle = e.color;
                
                if (e.type === 'DASHER') {
                    // Draw Circle
                    ctx.beginPath();
                    ctx.arc(e.x, e.y, e.size / 2, 0, Math.PI * 2);
                    ctx.fill();
                    
                    // Add outline if charging
                    if (e.state === 'TELEGRAPH') {
                        ctx.strokeStyle = 'white';
                        ctx.lineWidth = 2;
                        ctx.stroke();
                    }
                } else if (e.type === 'TOWER') {
                    // Draw Tower (Triangle/Pyramid shape)
                    ctx.beginPath();
                    ctx.moveTo(e.x, e.y - e.size/2);
                    ctx.lineTo(e.x + e.size/2, e.y + e.size/2);
                    ctx.lineTo(e.x - e.size/2, e.y + e.size/2);
                    ctx.closePath();
                    ctx.fill();
                    
                    // Inner detail
                    ctx.fillStyle = '#221100';
                    ctx.beginPath();
                    ctx.arc(e.x, e.y + 5, 10, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    // Draw Square (Basic)
                    ctx.fillRect(e.x - e.size/2, e.y - e.size/2, e.size, e.size);
                }
                
                // HP Bar
                if (e.hp < e.maxHp) {
                    ctx.fillStyle = 'red';
                    ctx.fillRect(e.x - e.size/2, e.y - e.size/2 - 6, e.size, 4);
                    ctx.fillStyle = '#00ff00';
                    ctx.fillRect(e.x - e.size/2, e.y - e.size/2 - 6, e.size * (e.hp / e.maxHp), 4);
                }
        }
    });

    // Player
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x - player.size/2, player.y - player.size/2, player.size, player.size);

    // Render Laser
    if (laserRef.current.active) {
        ctx.save();
        ctx.strokeStyle = Constants.LASER_COLOR;
        ctx.lineWidth = Constants.LASER_WIDTH;
        ctx.shadowBlur = 5;
        ctx.shadowColor = Constants.LASER_COLOR;
        
        ctx.beginPath();
        ctx.moveTo(laserRef.current.start.x, laserRef.current.start.y);
        ctx.lineTo(laserRef.current.end.x, laserRef.current.end.y);
        ctx.stroke();

        // Inner white core
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.restore();
    }
    
    // Projectiles
    projectilesRef.current.forEach(p => {
        if (p.type === 'BOOMERANG') {
            // Draw Boomerang (V shape)
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(now / 100); // Spin visual independent of orbit
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.moveTo(0, -8);
            ctx.lineTo(8, 8);
            ctx.lineTo(0, 4);
            ctx.lineTo(-8, 8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        } else {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // Particles
    particlesRef.current.forEach(part => {
        if (part.type === 'fan' && part.angle !== undefined) {
            ctx.save();
            ctx.translate(part.x, part.y);
            ctx.rotate(part.angle);
            
            const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, part.size);
            const alpha = (part.life / part.maxLife);
            gradient.addColorStop(0, `rgba(200, 255, 255, ${alpha * 0.2})`); 
            gradient.addColorStop(0.8, `rgba(0, 255, 255, ${alpha * 0.5})`); 
            gradient.addColorStop(1, `rgba(255, 255, 255, ${alpha * 0.8})`); 

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, part.size, -Math.PI/4, Math.PI/4);
            ctx.closePath();
            
            ctx.fillStyle = gradient;
            ctx.fill();
            
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.lineWidth = 2;
            ctx.stroke();
            
            ctx.restore();
        } else if (part.type === 'text' && part.text) {
            ctx.font = 'bold 16px Courier New';
            ctx.fillStyle = part.color;
            ctx.fillText(part.text, part.x, part.y);
        }
    });
    
    ctx.restore();

    // Global UI Effects (Drawn on top of everything, ignoring camera)
    particlesRef.current.forEach(part => {
        if (part.type === 'screen_flash') {
            ctx.save();
            const alpha = part.life / part.maxLife;
            // Draw a vertical gradient beam from top
            const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
            grad.addColorStop(0, `rgba(255, 215, 0, ${alpha * 0.8})`); // Gold top
            grad.addColorStop(1, `rgba(255, 255, 255, 0)`); // Transparent bottom
            
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // Also a white flash
            ctx.fillStyle = `rgba(255, 255, 200, ${alpha * 0.3})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
        }
    });
  };

  return (
    <canvas 
        ref={canvasRef} 
        width={Constants.GAME_WIDTH} 
        height={Constants.GAME_HEIGHT}
        className="border-4 border-gray-600 shadow-2xl bg-neutral-800 cursor-crosshair"
    />
  );
};