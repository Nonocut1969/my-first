import React, { useState, useCallback } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { UIOverlay } from './components/UIOverlay';
import { GameStatus, UpgradeOption, WeaponType, Weapon } from './types';
import * as Constants from './constants';

const App: React.FC = () => {
  const [gameStatus, setGameStatus] = useState<GameStatus>(GameStatus.MENU);
  const [stats, setStats] = useState<{
    hp: number; maxHp: number; xp: number; nextLevelXp: number; level: number; time: number; weapons: Weapon[] 
  }>({ 
    hp: 100, maxHp: 100, xp: 0, nextLevelXp: 120, level: 1, time: 180, weapons: [] 
  });
  
  const [levelUpOptions, setLevelUpOptions] = useState<UpgradeOption[]>([]);
  const [selectedUpgrade, setSelectedUpgrade] = useState<UpgradeOption | null>(null);
  const [isChestReward, setIsChestReward] = useState(false);

  const generateUpgradeOptions = useCallback((currentWeapons: Weapon[], currentLevel: number) => {
    const options: UpgradeOption[] = [];

    const hasWeapon = (type: WeaponType) => currentWeapons.some(w => w.type === type);
    const weaponCount = currentWeapons.length;

    // 1. New Weapon Unlocks (if not owned and slots available)
    if (weaponCount < 5) {
        if (!hasWeapon('PISTOL')) {
            options.push({
                id: 'unlock_pistol',
                name: '新武器：手枪',
                description: '射速 4发/秒，伤害 10',
                icon: '🔫',
                effectType: 'WEAPON_UNLOCK',
                target: 'PISTOL',
                value: 0
            });
        }
        if (!hasWeapon('BOOMERANG')) {
             options.push({
                id: 'unlock_boomerang',
                name: '新武器：回旋镖',
                description: '生成3个环绕的回旋镖，伤害20',
                icon: '🪃',
                effectType: 'WEAPON_UNLOCK',
                target: 'BOOMERANG',
                value: 0
            });
        }
        if (!hasWeapon('LASER')) {
            options.push({
               id: 'unlock_laser',
               name: '新武器：激光眼镜',
               description: '持续发射高能激光',
               icon: '🕶️',
               effectType: 'WEAPON_UNLOCK',
               target: 'LASER',
               value: 0
           });
       }
    }

    // 2. Weapon Upgrades
    currentWeapons.forEach(w => {
        // Skip if max level
        if (w.level >= Constants.MAX_WEAPON_LEVEL) return;

        if (w.type === 'CLEAVER') {
            options.push({
                id: `cleaver_dmg_${currentLevel}`,
                name: '锋利刀刃',
                description: '菜刀伤害 +5',
                icon: '🔪',
                weaponType: 'CLEAVER',
                effectType: 'WEAPON_UPGRADE',
                target: 'CLEAVER',
                subProperty: 'DAMAGE',
                value: 5
            });
            options.push({
                id: `cleaver_rng_${currentLevel}`,
                name: '加长握柄',
                description: '菜刀范围 +15%',
                icon: '🔪',
                weaponType: 'CLEAVER',
                effectType: 'WEAPON_UPGRADE',
                target: 'CLEAVER',
                subProperty: 'RANGE',
                value: 1.15 
            });
        }
        if (w.type === 'PISTOL') {
            options.push({
                id: `pistol_spd_${currentLevel}`,
                name: '急速射击',
                description: '手枪攻速 +10%',
                icon: '🔫',
                weaponType: 'PISTOL',
                effectType: 'WEAPON_UPGRADE',
                target: 'PISTOL',
                subProperty: 'COOLDOWN',
                value: 0.9 
            });
            options.push({
                id: `pistol_pen_${currentLevel}`,
                name: '穿甲弹',
                description: '手枪穿透 +1',
                icon: '🔫',
                weaponType: 'PISTOL',
                effectType: 'WEAPON_UPGRADE',
                target: 'PISTOL',
                subProperty: 'PENETRATION',
                value: 1
            });
        }
        if (w.type === 'BOOMERANG') {
            options.push({
                id: `boomerang_count_${currentLevel}`,
                name: '回旋镖精通',
                description: '回旋镖数量 +1',
                icon: '🪃',
                weaponType: 'BOOMERANG',
                effectType: 'WEAPON_UPGRADE',
                target: 'BOOMERANG',
                subProperty: 'COUNT',
                value: 1
            });
            options.push({
                id: `boomerang_dmg_${currentLevel}`,
                name: '合金回旋镖',
                description: '回旋镖伤害 +5',
                icon: '🪃',
                weaponType: 'BOOMERANG',
                effectType: 'WEAPON_UPGRADE',
                target: 'BOOMERANG',
                subProperty: 'DAMAGE',
                value: 5
            });
        }
        if (w.type === 'LASER') {
            options.push({
                id: `laser_dmg_${currentLevel}`,
                name: '高能激光',
                description: '激光伤害 +1.5',
                icon: '🕶️',
                weaponType: 'LASER',
                effectType: 'WEAPON_UPGRADE',
                target: 'LASER',
                subProperty: 'DAMAGE',
                value: 1.5
            });
            options.push({
                id: `laser_pen_${currentLevel}`,
                name: '聚焦透镜',
                description: '激光穿透 +1',
                icon: '🕶️',
                weaponType: 'LASER',
                effectType: 'WEAPON_UPGRADE',
                target: 'LASER',
                subProperty: 'PENETRATION',
                value: 1
            });
        }
    });

    // 3. Player Stat Upgrades (Always available)
    options.push({
        id: `stat_hp_${currentLevel}`,
        name: '强健体魄',
        description: '最大生命 +20 (回复全满)',
        effectType: 'PLAYER_STAT',
        target: 'HP',
        value: 20
    });
    options.push({
        id: `stat_speed_${currentLevel}`,
        name: '迅捷步伐',
        description: '移动速度 +10%',
        effectType: 'PLAYER_STAT',
        target: 'SPEED',
        value: 0.2 
    });

    // Shuffle and pick 3
    const shuffled = options.sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 3);
  }, []);

  const handleLevelUpWithWeapons = useCallback((level: number, currentWeapons: Weapon[]) => {
      setIsChestReward(false);
      setLevelUpOptions(generateUpgradeOptions(currentWeapons, level));
  }, [generateUpgradeOptions]);

  const handleChestOpen = useCallback((level: number, currentWeapons: Weapon[]) => {
      setIsChestReward(true);
      setLevelUpOptions(generateUpgradeOptions(currentWeapons, level));
  }, [generateUpgradeOptions]);

  const handleSelectUpgrade = (opt: UpgradeOption) => {
    setSelectedUpgrade(opt);
  };

  const handleUpgradeApplied = () => {
    setSelectedUpgrade(null);
  };

  const handleRestart = () => {
      setIsChestReward(false);
      setGameStatus(GameStatus.MENU);
      setTimeout(() => setGameStatus(GameStatus.PLAYING), 10);
  };

  return (
    <div className="w-screen h-screen bg-neutral-900 flex items-center justify-center relative overflow-hidden">
      <div className="relative">
        <GameCanvas 
          status={gameStatus} 
          setStatus={setGameStatus}
          onLevelUp={handleLevelUpWithWeapons}
          onChestOpen={handleChestOpen}
          upgradeSelected={selectedUpgrade}
          onUpgradeApplied={handleUpgradeApplied}
          onStatsUpdate={setStats}
        />
        <UIOverlay 
          status={gameStatus}
          stats={stats}
          levelUpOptions={levelUpOptions}
          isChestReward={isChestReward}
          onSelectUpgrade={handleSelectUpgrade}
          onRestart={handleRestart}
        />
      </div>
    </div>
  );
};

export default App;