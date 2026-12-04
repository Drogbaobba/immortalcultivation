/**
 * ExplorationManager: manages map/field exploration state, data-driven unlock rules,
 * bounded horizontal movement (0 in-game days), object proximity detection,
 * single-path deduplicated object interactions, and serialization.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  class ExplorationManager {
    constructor(dataLoader) {
      this.dataLoader = dataLoader;
      this.reset();
    }

    reset() {
      const regions = this.dataLoader ? this.dataLoader.getExplorationRegions() : [];
      this.currentRegionId = regions.length ? regions[0].id : 'qingyun_village';
      this.currentZoneId = null;
      this.viewMode = 'map'; // 'map' | 'field'
      this.player = {
        worldX: 130,
        facing: 1 // 1 = right, -1 = left
      };
      this.visitedZones = [];
      this.objectStates = {}; // { [objId]: { lastInteractedDay, depleted, interactCount } }
      this.totalInteractions = 0;
      this.nearbyObjectId = null;
      this.isMoving = false;
      this.lastInteractionSummary = null;
    }

    getMovementConfig() {
      const data = this.dataLoader.getExplorationData();
      return (data && data.movement) || {
        speedPxPerSec: 68,
        interactRadius: 24,
        defaultZoneWidth: 540
      };
    }

    getCurrentRegion() {
      return (
        this.dataLoader.getExplorationRegion(this.currentRegionId) ||
        this.dataLoader.getExplorationRegions()[0] ||
        null
      );
    }

    getCurrentZone() {
      return this.currentZoneId ? this.dataLoader.getExplorationZone(this.currentZoneId) : null;
    }

    // ---------- Rule E: Data-Driven Unlock Conditions ----------

    checkUnlockRule(character, unlock) {
      if (!unlock || !character) return { unlocked: true, reasons: [] };
      const reasons = [];

      const minRealm = typeof unlock.minRealmIndex === 'number' ? unlock.minRealmIndex : 0;
      const minStar = typeof unlock.minRealmStar === 'number' ? unlock.minRealmStar : 1;

      if (
        character.realmIndex < minRealm ||
        (character.realmIndex === minRealm && character.realmStar < minStar)
      ) {
        const reqRealm = this.dataLoader.getRealm(minRealm);
        const realmLabel = reqRealm ? `${reqRealm.name} ${minStar}성` : `경지 ${minRealm}`;
        reasons.push(`${realmLabel} 이상 필요`);
      }

      if (unlock.requiredVisitedZoneId && !this.visitedZones.includes(unlock.requiredVisitedZoneId)) {
        const prevZone = this.dataLoader.getExplorationZone(unlock.requiredVisitedZoneId);
        reasons.push(`'${prevZone ? prevZone.name : unlock.requiredVisitedZoneId}' 선행 탐험 필요`);
      }

      if (unlock.requiredObjectId) {
        const st = this.objectStates[unlock.requiredObjectId];
        if (!st || (st.interactCount || 0) < 1) {
          reasons.push('선행 기연 발견 필요');
        }
      }

      return {
        unlocked: reasons.length === 0,
        reasons
      };
    }

    checkRegionUnlock(character, region) {
      if (!region) return { unlocked: false, reasons: ['알 수 없는 지역'] };
      return this.checkUnlockRule(character, region.unlock);
    }

    checkZoneUnlock(character, zone, region = null) {
      if (!zone) return { unlocked: false, reasons: ['알 수 없는 장소'] };
      const regCheck = region ? this.checkRegionUnlock(character, region) : { unlocked: true, reasons: [] };
      const zoneCheck = this.checkUnlockRule(character, zone.unlock);
      const reasons = Array.from(new Set([...regCheck.reasons, ...zoneCheck.reasons]));
      return {
        unlocked: reasons.length === 0,
        reasons
      };
    }

    // ---------- Region / Zone Navigation ----------

    selectRegion(regionId) {
      const region = this.dataLoader.getExplorationRegion(regionId);
      if (!region) return false;
      this.currentRegionId = region.id;
      return true;
    }

    enterZone(character, zoneId) {
      if (!character || !character.isAlive) {
        return { ok: false, error: '영면한 수행자는 탐험에 나설 수 없습니다.' };
      }

      if (character.isIncapacitated()) {
        return {
          ok: false,
          error: '기혈(HP)이 고갈되어 탐험할 수 없습니다. 수련 탭의 조식 휴양으로 기혈을 회복하세요.'
        };
      }

      const found = this.dataLoader.getExplorationZoneWithRegion(zoneId);
      if (!found) {
        return { ok: false, error: '존재하지 않는 탐험 장소입니다.' };
      }

      const unlock = this.checkZoneUnlock(character, found.zone, found.region);
      if (!unlock.unlocked) {
        return { ok: false, error: `입장 조건 미충족: ${unlock.reasons.join(', ')}` };
      }

      const isSameZone = this.currentZoneId === found.zone.id;
      this.currentRegionId = found.region.id;
      this.currentZoneId = found.zone.id;
      this.viewMode = 'field';

      const bounds = found.zone.bounds || { minX: 56, maxX: (found.zone.zoneWidth || 540) - 56 };
      if (isSameZone && typeof this.player.worldX === 'number') {
        // Restore saved player position within bounds (Rule A)
        this.player.worldX = Math.max(bounds.minX, Math.min(bounds.maxX, this.player.worldX));
        this.player.facing = this.player.facing === -1 ? -1 : 1;
      } else {
        this.player.worldX = typeof found.zone.spawnX === 'number' ? found.zone.spawnX : bounds.minX + 60;
        this.player.facing = 1;
      }

      const firstVisit = !this.visitedZones.includes(found.zone.id);
      if (firstVisit) {
        this.visitedZones.push(found.zone.id);
      }

      this.isMoving = false;
      this.nearbyObjectId = this._findNearbyObjectId(found.zone);

      return {
        ok: true,
        region: found.region,
        zone: found.zone,
        firstVisit
      };
    }

    exitToMap() {
      this.viewMode = 'map';
      this.isMoving = false;
      this.nearbyObjectId = null;
    }

    // ---------- Bounded Horizontal Movement (0 In-Game Days) ----------

    updateMovement(dir, dt) {
      if (this.viewMode !== 'field') {
        this.isMoving = false;
        return { moved: false, nearbyChanged: false, nearbyObject: null };
      }

      const zone = this.getCurrentZone();
      if (!zone) {
        this.isMoving = false;
        return { moved: false, nearbyChanged: false, nearbyObject: null };
      }

      const cfg = this.getMovementConfig();
      const bounds = zone.bounds || { minX: 56, maxX: (zone.zoneWidth || 540) - 56 };
      const prevX = this.player.worldX;

      if (dir !== 0) {
        const sign = dir > 0 ? 1 : -1;
        this.player.facing = sign;
        const nextX = Math.max(bounds.minX, Math.min(bounds.maxX, prevX + sign * cfg.speedPxPerSec * dt));
        this.player.worldX = nextX;
        this.isMoving = Math.abs(nextX - prevX) > 0.01;
      } else {
        this.isMoving = false;
      }

      const nextNearbyId = this._findNearbyObjectId(zone);
      const nearbyChanged = nextNearbyId !== this.nearbyObjectId;
      this.nearbyObjectId = nextNearbyId;

      return {
        moved: Math.abs(this.player.worldX - prevX) > 0.01,
        nearbyChanged,
        nearbyObject: this.getNearbyObject()
      };
    }

    _findNearbyObjectId(zone) {
      if (!zone || !Array.isArray(zone.objects)) return null;
      const radius = this.getMovementConfig().interactRadius || 24;
      let closestId = null;
      let closestDist = Infinity;

      for (let i = 0; i < zone.objects.length; i += 1) {
        const obj = zone.objects[i];
        const dist = Math.abs(this.player.worldX - obj.x);
        if (dist <= radius && dist < closestDist) {
          closestDist = dist;
          closestId = obj.id;
        }
      }
      return closestId;
    }

    getNearbyObject() {
      const zone = this.getCurrentZone();
      if (!zone || !this.nearbyObjectId) return null;
      return (zone.objects || []).find((o) => o.id === this.nearbyObjectId) || null;
    }

    // ---------- Object State & Atomic Deduplicated Interaction (Rules B, C, D) ----------

    getObjectStatus(obj, currentTotalDays) {
      if (!obj) return { available: false, statusText: '없음', remainingCooldownDays: 0 };
      const st = this.objectStates[obj.id];

      if (obj.oneTime && st && st.depleted) {
        return {
          available: false,
          depleted: true,
          statusText: '획득/조사 완료',
          remainingCooldownDays: 0
        };
      }

      if (!obj.oneTime && obj.cooldownDays > 0 && st && typeof st.lastInteractedDay === 'number') {
        const elapsed = currentTotalDays - st.lastInteractedDay;
        if (elapsed < obj.cooldownDays) {
          const remaining = Math.max(1, obj.cooldownDays - elapsed);
          return {
            available: false,
            depleted: false,
            statusText: `재생성 대기 (${remaining}일 남음)`,
            remainingCooldownDays: remaining
          };
        }
      }

      return {
        available: true,
        depleted: false,
        statusText: '상호작용 가능',
        remainingCooldownDays: 0
      };
    }

    /**
     * Single atomic interaction path:
     * 1) Validates alive, not incapacitated, zone, proximity, object availability, and SP.
     * 2) Computes effective time cost against remaining lifespan.
     * 3) Updates objectStates BEFORE returning so duplicate rewards are impossible.
     * 4) Applies rewards or non-lethal exploration injury (HP=0 -> incapacitated, NOT permanent death).
     */
    interactWithObject(character, objectId, currentTotalDays) {
      if (!character || !character.isAlive) {
        return { ok: false, error: '영면한 수행자는 상호작용할 수 없습니다.' };
      }

      if (character.isIncapacitated()) {
        return {
          ok: false,
          error: '기혈(HP)이 0이어서 탐험 행동을 할 수 없습니다. 수련처에서 조식 휴양으로 회복하세요.'
        };
      }

      if (this.viewMode !== 'field') {
        return { ok: false, error: '탐험 현장에 진입한 상태에서만 상호작용할 수 있습니다.' };
      }

      const zone = this.getCurrentZone();
      if (!zone) {
        return { ok: false, error: '현재 탐험 장소 정보를 찾을 수 없습니다.' };
      }

      const obj = (zone.objects || []).find((o) => o.id === objectId);
      if (!obj) {
        return { ok: false, error: '해당 오브젝트를 찾을 수 없습니다.' };
      }

      // Proximity check
      const radius = this.getMovementConfig().interactRadius || 24;
      if (Math.abs(this.player.worldX - obj.x) > radius + 2) {
        return { ok: false, error: `'${obj.name}'에 더 가까이 이동해야 상호작용할 수 있습니다.` };
      }

      // Rule B: Verify availability BEFORE granting any reward
      const status = this.getObjectStatus(obj, currentTotalDays);
      if (!status.available) {
        return { ok: false, error: `'${obj.name}': ${status.statusText}` };
      }

      // Check SP requirement (never negative)
      const spCost = Math.max(0, Math.floor(Number(obj.spCost) || 0));
      if (spCost > 0 && character.sp < spCost) {
        return {
          ok: false,
          error: `체력(SP)이 부족합니다 (필요 ${spCost}, 현재 ${Math.floor(character.sp)}). 조식 휴양으로 회복하세요.`
        };
      }

      // Rule D: Determine exact effective days against remaining lifespan
      const requestedTimeCost = Math.max(0, Math.floor(Number(obj.timeCostDays) || 0));
      const remainingLifespanDays = character.getRemainingLifespanDays();
      const effectiveDays = requestedTimeCost > 0 ? Math.min(requestedTimeCost, remainingLifespanDays) : 0;
      const willDieOfLifespan = requestedTimeCost > 0 && remainingLifespanDays <= requestedTimeCost;

      // Consume SP
      const consumed = character.consumeVitals({ sp: spCost });

      // Atomically mark object state BEFORE applying rewards (prevents duplicate rewards on any path)
      const prevState = this.objectStates[obj.id] || { interactCount: 0 };
      this.objectStates[obj.id] = {
        lastInteractedDay: currentTotalDays + effectiveDays,
        depleted: Boolean(obj.oneTime),
        interactCount: (prevState.interactCount || 0) + 1
      };
      this.totalInteractions += 1;

      const outcome = {
        ok: true,
        zone,
        object: obj,
        timeCostDays: effectiveDays,
        requestedTimeCost,
        willDieOfLifespan,
        spConsumed: consumed.spConsumed,
        qiGained: 0,
        stonesGained: 0,
        itemGained: null,
        statGains: null,
        injuryTaken: 0,
        incapacitated: false,
        victory: true,
        isMilestone: obj.type === 'ruin' || obj.type === 'chest'
      };

      // If lifespan runs out during the action, do NOT grant completion rewards
      if (willDieOfLifespan) {
        return outcome;
      }

      // Handle monster encounter separately (Rule C: HP 0 = incapacitated, NOT permanent death)
      if (obj.type === 'monster') {
        const statSum = character.stats.strength + character.stats.constitution + character.stats.qiPower;
        const recRealm = typeof obj.recommendedRealmIndex === 'number' ? obj.recommendedRealmIndex : 0;
        const recSum = typeof obj.recommendedStatSum === 'number' ? obj.recommendedStatSum : 30;
        const hasStrength = character.realmIndex > recRealm || (character.realmIndex === recRealm && statSum >= recSum);

        if (hasStrength) {
          // Overcame the beast with minor scratch at most
          const minorScratch = Math.max(0, Math.round((obj.injuryDamage || 40) * 0.12));
          if (minorScratch > 0 && character.hp > minorScratch) {
            const inj = character.applyExplorationInjury(minorScratch);
            outcome.injuryTaken = inj.damageTaken;
          }
          this._grantRewards(character, obj.rewards, outcome);
          outcome.victory = true;
          outcome.isMilestone = true;
        } else {
          // Insufficient strength -> take serious non-lethal injury (may drop HP to 0 -> incapacitated!)
          const inj = character.applyExplorationInjury(obj.injuryDamage || 60);
          outcome.injuryTaken = inj.damageTaken;
          outcome.incapacitated = inj.incapacitated;
          outcome.victory = false;
          outcome.isMilestone = inj.incapacitated;
        }
        return outcome;
      }

      // Standard herb / chest / ruin rewards
      this._grantRewards(character, obj.rewards, outcome);
      return outcome;
    }

    _grantRewards(character, rewards, outcome) {
      if (!rewards) return;

      if (rewards.qi && rewards.qi > 0) {
        const reqQi = character.getRequiredQi(this.dataLoader);
        const maxCap = Math.round(reqQi * 1.15);
        const prevQi = Math.floor(character.qi);
        const nextQi = Math.min(maxCap, prevQi + Math.round(rewards.qi));
        character.qi = nextQi;
        outcome.qiGained = Math.max(0, nextQi - prevQi);
      }

      if (rewards.spiritStones && rewards.spiritStones > 0) {
        const add = Math.round(rewards.spiritStones);
        character.spiritStones += add;
        character.resources.spiritStones = character.spiritStones;
        outcome.stonesGained = add;
      }

      if (rewards.item) {
        character.addItem(rewards.item);
        outcome.itemGained = { ...rewards.item };
      }

      if (rewards.statBonus) {
        character.applyStatBonuses(rewards.statBonus);
        outcome.statGains = { ...rewards.statBonus };
        outcome.isMilestone = true;
      }
    }

    // ---------- Rule A: Serialization & Safe Map Restore ----------

    serialize() {
      const clonedObjects = {};
      Object.keys(this.objectStates).forEach((id) => {
        clonedObjects[id] = { ...this.objectStates[id] };
      });
      return {
        currentRegionId: this.currentRegionId,
        currentZoneId: this.currentZoneId,
        viewMode: 'map', // Always persist safe 'map' entry mode on reload
        player: {
          worldX: Math.round(this.player.worldX),
          facing: this.player.facing === -1 ? -1 : 1
        },
        visitedZones: this.visitedZones.slice(),
        objectStates: clonedObjects,
        totalInteractions: this.totalInteractions
      };
    }

    deserialize(raw) {
      this.reset();
      if (!raw || typeof raw !== 'object') return;

      if (raw.currentRegionId && this.dataLoader.getExplorationRegion(raw.currentRegionId)) {
        this.currentRegionId = raw.currentRegionId;
      }

      if (raw.currentZoneId && this.dataLoader.getExplorationZone(raw.currentZoneId)) {
        this.currentZoneId = raw.currentZoneId;
      }

      // Always restore viewMode safely to 'map' (Rule A)
      this.viewMode = 'map';

      if (raw.player && typeof raw.player === 'object') {
        if (typeof raw.player.worldX === 'number' && Number.isFinite(raw.player.worldX)) {
          this.player.worldX = raw.player.worldX;
        }
        this.player.facing = raw.player.facing === -1 ? -1 : 1;
      }

      if (Array.isArray(raw.visitedZones)) {
        this.visitedZones = Array.from(new Set(raw.visitedZones.filter((z) => typeof z === 'string')));
      }

      if (raw.objectStates && typeof raw.objectStates === 'object') {
        Object.keys(raw.objectStates).forEach((id) => {
          const st = raw.objectStates[id];
          if (st && typeof st === 'object') {
            this.objectStates[id] = {
              lastInteractedDay:
                typeof st.lastInteractedDay === 'number' ? Math.floor(st.lastInteractedDay) : null,
              depleted: Boolean(st.depleted),
              interactCount: Math.max(0, Math.floor(Number(st.interactCount) || 0))
            };
          }
        });
      }

      this.totalInteractions = Math.max(0, Math.floor(Number(raw.totalInteractions) || 0));
    }
  }

  IC.ExplorationManager = ExplorationManager;
})(window);
