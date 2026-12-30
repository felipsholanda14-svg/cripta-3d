const STORAGE_KEY = 'cripta_das_brasas_rpg_v1';

export const SKILL_1_LEVEL = 5;
export const SKILL_2_LEVEL = 45;

export function xpNeededForLevel(level) {
  return Math.round(60 + level * 28 + Math.pow(level, 1.35) * 4);
}

export const HOUSES = {
  flame: { id: 'flame', name: 'Ordem da Chama', emblem: '🔥', title: 'Guardião da Chama', accent: '#ff9642' },
  wolf: { id: 'wolf', name: 'Clã Lobo Selvagem', emblem: '🐺', title: 'Lobo das Terras Altas', accent: '#6ceeff' },
  crown: { id: 'crown', name: 'Coroa de Ferro', emblem: '👑', title: 'Herdeiro do Trono', accent: '#f5cc66' },
};

export class ProgressionManager {
  constructor() {
    this.level = 1;
    this.xp = 0;
    this.totalXp = 0;
    this.knightName = 'Alaric';
    this.houseId = 'flame';
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.level === 'number' && parsed.level >= 1) {
        this.level = Math.floor(parsed.level);
      }
      if (typeof parsed.xp === 'number' && parsed.xp >= 0) {
        this.xp = Math.floor(parsed.xp);
      }
      if (typeof parsed.totalXp === 'number' && parsed.totalXp >= 0) {
        this.totalXp = Math.floor(parsed.totalXp);
      }
      if (typeof parsed.knightName === 'string' && parsed.knightName.trim()) {
        this.knightName = parsed.knightName.trim().slice(0, 18);
      }
      if (typeof parsed.houseId === 'string' && HOUSES[parsed.houseId]) {
        this.houseId = parsed.houseId;
      }
    } catch {
      // Ignore corrupted localStorage
    }
  }

  setProfile(name, houseId) {
    const cleaned = (name || '').trim().slice(0, 18);
    this.knightName = cleaned || 'Alaric';
    if (HOUSES[houseId]) {
      this.houseId = houseId;
    }
    this.save();
  }

  getHouse() {
    return HOUSES[this.houseId] || HOUSES.flame;
  }

  save() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          level: this.level,
          xp: this.xp,
          totalXp: this.totalXp,
          knightName: this.knightName,
          houseId: this.houseId,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }

  getNextLevelXp() {
    return xpNeededForLevel(this.level);
  }

  getBonusMaxHp() {
    return Math.min(3, Math.floor(this.level / 10));
  }

  isSkill1Unlocked() {
    return this.level >= SKILL_1_LEVEL;
  }

  isSkill2Unlocked() {
    return this.level >= SKILL_2_LEVEL;
  }

  addXp(amount) {
    if (amount <= 0) return { leveledUp: false, levelsGained: [], unlockedSkill1: false, unlockedSkill2: false };
    const prevLevel = this.level;
    this.xp += Math.round(amount);
    this.totalXp += Math.round(amount);

    const levelsGained = [];
    while (this.xp >= this.getNextLevelXp()) {
      this.xp -= this.getNextLevelXp();
      this.level += 1;
      levelsGained.push(this.level);
    }

    this.save();
    return {
      leveledUp: levelsGained.length > 0,
      levelsGained,
      unlockedSkill1: prevLevel < SKILL_1_LEVEL && this.level >= SKILL_1_LEVEL,
      unlockedSkill2: prevLevel < SKILL_2_LEVEL && this.level >= SKILL_2_LEVEL,
    };
  }
}
