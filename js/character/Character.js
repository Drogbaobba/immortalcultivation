/**
 * Character domain model: stores core attributes, derived HP/MP/SP, realm/star,
 * spiritual root, talent, training progress, and life log.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const STAT_KEYS = [
    'strength',
    'constitution',
    'spirit',
    'qiPower',
    'divineSense',
    'comprehension',
    'fortune',
    'mindset'
  ];

  const STAT_META = {
    strength: { name: '근력', hanja: '筋力', desc: '육체의 힘과 물리 공격력에 영향을 미칩니다.' },
    constitution: { name: '체질', hanja: '體質', desc: '기혈(HP), 체력(SP)과 육체 방어력을 높입니다.' },
    spirit: { name: '정신력', hanja: '精神', desc: '진기(MP) 회복과 술법 위력, 심마 저항에 관여합니다.' },
    qiPower: { name: '영력', hanja: '靈力', desc: '단전의 영기 수용량(MP)과 수련 효율을 결정합니다.' },
    divineSense: { name: '신식', hanja: '神識', desc: '감지력, 명중률, 회피 및 기연 포착에 영향을 줍니다.' },
    comprehension: { name: '오성', hanja: '悟性', desc: '심법·무공 습득과 수련 깨달음 속도를 높입니다.' },
    fortune: { name: '기연', hanja: '機緣', desc: '희귀 사건, 보물 발견, 돌파 운에 영향을 미칩니다.' },
    mindset: { name: '심경', hanja: '心境', desc: '마음의 안정도. 경지 돌파 안정성과 심마 극복에 중요합니다.' }
  };

  class Character {
    constructor(config) {
      this.id = config.id || `cultivator_${Date.now()}`;
      this.name = config.name || '무명 도인';
      this.createdAt = config.createdAt || new Date().toISOString();

      this.stats = {};
      STAT_KEYS.forEach((key) => {
        this.stats[key] = Number((config.stats && config.stats[key]) || 10);
      });

      this.root = {
        elementId: config.root.elementId,
        gradeId: config.root.gradeId
      };
      this.talentId = config.talentId;

      this.realmIndex = typeof config.realmIndex === 'number' ? config.realmIndex : 0;
      this.realmStar = typeof config.realmStar === 'number' ? config.realmStar : 1;
      this.qi = typeof config.qi === 'number' ? config.qi : 0;

      this.ageYears = typeof config.ageYears === 'number' ? config.ageYears : 16;
      this.ageExtraDays = typeof config.ageExtraDays === 'number' ? config.ageExtraDays : 0;
      this.lifespan = typeof config.lifespan === 'number' ? config.lifespan : 80;
      this.spiritStones = typeof config.spiritStones === 'number' ? config.spiritStones : 10;

      this.location = config.location || '청운산 초가집 · 수련처';
      this.isAlive = config.isAlive !== false;
      this.deathReason = config.deathReason || null;
      this.records = Array.isArray(config.records) ? config.records.slice() : [];

      const tp = config.trainingProgress || {};
      this.trainingProgress = {
        strengthExp: Number(tp.strengthExp) || 0,
        constitutionExp: Number(tp.constitutionExp) || 0,
        totalMeditationDays: Number(tp.totalMeditationDays) || 0,
        totalBodyDays: Number(tp.totalBodyDays) || 0,
        breakthroughCount: Number(tp.breakthroughCount) || 0,
        realmBreakthroughCount: Number(tp.realmBreakthroughCount) || 0
      };

      this.maxHp = 100;
      this.maxMp = 50;
      this.maxSp = 80;
      this.recalculateDerivedStats(false);

      this.hp = typeof config.hp === 'number' ? Math.min(config.hp, this.maxHp) : this.maxHp;
      this.mp = typeof config.mp === 'number' ? Math.min(config.mp, this.maxMp) : this.maxMp;
      this.sp = typeof config.sp === 'number' ? Math.min(config.sp, this.maxSp) : this.maxSp;
    }

    recalculateDerivedStats(preserveRatio = true) {
      const hpRatio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
      const mpRatio = this.maxMp > 0 ? this.mp / this.maxMp : 1;
      const spRatio = this.maxSp > 0 ? this.sp / this.maxSp : 1;

      const realmScale = 1 + this.realmIndex * 0.45 + (this.realmStar - 1) * 0.05;

      this.maxHp = Math.round((60 + this.stats.constitution * 8 + this.stats.strength * 3) * realmScale);
      this.maxMp = Math.round((30 + this.stats.qiPower * 7 + this.stats.spirit * 4) * realmScale);
      this.maxSp = Math.round((50 + this.stats.constitution * 5 + this.stats.strength * 4 + this.stats.mindset * 2) * (1 + this.realmIndex * 0.25));

      if (preserveRatio) {
        this.hp = Math.min(this.maxHp, Math.max(0, Math.round(this.maxHp * hpRatio)));
        this.mp = Math.min(this.maxMp, Math.max(0, Math.round(this.maxMp * mpRatio)));
        this.sp = Math.min(this.maxSp, Math.max(0, Math.round(this.maxSp * spRatio)));
      }
    }

    applyStatBonuses(bonuses) {
      if (!bonuses) return;
      Object.keys(bonuses).forEach((key) => {
        if (typeof this.stats[key] === 'number' && bonuses[key]) {
          this.stats[key] += bonuses[key];
        }
      });
      this.recalculateDerivedStats(true);
    }

    restoreVitals({ hp = 0, mp = 0, sp = 0 }) {
      if (hp) this.hp = Math.min(this.maxHp, Math.max(0, Math.round(this.hp + hp)));
      if (mp) this.mp = Math.min(this.maxMp, Math.max(0, Math.round(this.mp + mp)));
      if (sp) this.sp = Math.min(this.maxSp, Math.max(0, Math.round(this.sp + sp)));
    }

    fullRestoreVitals() {
      this.hp = this.maxHp;
      this.mp = this.maxMp;
      this.sp = this.maxSp;
    }

    takeDamage(amount, reason = '내상 악화') {
      const dmg = Math.max(0, Math.round(amount));
      this.hp = Math.max(0, this.hp - dmg);
      if (this.hp <= 0) {
        this.isAlive = false;
        this.deathReason = reason;
      }
      return this.hp;
    }

    getAgeDisplay() {
      return this.ageYears;
    }

    getRemainingLifespan() {
      return Math.max(0, this.lifespan - this.ageYears);
    }

    addAgeDays(days) {
      const daysPerYear = IC.TimeManager ? IC.TimeManager.DAYS_PER_YEAR : 360;
      this.ageExtraDays += Math.max(0, Math.floor(days));
      while (this.ageExtraDays >= daysPerYear) {
        this.ageExtraDays -= daysPerYear;
        this.ageYears += 1;
      }
      if (this.ageYears >= this.lifespan) {
        this.ageYears = this.lifespan;
        this.isAlive = false;
        if (!this.deathReason) {
          this.deathReason = '수명 소진 (좌화)';
        }
      }
      return this.isAlive;
    }

    getRealmInfo(dataLoader) {
      const realm = dataLoader.getRealm(this.realmIndex);
      return {
        realm,
        star: this.realmStar,
        label: realm ? `${realm.name} ${this.realmStar}성` : `경지 ${this.realmStar}성`,
        hanja: realm ? realm.hanja : ''
      };
    }

    getRequiredQi(dataLoader) {
      return dataLoader.getRequiredQi(this.realmIndex, this.realmStar);
    }

    getRootInfo(dataLoader) {
      return {
        element: dataLoader.getRootElement(this.root.elementId),
        grade: dataLoader.getRootGrade(this.root.gradeId)
      };
    }

    getTalentInfo(dataLoader) {
      return dataLoader.getTalent(this.talentId);
    }

    getCultivationEfficiency(dataLoader) {
      const { grade } = this.getRootInfo(dataLoader);
      const talent = this.getTalentInfo(dataLoader);
      const rootMult = grade ? grade.cultivationMultiplier : 1.0;
      const talentMult = talent && talent.modifiers && talent.modifiers.meditationRate ? talent.modifiers.meditationRate : 1.0;
      const compBonus = 1 + Math.max(0, this.stats.comprehension - 10) * 0.015;
      return Number((rootMult * talentMult * compBonus).toFixed(2));
    }

    getBodyTrainingEfficiency(dataLoader) {
      const talent = this.getTalentInfo(dataLoader);
      const talentMult = talent && talent.modifiers && talent.modifiers.bodyTrainingRate ? talent.modifiers.bodyTrainingRate : 1.0;
      const constBonus = 1 + Math.max(0, this.stats.constitution - 10) * 0.012;
      return Number((talentMult * constBonus).toFixed(2));
    }

    addRecord(dateText, text, type = 'normal') {
      this.records.unshift({
        date: dateText,
        text,
        type
      });
      if (this.records.length > 200) {
        this.records.length = 200;
      }
    }

    serialize() {
      return {
        id: this.id,
        name: this.name,
        createdAt: this.createdAt,
        stats: { ...this.stats },
        root: { ...this.root },
        talentId: this.talentId,
        realmIndex: this.realmIndex,
        realmStar: this.realmStar,
        qi: this.qi,
        ageYears: this.ageYears,
        ageExtraDays: this.ageExtraDays,
        lifespan: this.lifespan,
        spiritStones: this.spiritStones,
        location: this.location,
        isAlive: this.isAlive,
        deathReason: this.deathReason,
        hp: this.hp,
        mp: this.mp,
        sp: this.sp,
        trainingProgress: { ...this.trainingProgress },
        records: this.records.slice()
      };
    }

    static deserialize(raw) {
      return new Character(raw);
    }
  }

  Character.STAT_KEYS = STAT_KEYS;
  Character.STAT_META = STAT_META;

  IC.Character = Character;
})(window);
