/**
 * CultivationManager: unified efficiency breakdown calculator, partial-period resource planner,
 * and executor for all 4 cultivation activities (좌선 / 육체 단련 / 무공 연마 / 오도) + rest.
 * All numerical formulas are driven by data/cultivation_config.json and data/techniques.json.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class CultivationManager {
    constructor(dataLoader, meditationManager) {
      this.dataLoader = dataLoader;
      this.meditation = meditationManager;
    }

    // ---------- 1. Unified Growth Efficiency Calculator (with Breakdown) ----------

    calculateEfficiency(character, activityType) {
      const cfg = this.dataLoader.getCultivationConfig();
      const effCfg = (cfg && cfg.efficiency) || {};
      const condCfg = effCfg.condition || {};
      const breakdown = [];
      let total = 1.0;

      const pushFactor = (label, multiplier, detail) => {
        const rounded = Number(multiplier.toFixed(3));
        total *= rounded;
        breakdown.push({
          label,
          multiplier: rounded,
          text: `×${rounded.toFixed(2)}`,
          detail
        });
      };

      // (a) Spiritual Root Grade & Element Affinity
      const rootInfo = character.getRootInfo(this.dataLoader);
      if (activityType === 'meditate' || activityType === 'comprehend') {
        const gradeMult = rootInfo.grade ? rootInfo.grade.cultivationMultiplier : 1.0;
        const effectiveRootMult =
          activityType === 'meditate' ? gradeMult : Number((1 + (gradeMult - 1) * 0.45).toFixed(3));
        pushFactor(
          '영근 등급',
          effectiveRootMult,
          rootInfo.grade ? `${rootInfo.grade.name} ${rootInfo.element ? rootInfo.element.name : ''}`.trim() : '기본'
        );
      }

      // (b) Talent Modifier
      const talent = character.getTalentInfo(this.dataLoader);
      let talentMult = 1.0;
      if (talent && talent.modifiers) {
        if (activityType === 'meditate' && talent.modifiers.meditationRate) {
          talentMult = talent.modifiers.meditationRate;
        } else if (activityType === 'body_train' && talent.modifiers.bodyTrainingRate) {
          talentMult = talent.modifiers.bodyTrainingRate;
        } else if (activityType === 'martial_train' && talent.modifiers.martialRate) {
          talentMult = talent.modifiers.martialRate;
        } else if (activityType === 'comprehend' && talent.modifiers.meditationRate) {
          talentMult = talent.modifiers.meditationRate;
        }
      }
      if (talentMult !== 1.0) {
        pushFactor('천부', talentMult, talent ? talent.name : '');
      }

      // (c) Realm Bonus
      const realmInfo = character.getRealmInfo(this.dataLoader);
      const realmBonusPerIndex = effCfg.realmBonusPerIndex || 0.05;
      const realmMult = 1 + character.realmIndex * realmBonusPerIndex;
      if (realmMult !== 1.0) {
        pushFactor('경지', realmMult, realmInfo.label);
      }

      // (d) Equipped Internal / Martial Technique & Mastery Bonus (ONLY equipped!)
      if (activityType === 'meditate' || activityType === 'comprehend') {
        const eqInt = character.getEquippedInternal();
        const def = eqInt ? this.dataLoader.getInternalTechnique(eqInt.id) : null;
        if (eqInt && def) {
          const stage = this.dataLoader.getMasteryStage(eqInt.level);
          const stageMult = 1 + (stage ? stage.efficiencyBonus : 0);
          const techMult = (def.baseMultiplier || 1.0) * stageMult;
          pushFactor('장착 심법', techMult, `${def.name} (${stage.name})`);

          if (
            rootInfo.element &&
            def.elementId &&
            def.elementId !== 'neutral' &&
            def.elementId === rootInfo.element.id
          ) {
            const matchMult = 1 + (effCfg.rootAffinityMatchBonus || 0.15);
            pushFactor('영근·심법 친화', matchMult, `${rootInfo.element.name} 일치`);
          }
        }
      } else if (activityType === 'martial_train') {
        const eqMar = character.getEquippedMartial();
        const def = eqMar ? this.dataLoader.getMartialTechnique(eqMar.id) : null;
        if (eqMar && def) {
          const stage = this.dataLoader.getMasteryStage(eqMar.level);
          const stageMult = 1 + (stage ? stage.efficiencyBonus : 0);
          const techMult = (def.baseMultiplier || 1.0) * stageMult;
          pushFactor('장착 무공', techMult, `${def.name} (${stage.name})`);
        }
      }

      // (e) Core Stat Affinity
      if (activityType === 'meditate' || activityType === 'comprehend') {
        const w = effCfg.comprehensionStatWeight || 0.015;
        const statMult = 1 + Math.max(0, character.stats.comprehension - 10) * w;
        if (statMult !== 1.0) {
          pushFactor('오성 보정', statMult, `오성 ${character.stats.comprehension}`);
        }
      } else if (activityType === 'body_train') {
        const w = effCfg.constitutionStatWeight || 0.012;
        const statMult = 1 + Math.max(0, character.stats.constitution - 10) * w;
        if (statMult !== 1.0) {
          pushFactor('체질 보정', statMult, `체질 ${character.stats.constitution}`);
        }
      } else if (activityType === 'martial_train') {
        const statMult =
          1 +
          Math.max(0, character.stats.comprehension - 10) * 0.01 +
          Math.max(0, character.stats.divineSense - 10) * 0.01;
        if (statMult !== 1.0) {
          pushFactor('오성·신식', statMult, `오성 ${character.stats.comprehension} / 신식 ${character.stats.divineSense}`);
        }
      }

      // (f) Location Qi Density
      const loc = this.dataLoader.getLocation(character.locationId);
      const locDensity = loc && typeof loc.qiDensity === 'number' ? loc.qiDensity : 1.0;
      pushFactor('장소 영기 농도', locDensity, loc ? loc.name.split('·')[0].trim() : '수련처');

      // (g) Character Condition (HP / SP / Mindset)
      const hpRatio = character.maxHp > 0 ? character.hp / character.maxHp : 1;
      const spRatio = character.maxSp > 0 ? character.sp / character.maxSp : 1;
      let condMult = 1.0;
      const condNotes = [];

      if (hpRatio < (condCfg.lowHpThreshold || 0.35)) {
        condMult *= condCfg.lowHpPenalty || 0.85;
        condNotes.push('내상/기혈 저하');
      } else if (hpRatio >= (condCfg.healthyThreshold || 0.8) && spRatio >= (condCfg.healthyThreshold || 0.8)) {
        condMult *= condCfg.healthyBonus || 1.05;
        condNotes.push('심신 충만');
      }

      if ((activityType === 'body_train' || activityType === 'martial_train') && spRatio < (condCfg.lowSpThreshold || 0.25)) {
        condMult *= condCfg.lowSpPenalty || 0.9;
        condNotes.push('체력 피로');
      }

      if (character.stats.mindset >= (condCfg.highMindsetThreshold || 18)) {
        condMult *= condCfg.highMindsetBonus || 1.06;
        condNotes.push(`안정된 심경(${character.stats.mindset})`);
      }

      if (condMult !== 1.0) {
        pushFactor('캐릭터 상태', condMult, condNotes.join(', '));
      }

      return {
        totalMultiplier: Number(total.toFixed(2)),
        breakdown
      };
    }

    // ---------- 2. Partial-Period Resource & Lifespan Planner ----------

    planActivity(character, activityType, requestedDays) {
      const act = this.dataLoader.getActivityConfig(activityType);
      if (!act) {
        return { canRun: false, error: '알 수 없는 수련 종류입니다.' };
      }

      const daysReq = Math.max(1, Math.floor(requestedDays));
      const efficiency = this.calculateEfficiency(character, activityType);

      const spPerDay = act.spCostPerDay || 0;
      const mpPerDay = act.mpCostPerDay || 0;

      const expectedSpCost = Math.round(spPerDay * daysReq);
      const expectedMpCost = Math.round(mpPerDay * daysReq);

      const remainingLifespanDays = character.getRemainingLifespanDays();
      const affordableBySp = spPerDay > 0 ? Math.floor(character.sp / spPerDay) : daysReq;
      const affordableByMp = mpPerDay > 0 ? Math.floor(character.mp / mpPerDay) : daysReq;
      const affordableDays = Math.min(daysReq, affordableBySp, affordableByMp);

      const expectedGrowth = this._estimateDeterministicGrowth(
        character,
        activityType,
        daysReq,
        efficiency.totalMultiplier
      );

      // Lifespan already exhausted
      if (!character.isAlive || remainingLifespanDays <= 0) {
        return {
          canRun: false,
          blockedReason: 'dead',
          error: '수명이 다하여 더 이상 수련을 진행할 수 없습니다.',
          requestedDays: daysReq,
          actualDays: 0,
          expectedSpCost,
          expectedMpCost,
          actualSpCost: 0,
          actualMpCost: 0,
          expectedGrowth,
          efficiency
        };
      }

      // Rule 4: Cannot run even 1 day due to SP/MP shortage -> block and recommend rest
      if (affordableDays < 1) {
        const lacking = [];
        if (spPerDay > 0 && affordableBySp < 1) {
          lacking.push(`SP (현재 ${Math.floor(character.sp)}, 1일 필요 ${Math.ceil(spPerDay)})`);
        }
        if (mpPerDay > 0 && affordableByMp < 1) {
          lacking.push(`MP (현재 ${Math.floor(character.mp)}, 1일 필요 ${Math.ceil(mpPerDay)})`);
        }
        return {
          canRun: false,
          blockedReason: 'resource',
          error: `자원이 부족하여 1일도 진행할 수 없습니다 [${lacking.join(', ')}]. 조식 휴양으로 기력을 회복하세요.`,
          requestedDays: daysReq,
          actualDays: 0,
          affordableDays: 0,
          remainingLifespanDays,
          expectedSpCost,
          expectedMpCost,
          actualSpCost: 0,
          actualMpCost: 0,
          expectedGrowth,
          efficiency
        };
      }

      // Rule 2 & 3 + Mid-session lifespan rule: actualDays = min(requested, remainingLifespan, affordable)
      const actualDays = Math.min(daysReq, remainingLifespanDays, affordableDays);
      const willDieDuringSession = remainingLifespanDays <= Math.min(daysReq, affordableDays);
      const stoppedByResource = !willDieDuringSession && affordableDays < daysReq;

      let resourceShortageReason = null;
      if (stoppedByResource) {
        const reasons = [];
        if (spPerDay > 0 && affordableBySp < daysReq && affordableBySp <= affordableByMp) {
          reasons.push('체력(SP)');
        }
        if (mpPerDay > 0 && affordableByMp < daysReq && affordableByMp <= affordableBySp) {
          reasons.push('진기(MP)');
        }
        resourceShortageReason = `${reasons.join('·') || '자원'} 부족으로 ${actualDays}일만 진행 후 조기 종료`;
      }

      // Actual cost strictly proportional to actualDays and clamped to current resource (never negative)
      const actualSpCost = spPerDay > 0 ? Math.min(Math.floor(character.sp), Math.round(spPerDay * actualDays)) : 0;
      const actualMpCost = mpPerDay > 0 ? Math.min(Math.floor(character.mp), Math.round(mpPerDay * actualDays)) : 0;

      const actualBaseGrowth = this._estimateDeterministicGrowth(
        character,
        activityType,
        actualDays,
        efficiency.totalMultiplier
      );

      return {
        canRun: true,
        activityType,
        activityConfig: act,
        requestedDays: daysReq,
        actualDays,
        affordableDays,
        remainingLifespanDays,
        willDieDuringSession,
        stoppedByResource,
        resourceShortageReason,
        expectedSpCost,
        expectedMpCost,
        actualSpCost,
        actualMpCost,
        expectedGrowth,
        actualBaseGrowth,
        efficiency
      };
    }

    _estimateDeterministicGrowth(character, activityType, days, effMult) {
      const act = this.dataLoader.getActivityConfig(activityType);
      if (!act || days <= 0) return {};

      if (activityType === 'meditate') {
        return this.meditation.estimateGain(character, days, effMult);
      }

      if (activityType === 'body_train') {
        const expTotal = Math.round(act.expPerDay * days * effMult);
        const passiveQi = Math.round(
          this.meditation.getDailyQiRate(character, effMult) * (act.passiveQiRatio || 0.15) * days
        );
        return {
          bodyExp: expTotal,
          strengthExp: Math.round(expTotal * (act.strengthShare || 0.95)),
          constitutionExp: Math.round(expTotal * (act.constitutionShare || 1.05)),
          passiveQi
        };
      }

      if (activityType === 'martial_train') {
        const martialExp = Math.round(act.martialExpPerDay * days * effMult);
        const statExp = Math.round(act.statExpPerDay * days * effMult);
        const passiveQi = Math.round(
          this.meditation.getDailyQiRate(character, effMult) * (act.passiveQiRatio || 0.08) * days
        );
        return {
          martialExp,
          statExp,
          passiveQi
        };
      }

      if (activityType === 'comprehend') {
        const compExp = Math.round(act.comprehensionExpPerDay * days * effMult);
        const mindsetExp = Math.round(act.mindsetExpPerDay * days * effMult);
        const passiveQi = Math.round(
          this.meditation.getDailyQiRate(character, effMult) * (act.passiveQiRatio || 0.2) * days
        );
        return {
          comprehensionExp: compExp,
          mindsetExp,
          passiveQi
        };
      }

      return {};
    }

    // ---------- 3. Stat Exp Helper ----------

    getStatExpNeeded(statValue, base = 32, perStat = 6.5) {
      return Math.round(base + statValue * perStat);
    }

    getBodyExpNeeded(statValue) {
      const act = this.dataLoader.getActivityConfig('body_train') || { expFormulaBase: 32, expFormulaPerStat: 6.5 };
      return this.getStatExpNeeded(statValue, act.expFormulaBase, act.expFormulaPerStat);
    }

    getBodyProgressInfo(character) {
      const eff = this.calculateEfficiency(character, 'body_train');
      return {
        strengthExp: Math.round(character.trainingProgress.strengthExp),
        strengthNeed: this.getBodyExpNeeded(character.stats.strength),
        constitutionExp: Math.round(character.trainingProgress.constitutionExp),
        constitutionNeed: this.getBodyExpNeeded(character.stats.constitution),
        efficiency: eff.totalMultiplier,
        breakdown: eff.breakdown
      };
    }

    getComprehendProgressInfo(character) {
      const act = this.dataLoader.getActivityConfig('comprehend') || { expFormulaBase: 40, expFormulaPerStat: 7.5 };
      const eff = this.calculateEfficiency(character, 'comprehend');
      return {
        comprehensionExp: Math.round(character.trainingProgress.comprehensionExp),
        comprehensionNeed: this.getStatExpNeeded(character.stats.comprehension, act.expFormulaBase, act.expFormulaPerStat),
        mindsetExp: Math.round(character.trainingProgress.mindsetExp),
        mindsetNeed: this.getStatExpNeeded(character.stats.mindset, act.expFormulaBase, act.expFormulaPerStat),
        efficiency: eff.totalMultiplier,
        breakdown: eff.breakdown
      };
    }

    _applyStatExp(character, expKey, statKey, expGain, base, perStat) {
      character.trainingProgress[expKey] = (character.trainingProgress[expKey] || 0) + expGain;
      let gained = 0;
      while (character.trainingProgress[expKey] >= this.getStatExpNeeded(character.stats[statKey], base, perStat)) {
        character.trainingProgress[expKey] -= this.getStatExpNeeded(character.stats[statKey], base, perStat);
        character.stats[statKey] += 1;
        gained += 1;
      }
      return gained;
    }

    _applyPassiveQi(character, days, ratio, effMult) {
      const reqQi = character.getRequiredQi(this.dataLoader);
      const medCfg = this.dataLoader.getActivityConfig('meditate') || { qiOverflowCapRatio: 1.15 };
      const maxCap = Math.round(reqQi * (medCfg.qiOverflowCapRatio || 1.15));
      const gain = Math.round(this.meditation.getDailyQiRate(character, effMult) * ratio * days);
      const prevQi = Math.floor(character.qi);
      const nextQi = Math.min(maxCap, prevQi + gain);
      character.qi = nextQi;
      return Math.max(0, nextQi - prevQi);
    }

    // ---------- 4. Activity Executors ----------

    executePlannedActivity(character, plan) {
      if (!plan || !plan.canRun) {
        return { ok: false, error: (plan && plan.error) || '수련을 진행할 수 없습니다.' };
      }

      const { activityType, actualDays, actualSpCost, actualMpCost, willDieDuringSession, efficiency } = plan;

      // Consume actual resources safely (guaranteed non-negative)
      const consumed = character.consumeVitals({ sp: actualSpCost, mp: actualMpCost });

      if (activityType === 'meditate') {
        const res = this.meditation.meditate(character, actualDays, {
          isAuto: false,
          willDieDuringSession,
          efficiencyMultiplier: efficiency.totalMultiplier
        });
        return { ...res, plan, spConsumed: consumed.spConsumed, mpConsumed: consumed.mpConsumed };
      }

      if (activityType === 'body_train') {
        return this._executeBodyTrain(character, plan, consumed);
      }

      if (activityType === 'martial_train') {
        return this._executeMartialTrain(character, plan, consumed);
      }

      if (activityType === 'comprehend') {
        return this._executeComprehend(character, plan, consumed);
      }

      return { ok: false, error: '지원하지 않는 수련 유형입니다.' };
    }

    _executeBodyTrain(character, plan, consumed) {
      const act = plan.activityConfig;
      const days = plan.actualDays;
      const eff = plan.efficiency.totalMultiplier;
      const prevMaxHp = character.maxHp;
      const prevMaxSp = character.maxSp;

      const expTotal = Math.round(act.expPerDay * days * eff);
      const strGained = this._applyStatExp(
        character,
        'strengthExp',
        'strength',
        expTotal * (act.strengthShare || 0.95),
        act.expFormulaBase,
        act.expFormulaPerStat
      );
      const conGained = this._applyStatExp(
        character,
        'constitutionExp',
        'constitution',
        expTotal * (act.constitutionShare || 1.05),
        act.expFormulaBase,
        act.expFormulaPerStat
      );

      // Optional special event (skipped if dying mid-session)
      let mindsetGained = 0;
      let specialEvent = null;
      if (!plan.willDieDuringSession && days >= 100) {
        const chance = days >= 360 ? act.temperingChance360 || 0.45 : act.temperingChance100 || 0.22;
        if (Math.random() < chance) {
          character.stats.mindset += 1;
          mindsetGained = 1;
          specialEvent = '강인한 단련 끝에 심경이 한층 단단해졌다 (심경 +1)';
        }
      }

      if (strGained > 0 || conGained > 0 || mindsetGained > 0) {
        character.recalculateDerivedStats(true);
      }

      const qiGained = this._applyPassiveQi(character, days, act.passiveQiRatio || 0.15, eff);
      character.trainingProgress.totalBodyDays += days;

      return {
        ok: true,
        type: 'body_train',
        days,
        plan,
        spConsumed: consumed.spConsumed,
        mpConsumed: consumed.mpConsumed,
        expGain: expTotal,
        statGains: { strength: strGained, constitution: conGained, mindset: mindsetGained },
        maxHpDelta: Math.max(0, character.maxHp - prevMaxHp),
        maxSpDelta: Math.max(0, character.maxSp - prevMaxSp),
        qiGained,
        specialEvent
      };
    }

    _executeMartialTrain(character, plan, consumed) {
      const act = plan.activityConfig;
      const days = plan.actualDays;
      const eff = plan.efficiency.totalMultiplier;

      const eqMar = character.getEquippedMartial();
      const marDef = eqMar ? this.dataLoader.getMartialTechnique(eqMar.id) : null;
      const primaryStat = (marDef && marDef.primaryStat) || 'strength';
      const secondaryStat = (marDef && marDef.secondaryStat) || 'divineSense';

      const baseMartialExp = Math.round(act.martialExpPerDay * days * eff);
      let bonusMartialExp = 0;
      let specialEvent = null;

      if (!plan.willDieDuringSession && days >= 10 && Math.random() < (act.epiphanyChance || 0.14)) {
        bonusMartialExp = Math.max(1, Math.round(baseMartialExp * (act.epiphanyBonusRatio || 0.25)));
        specialEvent = `${marDef ? marDef.name : '무공'} 초식의 이치를 깨달아 숙련도 보너스(+${bonusMartialExp}) 획득!`;
      }

      const masteryResult = eqMar
        ? character.addTechniqueMastery(
            'martial',
            eqMar.id,
            baseMartialExp + bonusMartialExp,
            this.dataLoader
          )
        : { expGained: 0, levelsGained: 0, oldStage: null, newStage: null, isMax: false };

      const statExpTotal = Math.round(act.statExpPerDay * days * eff);
      const statGains = {};
      const pKey = `${primaryStat}Exp`;
      const sKey = `${secondaryStat}Exp`;

      const pGain = this._applyStatExp(
        character,
        pKey,
        primaryStat,
        statExpTotal * (act.primaryShare || 0.65),
        act.expFormulaBase,
        act.expFormulaPerStat
      );
      const sGain = this._applyStatExp(
        character,
        sKey,
        secondaryStat,
        statExpTotal * (act.secondaryShare || 0.35),
        act.expFormulaBase,
        act.expFormulaPerStat
      );

      if (pGain > 0) statGains[primaryStat] = pGain;
      if (sGain > 0) statGains[secondaryStat] = (statGains[secondaryStat] || 0) + sGain;
      if (pGain > 0 || sGain > 0) {
        character.recalculateDerivedStats(true);
      }

      const qiGained = this._applyPassiveQi(character, days, act.passiveQiRatio || 0.08, eff);
      character.trainingProgress.totalMartialDays += days;

      return {
        ok: true,
        type: 'martial_train',
        days,
        plan,
        spConsumed: consumed.spConsumed,
        mpConsumed: consumed.mpConsumed,
        techniqueName: marDef ? marDef.name : '무공',
        baseMartialExp,
        bonusMartialExp,
        masteryResult,
        statGains,
        qiGained,
        specialEvent
      };
    }

    _executeComprehend(character, plan, consumed) {
      const act = plan.activityConfig;
      const days = plan.actualDays;
      const eff = plan.efficiency.totalMultiplier;

      const baseCompExp = Math.round(act.comprehensionExpPerDay * days * eff);
      const baseMindExp = Math.round(act.mindsetExpPerDay * days * eff);
      let bonusCompExp = 0;
      let bonusMindExp = 0;
      let specialEvent = null;

      if (!plan.willDieDuringSession && days >= 10) {
        const chance = Math.min(
          act.epiphanyMaxChance || 0.38,
          (act.epiphanyBaseChance || 0.08) +
            character.stats.comprehension * (act.epiphanyCompWeight || 0.005) +
            character.stats.fortune * (act.epiphanyFortuneWeight || 0.005)
        );
        if (Math.random() < chance) {
          bonusCompExp = Math.max(1, Math.round(baseCompExp * (act.epiphanyBonusRatio || 0.35)));
          bonusMindExp = Math.max(1, Math.round(baseMindExp * (act.epiphanyBonusRatio || 0.35)));
          specialEvent = '천지의 이치를 엿보는 대오(大悟)에 도달했다!';
        }
      }

      const compGained = this._applyStatExp(
        character,
        'comprehensionExp',
        'comprehension',
        baseCompExp + bonusCompExp,
        act.expFormulaBase,
        act.expFormulaPerStat
      );
      const mindsetGained = this._applyStatExp(
        character,
        'mindsetExp',
        'mindset',
        baseMindExp + bonusMindExp,
        act.expFormulaBase,
        act.expFormulaPerStat
      );

      if (compGained > 0 || mindsetGained > 0) {
        character.recalculateDerivedStats(true);
      }

      const qiGained = this._applyPassiveQi(character, days, act.passiveQiRatio || 0.2, eff);
      character.trainingProgress.totalComprehendDays += days;

      return {
        ok: true,
        type: 'comprehend',
        days,
        plan,
        spConsumed: consumed.spConsumed,
        mpConsumed: consumed.mpConsumed,
        baseCompExp,
        baseMindExp,
        bonusCompExp,
        bonusMindExp,
        statGains: { comprehension: compGained, mindset: mindsetGained },
        qiGained,
        specialEvent
      };
    }

    rest(character, requestedDays) {
      const cfg = this.dataLoader.getCultivationConfig();
      const restCfg = (cfg && cfg.rest) || {
        defaultDays: 10,
        hpRecoverRatioPerDay: 0.22,
        mpRecoverRatioPerDay: 0.22,
        spRecoverRatioPerDay: 0.38
      };

      const remainingDays = character.getRemainingLifespanDays();
      if (!character.isAlive || remainingDays <= 0) {
        return { ok: false, error: '수명이 다하여 휴양할 수 없습니다.' };
      }

      const req = Math.max(1, Math.floor(requestedDays || restCfg.defaultDays));
      const actualDays = Math.min(req, remainingDays);
      const willDieDuringSession = remainingDays <= req;

      let hpRecovered = 0;
      let mpRecovered = 0;
      let spRecovered = 0;

      if (!willDieDuringSession) {
        const prevHp = character.hp;
        const prevMp = character.mp;
        const prevSp = character.sp;
        character.restoreVitals({
          hp: Math.round(character.maxHp * restCfg.hpRecoverRatioPerDay * actualDays),
          mp: Math.round(character.maxMp * restCfg.mpRecoverRatioPerDay * actualDays),
          sp: Math.round(character.maxSp * restCfg.spRecoverRatioPerDay * actualDays)
        });
        hpRecovered = Math.max(0, character.hp - prevHp);
        mpRecovered = Math.max(0, character.mp - prevMp);
        spRecovered = Math.max(0, character.sp - prevSp);
      }

      return {
        ok: true,
        type: 'rest',
        requestedDays: req,
        days: actualDays,
        willDieDuringSession,
        hpRecovered,
        mpRecovered,
        spRecovered
      };
    }
  }

  IC.CultivationManager = CultivationManager;
})(window);
