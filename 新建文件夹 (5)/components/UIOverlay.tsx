import React from 'react';
import { GameStatus, UpgradeOption, Weapon } from '../types';
import { Button } from './Button';
import * as Constants from '../constants';

interface UIOverlayProps {
  status: GameStatus;
  stats: { hp: number; maxHp: number; xp: number; nextLevelXp: number; level: number; time: number; weapons: Weapon[] };
  levelUpOptions: UpgradeOption[];
  isChestReward?: boolean;
  onSelectUpgrade: (opt: UpgradeOption) => void;
  onRestart: () => void;
}

export const UIOverlay: React.FC<UIOverlayProps> = ({ 
  status, stats, levelUpOptions, isChestReward, onSelectUpgrade, onRestart 
}) => {
  
  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getWeaponIcon = (type: string) => {
      switch(type) {
          case 'CLEAVER': return '🔪';
          case 'PISTOL': return '🔫';
          case 'BOOMERANG': return '🪃';
          case 'LASER': return '🕶️';
          default: return '?';
      }
  };

  return (
    <div className="absolute top-0 left-0 w-full h-full pointer-events-none flex flex-col justify-between p-4">
      {/* HUD */}
      {(status === GameStatus.PLAYING || status === GameStatus.PAUSED) && (
        <div className="w-full max-w-[800px] mx-auto flex flex-col items-center gap-2">
            
            {/* Top Row: HP - Timer - XP */}
            <div className="flex w-full items-center justify-between gap-4">
                
                {/* HP Bar (Left) */}
                <div className="flex-1 h-6 bg-black border-2 border-white relative">
                    <div 
                        className="h-full bg-red-500 transition-all duration-200"
                        style={{ width: `${Math.max(0, (stats.hp / stats.maxHp) * 100)}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white drop-shadow-sm">
                        HP {Math.floor(stats.hp)}/{stats.maxHp}
                    </span>
                </div>

                {/* Timer (Center) */}
                <div className="text-3xl font-bold text-white drop-shadow-md tracking-wider font-mono mx-2 min-w-[100px] text-center">
                    {formatTime(stats.time)}
                </div>

                {/* XP Bar (Right) */}
                <div className="flex-1 h-6 bg-black border-2 border-white relative">
                    <div 
                        className="h-full bg-green-500 transition-all duration-200"
                        style={{ width: `${Math.min(100, (stats.xp / stats.nextLevelXp) * 100)}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white drop-shadow-sm">
                        LVL {stats.level} ({Math.floor((stats.xp / stats.nextLevelXp) * 100)}%)
                    </span>
                </div>
            </div>

            {/* Weapon Slots (Below) */}
            <div className="flex gap-2 mt-1">
                {[0, 1, 2, 3, 4].map(idx => {
                    const weapon = stats.weapons[idx];
                    return (
                        <div key={idx} className="w-12 h-12 bg-gray-800 border-2 border-gray-500 flex items-center justify-center text-2xl shadow-md relative">
                            {weapon ? (
                                <>
                                    {getWeaponIcon(weapon.type)}
                                    <span className={`absolute bottom-0 right-0 ${weapon.level >= Constants.MAX_WEAPON_LEVEL ? 'bg-yellow-600 text-black' : 'bg-gray-700 text-white'} text-[10px] px-1 font-bold border-t border-l border-gray-500 leading-tight`}>
                                       {weapon.level >= Constants.MAX_WEAPON_LEVEL ? 'MAX' : `Lv.${weapon.level}`}
                                    </span>
                                </>
                            ) : ''}
                        </div>
                    );
                })}
            </div>

        </div>
      )}

      {/* Level Up / Chest Modal */}
      {status === GameStatus.PAUSED && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center pointer-events-auto z-50">
            <div className={`bg-gray-800 border-4 ${isChestReward ? 'border-amber-400' : 'border-yellow-500'} p-8 text-center max-w-3xl w-full mx-4 shadow-[0_0_50px_rgba(234,179,8,0.3)]`}>
                <h2 className={`text-4xl ${isChestReward ? 'text-amber-300' : 'text-yellow-400'} font-bold mb-8 animate-pulse`}>
                    {isChestReward ? 'TREASURE FOUND!' : 'LEVEL UP!'}
                </h2>
                <div className="grid grid-cols-3 gap-4">
                    {levelUpOptions.map((opt) => (
                        <button 
                            key={opt.id}
                            onClick={() => onSelectUpgrade(opt)}
                            className="bg-gray-700 hover:bg-gray-600 border-2 border-gray-500 hover:border-white p-4 flex flex-col items-center gap-2 transition-all transform hover:-translate-y-1 relative group"
                        >
                            {/* Weapon Icon Badge */}
                            {opt.weaponType && (
                                <div className="absolute -top-3 -left-3 w-10 h-10 bg-blue-600 rounded-full border-2 border-white flex items-center justify-center text-xl shadow-lg">
                                    {getWeaponIcon(opt.weaponType)}
                                </div>
                            )}

                            {opt.icon && <div className="text-4xl mb-2">{opt.icon}</div>}
                            <h3 className="text-xl font-bold text-blue-300">{opt.name}</h3>
                            <p className="text-sm text-gray-300">{opt.description}</p>
                        </button>
                    ))}
                </div>
            </div>
        </div>
      )}

      {/* Game Over / Victory Modal */}
      {(status === GameStatus.GAME_OVER || status === GameStatus.VICTORY) && (
        <div className="absolute inset-0 bg-black/90 flex items-center justify-center pointer-events-auto z-50">
            <div className="text-center">
                <h1 className={`text-6xl font-bold mb-4 ${status === GameStatus.VICTORY ? 'text-green-500' : 'text-red-600'}`}>
                    {status === GameStatus.VICTORY ? 'VICTORY!' : 'GAME OVER'}
                </h1>
                <p className="text-2xl text-white mb-8">
                    Survived: {Constants.GAME_DURATION_SEC - stats.time}s
                </p>
                <Button onClick={onRestart}>Play Again</Button>
            </div>
        </div>
      )}

      {/* Start Screen */}
      {status === GameStatus.MENU && (
         <div className="absolute inset-0 bg-black/90 flex items-center justify-center pointer-events-auto z-50">
            <div className="text-center max-w-lg">
                <h1 className="text-6xl font-bold text-cyan-400 mb-6 tracking-tighter">PIXEL SURVIVOR</h1>
                <div className="text-left bg-gray-900 p-6 border border-gray-700 mb-8 text-sm text-gray-300 space-y-2 font-mono">
                    <p>➤ <span className="text-white">WASD</span> to Move</p>
                    <p>➤ <span className="text-white">Mouse</span> to Aim</p>
                    <p>➤ Weapons fire Automatically</p>
                    <p>➤ <span className="text-green-400">Collect Gems</span> to Upgrade</p>
                    <div className="flex gap-2 items-center pt-2">
                        <span>New Weapons:</span>
                        <span title="Pistol" className="text-2xl">🔫</span>
                        <span title="Boomerang" className="text-2xl">🪃</span>
                        <span title="Laser" className="text-2xl">🕶️</span>
                    </div>
                </div>
                <Button onClick={onRestart} className="w-full text-xl py-4">START MISSION</Button>
            </div>
        </div>
      )}
    </div>
  );
};