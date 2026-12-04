/**
 * Character domain model: stores core attributes, derived HP/MP/SP, realm/star,
 * spiritual root, talent, equipped/owned techniques (심법·무공), training progress,
 * resources/items slots, and deduplicated life log.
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
      this.qi = typeof config.qi === 'number' ? Math.max(0, Math.floor(config.qi)) : 0;

      this.ageYears = typeof config.ageYears === 'number' ? config.ageYears : 16;
      this.ageExtraDays = typeof config.ageExtraDays === 'number' ? config.ageExtraDays : 0;
      this.lifespan = typeof config.lifespan === 'number' ? config.lifespan : 80;

      const stones =
        typeof config.spiritStones === 'number'
          ? config.spiritStones
          : config.resources && typeof config.resources.spiritStones === 'number'
          ? config.resources.spiritStones
          : 10;
      this.spiritStones = Math.max(0, Math.floor(stones));
      this.resources = {
        ...(config.resources || {}),
        spiritStones: this.spiritStones
      };
      this.items = Array.isArray(config.items) ? config.items.map((item) => ({ ...item })) : [];

      this.locationId = config.locationId || 'qingyun_hut';
      this.location = config.location || '청운산 초가집 · 수련처';
      this.isAlive = config.isAlive !== false;
      this.deathReason = config.deathReason || null;
      this.archived = Boolean(config.archived);
      this.records = Array.isArray(config.records) ? config.records.map((r) => ({ ...r })) : [];

      const tp = config.trainingProgress || {};
      this.trainingProgress = {
        strengthExp: Number(tp.strengthExp) || 0,
        constitutionExp: Number(tp.constitutionExp) || 0,
        divineSenseExp: Number(tp.divineSenseExp) || 0,
        comprehensionExp: Number(tp.comprehensionExp) || 0,
        mindsetExp: Number(tp.mindsetExp) || 0,
        totalMeditationDays: Number(tp.totalMeditationDays) || 0,
        totalBodyDays: Number(tp.totalBodyDays) || 0,
        totalMartialDays: Number(tp.totalMartialDays) || 0,
        totalComprehendDays: Number(tp.totalComprehendDays) || 0,
        breakthroughCount: Number(tp.breakthroughCount) || 0,
        realmBreakthroughCount: Number(tp.realmBreakthroughCount) || 0
      };

      this.techniques = this._normalizeTechniques(config.techniques);

      this.maxHp = 100;
      this.maxMp = 50;
      this.maxSp = 80;
      this.recalculateDerivedStats(false);

      this.hp = typeof config.hp === 'number' ? Math.min(config.hp, this.maxHp) : this.maxHp;
      this.mp = typeof config.mp === 'number' ? Math.min(config.mp, this.maxMp) : this.maxMp;
      this.sp = typeof config.sp === 'number' ? Math.min(config.sp, this.maxSp) : this.maxSp;
    }

    _normalizeTechniques(raw) {
      const defaults = {
        internals: [{ id: 'qingyun_breath', level: 0, exp: 0 }],
        martials: [
          { id: 'qingyun_sword', level: 0, exp: 0 },
          { id: 'iron_palm', level: 0, exp: 0 }
        ],
        activeInternalId: 'qingyun_breath',
        activeMartialId: 'qingyun_sword'
      };

      if (!raw || typeof raw !== 'object') {
        return defaults;
      }

      const internals =
        Array.isArray(raw.internals) && raw.internals.length
          ? raw.internals.map((t) => ({
              id: t.id,
              level: Math.max(0, Math.floor(Number(t.level) || 0)),
              exp: Math.max(0, Math.floor(Number(t.exp) || 0))
            }))
          : defaults.internals;

      const martials =
        Array.isArray(raw.martials) && raw.martials.length
          ? raw.martials.map((t) => ({
              id: t.id,
              level: Math.max(0, Math.floor(Number(t.level) || 0)),
              exp: Math.max(0, Math.floor(Number(t.exp) || 0))
            }))
          : defaults.martials;

      const activeInternalId = internals.some((t) => t.id === raw.activeInternalId)
        ? raw.activeInternalId
        : internals[0].id;
      const activeMartialId = martials.some((t) => t.id === raw.activeMartialId)
        ? raw.activeMartialId
        : martials[0].id;

      return {
        internals,
        martials,
        activeInternalId,
        activeMartialId
      };
    }

    recalculateDerivedStats(preserveRatio = true) {
      const hpRatio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
      const mpRatio = this.maxMp > 0 ? this.mp / this.maxMp : 1;
      const spRatio = this.maxSp > 0 ? this.sp / this.maxSp : 1;

      const realmScale = 1 + this.realmIndex * 0.45 + (this.realmStar - 1) * 0.05;

      this.maxHp = Math.round((60 + this.stats.constitution * 8 + this.stats.strength * 3) * realmScale);
      this.maxMp = Math.round((30 + this.stats.qiPower * 7 + this.stats.spirit * 4) * realmScale);
      this.maxSp = Math.round(
        (50 + this.stats.constitution * 5 + this.stats.strength * 4 + this.stats.mindset * 2) *
          (1 + this.realmIndex * 0.25)
      );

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

    consumeVitals({ sp = 0, mp = 0 }) {
      const prevSp = this.sp;
      const prevMp = this.mp;
      if (sp > 0) {
        this.sp = Math.max(0, Math.round(this.sp - sp));
      }
      if (mp > 0) {
        this.mp = Math.max(0, Math.round(this.mp - mp));
      }
      return {
        spConsumed: Math.max(0, prevSp - this.sp),
        mpConsumed: Math.max(0, prevMp - this.mp)
      };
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

    /**
     * Exploration-only non-lethal injury: HP can reach 0 (incapacitated / unable to explore)
     * WITHOUT triggering permanent lifespan death (좌화).
     */
    applyExplorationInjury(amount) {
      const dmg = Math.max(0, Math.round(amount));
      const prevHp = this.hp;
      this.hp = Math.max(0, this.hp - dmg);
      return {
        damageTaken: Math.max(0, prevHp - this.hp),
        hp: this.hp,
        incapacitated: this.isAlive && this.hp <= 0
      };
    }

    isIncapacitated() {
      return this.isAlive && this.hp <= 0;
    }

    addItem(item) {
      if (!item || !item.id) return null;
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      const existing = this.items.find((it) => it.id === item.id);
      if (existing) {
        existing.qty = (Number(existing.qty) || 0) + qty;
        return existing;
      }
      const created = {
        id: item.id,
        name: item.name || item.id,
        qty
      };
      this.items.push(created);
      return created;
    }

    getAgeDisplay() {
      return this.ageYears;
    }

    getRemainingLifespan() {
      return Math.max(0, this.lifespan - this.ageYears);
    }

    getRemainingLifespanDays() {
      const daysPerYear = IC.TimeManager ? IC.TimeManager.DAYS_PER_YEAR : 360;
      const remaining = (this.lifespan - this.ageYears) * daysPerYear - this.ageExtraDays;
      return Math.max(0, Math.floor(remaining));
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
        this.ageExtraDays = 0;
        this.isAlive = false;
        if (!this.deathReason) {
          this.deathReason = '수명 소진 (좌화)';
        }
      }
      return this.isAlive;
    }

    // ---------- Techniques & Mastery ----------

    getEquippedInternal() {
      return (
        this.techniques.internals.find((t) => t.id === this.techniques.activeInternalId) ||
        this.techniques.internals[0] ||
        null
      );
    }

    getEquippedMartial() {
      return (
        this.techniques.martials.find((t) => t.id === this.techniques.activeMartialId) ||
        this.techniques.martials[0] ||
        null
      );
    }

    equipInternal(id) {
      if (!this.techniques.internals.some((t) => t.id === id)) return false;
      this.techniques.activeInternalId = id;
      return true;
    }

    equipMartial(id) {
      if (!this.techniques.martials.some((t) => t.id === id)) return false;
      this.techniques.activeMartialId = id;
      return true;
    }

    addTechniqueMastery(category, id, expDelta, dataLoader) {
      const list = category === 'internal' ? this.techniques.internals : this.techniques.martials;
      const entry = list.find((t) => t.id === id);
      if (!entry) {
        return { expGained: 0, levelsGained: 0, oldStage: null, newStage: null, isMax: false };
      }

      const stages = dataLoader.getMasteryStages();
      const maxLevel = Math.max(0, stages.length - 1);
      const oldLevel = Math.min(entry.level, maxLevel);
      const oldStage = dataLoader.getMasteryStage(oldLevel);
      const gain = Math.max(0, Math.round(expDelta));

      if (entry.level >= maxLevel) {
        entry.level = maxLevel;
        entry.exp = 0;
        return {
          expGained: 0,
          levelsGained: 0,
          oldStage,
          newStage: oldStage,
          isMax: true
        };
      }

      entry.exp += gain;
      let levelsGained = 0;

      while (entry.level < maxLevel) {
        const curStage = dataLoader.getMasteryStage(entry.level);
        if (!curStage || !curStage.requiredExp) break;
        if (entry.exp >= curStage.requiredExp) {
          entry.exp -= curStage.requiredExp;
          entry.level += 1;
          levelsGained += 1;
        } else {
          break;
        }
      }

      if (entry.level >= maxLevel) {
        entry.level = maxLevel;
        entry.exp = 0;
      }

      const newStage = dataLoader.getMasteryStage(entry.level);
      return {
        expGained: gain,
        levelsGained,
        oldStage,
        newStage,
        isMax: entry.level >= maxLevel
      };
    }

    // ---------- Lookups ----------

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
      const talentMult =
        talent && talent.modifiers && talent.modifiers.meditationRate ? talent.modifiers.meditationRate : 1.0;
      const compBonus = 1 + Math.max(0, this.stats.comprehension - 10) * 0.015;
      return Number((rootMult * talentMult * compBonus).toFixed(2));
    }

    getBodyTrainingEfficiency(dataLoader) {
      const talent = this.getTalentInfo(dataLoader);
      const talentMult =
        talent && talent.modifiers && talent.modifiers.bodyTrainingRate ? talent.modifiers.bodyTrainingRate : 1.0;
      const constBonus = 1 + Math.max(0, this.stats.constitution - 10) * 0.012;
      return Number((talentMult * constBonus).toFixed(2));
    }

    addRecord(dateText, text, type = 'normal', dedupKey = null) {
      // Prevent accidental duplicate entries at the same in-game date
      const recentWindow = this.records.slice(0, 6);
      const isDuplicate = recentWindow.some((r) => {
        if (dedupKey && r.dedupKey) {
          return r.date === dateText && r.dedupKey === dedupKey;
        }
        return r.date === dateText && r.text === text;
      });
      if (isDuplicate) return false;

      const entry = {
        date: dateText,
        text,
        type
      };
      if (dedupKey) {
        entry.dedupKey = dedupKey;
      }

      this.records.unshift(entry);
      if (this.records.length > 200) {
        this.records.length = 200;
      }
      return true;
    }

    serialize() {
      this.resources.spiritStones = this.spiritStones;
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
        resources: { ...this.resources },
        items: this.items.map((item) => ({ ...item })),
        locationId: this.locationId,
        location: this.location,
        isAlive: this.isAlive,
        deathReason: this.deathReason,
        archived: this.archived,
        hp: this.hp,
        mp: this.mp,
        sp: this.sp,
        trainingProgress: { ...this.trainingProgress },
        techniques: {
          internals: this.techniques.internals.map((t) => ({ ...t })),
          martials: this.techniques.martials.map((t) => ({ ...t })),
          activeInternalId: this.techniques.activeInternalId,
          activeMartialId: this.techniques.activeMartialId
        },
        records: this.records.map((r) => ({ ...r }))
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
