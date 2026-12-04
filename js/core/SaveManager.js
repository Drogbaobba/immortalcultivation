/**
 * SaveManager: handles LocalStorage persistence (v0.2.0), safe v0.1.0 -> v0.2.0 migration
 * with pre-migration backup & post-migration integrity validation, life-record archiving,
 * and JSON backup/restore compatibility across versions.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const SAVE_KEY = 'immortal_cultivation_save_v1';
  const BACKUP_V01_KEY = 'immortal_cultivation_save_backup_v0_1_0';
  const ARCHIVE_KEY = 'immortal_cultivation_life_records_v1';
  // Storage schema version (distinct from game release version e.g. v0.2.1):
  // stays at '0.2.0' for backward-compatible additive fields so existing v0.2.0 saves need no forced migration.
  const SAVE_VERSION = '0.2.0';

  class SaveManager {
    constructor() {
      this.saveKey = SAVE_KEY;
      this.backupV01Key = BACKUP_V01_KEY;
      this.archiveKey = ARCHIVE_KEY;
      this.saveVersion = SAVE_VERSION;
    }

    hasSave() {
      try {
        return Boolean(global.localStorage.getItem(this.saveKey));
      } catch (err) {
        return false;
      }
    }

    save(payload) {
      try {
        const envelope = {
          version: SAVE_VERSION,
          savedAt: new Date().toISOString(),
          data: payload
        };
        global.localStorage.setItem(this.saveKey, JSON.stringify(envelope));
        return { ok: true, savedAt: envelope.savedAt, version: SAVE_VERSION };
      } catch (err) {
        console.error('[SaveManager] Save failed:', err);
        return { ok: false, error: '저장 공간에 기록할 수 없습니다.' };
      }
    }

    /**
     * Read raw save preview without mutating LocalStorage (used on Title Screen).
     */
    load() {
      try {
        const raw = global.localStorage.getItem(this.saveKey);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.data || !parsed.data.character) {
          return null;
        }
        return parsed;
      } catch (err) {
        console.error('[SaveManager] Load failed:', err);
        return null;
      }
    }

    /**
     * Load save data and safely migrate v0.1.0 -> v0.2.0 if needed.
     * - Backs up raw 0.1.0 JSON before converting
     * - Converts a deep clone (never mutates original in-place)
     * - Validates all preserved fields before persisting
     * - Preserves original unmodified data if migration fails
     */
    loadAndMigrate(dataLoader) {
      let raw;
      try {
        raw = global.localStorage.getItem(this.saveKey);
      } catch (err) {
        return { ok: false, error: '브라우저 저장소에 접근할 수 없습니다.' };
      }

      if (!raw) {
        return { ok: false, error: '불러올 저장 데이터가 없습니다.' };
      }

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        return { ok: false, error: '저장 데이터가 손상되어 불러올 수 없습니다.' };
      }

      if (!parsed || !parsed.data || !parsed.data.character) {
        return { ok: false, error: '올바른 선도록 저장 형식이 아닙니다.' };
      }

      if (parsed.version === SAVE_VERSION) {
        return { ok: true, envelope: parsed, migrated: false };
      }

      // Backup unmodified v0.1.0 data before migration
      try {
        global.localStorage.setItem(this.backupV01Key, raw);
      } catch (err) {
        return {
          ok: false,
          error: '기존 0.1.0 저장 데이터 백업에 실패하여 마이그레이션을 중단했습니다. 기존 데이터는 보존되었습니다.'
        };
      }

      const result = this._migrateEnvelopeClone(parsed, dataLoader);
      if (!result.ok) {
        return {
          ok: false,
          error: `${result.error} 기존 저장 데이터는 손상 없이 보존되었습니다.`
        };
      }

      try {
        global.localStorage.setItem(this.saveKey, JSON.stringify(result.envelope));
      } catch (err) {
        return {
          ok: false,
          error: '변환된 저장 데이터 기록에 실패했습니다. 기존 저장 데이터는 보존되었습니다.'
        };
      }

      return {
        ok: true,
        envelope: result.envelope,
        migrated: true,
        fromVersion: parsed.version || '0.1.0'
      };
    }

    _migrateEnvelopeClone(originalEnvelope, dataLoader) {
      try {
        const clone = JSON.parse(JSON.stringify(originalEnvelope));
        const ch = clone.data.character;

        // Normalize location
        const defaultLoc = dataLoader ? dataLoader.getLocation('qingyun_hut') : { id: 'qingyun_hut', name: '청운산 초가집 · 수련처' };
        ch.locationId = ch.locationId || defaultLoc.id;
        ch.location = ch.location || defaultLoc.name;

        // Preserve resources & items slot
        const stones = typeof ch.spiritStones === 'number' ? ch.spiritStones : 10;
        ch.spiritStones = stones;
        ch.resources = { ...(ch.resources || {}), spiritStones: stones };
        ch.items = Array.isArray(ch.items) ? ch.items : [];

        // Normalize techniques without touching any existing stats/qi/records
        if (!ch.techniques || !Array.isArray(ch.techniques.internals) || !ch.techniques.internals.length) {
          const internals = [{ id: 'qingyun_breath', level: 0, exp: 0 }];
          if (dataLoader && ch.root && ch.root.elementId) {
            const elemInternal = dataLoader.getInternalByElement(ch.root.elementId);
            if (elemInternal && elemInternal.id !== 'qingyun_breath') {
              internals.push({ id: elemInternal.id, level: 0, exp: 0 });
            }
          }
          ch.techniques = {
            internals,
            martials: [
              { id: 'qingyun_sword', level: 0, exp: 0 },
              { id: 'iron_palm', level: 0, exp: 0 }
            ],
            activeInternalId: 'qingyun_breath',
            activeMartialId: 'qingyun_sword'
          };
        }

        // Preserve & extend trainingProgress
        const tp = ch.trainingProgress || {};
        ch.trainingProgress = {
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

        // Preserve death & archive metadata
        ch.isAlive = ch.isAlive !== false;
        ch.deathReason = ch.deathReason || null;
        ch.archived = Boolean(ch.archived);

        // Preserve phase & deathSummary if dead
        clone.data.phase = ch.isAlive ? (clone.data.phase || 'playing') : 'dead';
        if (clone.data.deathSummary) {
          clone.data.deathSummary = { ...clone.data.deathSummary };
        }

        // Ensure integer Qi matching v0.1 floor value
        ch.qi = Math.max(0, Math.floor(Number(ch.qi) || 0));

        // Add cultivationState defaults
        const validPeriods = dataLoader ? dataLoader.getPeriodOptions().map((p) => p.days) : [10, 30, 100, 360];
        const prevPeriod = clone.data.cultivationState && clone.data.cultivationState.selectedPeriodDays;
        clone.data.cultivationState = {
          selectedPeriodDays: validPeriods.includes(prevPeriod) ? prevPeriod : 10,
          autoMeditate:
            clone.data.cultivationState && typeof clone.data.cultivationState.autoMeditate === 'boolean'
              ? clone.data.cultivationState.autoMeditate
              : true
        };

        // Preserve optional explorationState safely (always normalize viewMode to 'map' on load)
        if (clone.data.explorationState && typeof clone.data.explorationState === 'object') {
          clone.data.explorationState = {
            ...clone.data.explorationState,
            viewMode: 'map'
          };
        }

        clone.version = SAVE_VERSION;
        clone.migratedFrom = originalEnvelope.version || '0.1.0';
        clone.migratedAt = new Date().toISOString();

        const check = this.validateMigratedSave(originalEnvelope, clone);
        if (!check.ok) {
          return { ok: false, error: check.error };
        }

        return { ok: true, envelope: clone };
      } catch (err) {
        console.error('[SaveManager] Migration error:', err);
        return { ok: false, error: '저장 데이터 변환 중 예외가 발생했습니다.' };
      }
    }

    validateMigratedSave(original, migrated) {
      const origCh = original && original.data ? original.data.character : null;
      const migCh = migrated && migrated.data ? migrated.data.character : null;
      if (!origCh || !migCh) {
        return { ok: false, error: '캐릭터 데이터가 누락되었습니다.' };
      }

      if (origCh.name !== migCh.name) {
        return { ok: false, error: '캐릭터 이름 불일치.' };
      }

      const statKeys = IC.Character ? IC.Character.STAT_KEYS : Object.keys(origCh.stats || {});
      for (let i = 0; i < statKeys.length; i += 1) {
        const key = statKeys[i];
        if (Number(origCh.stats && origCh.stats[key]) !== Number(migCh.stats && migCh.stats[key])) {
          return { ok: false, error: `능력치(${key}) 보존 검증 실패.` };
        }
      }

      const exactFields = ['realmIndex', 'realmStar', 'ageYears', 'lifespan'];
      for (let i = 0; i < exactFields.length; i += 1) {
        const f = exactFields[i];
        if (origCh[f] !== migCh[f]) {
          return { ok: false, error: `필수 필드(${f}) 보존 검증 실패.` };
        }
      }

      if (Math.floor(Number(origCh.qi) || 0) !== Math.floor(Number(migCh.qi) || 0)) {
        return { ok: false, error: '영기 값 보존 검증 실패.' };
      }

      if (Boolean(origCh.isAlive !== false) !== Boolean(migCh.isAlive !== false)) {
        return { ok: false, error: '생존/사망 상태 보존 검증 실패.' };
      }

      const origRecords = Array.isArray(origCh.records) ? origCh.records : [];
      const migRecords = Array.isArray(migCh.records) ? migCh.records : [];
      if (origRecords.length !== migRecords.length) {
        return { ok: false, error: '인생 기록 건수 보존 검증 실패.' };
      }
      if (origRecords.length > 0 && origRecords[0].text !== migRecords[0].text) {
        return { ok: false, error: '최신 인생 기록 내용 보존 검증 실패.' };
      }

      if (!migCh.techniques || !migCh.techniques.activeInternalId || !migCh.techniques.activeMartialId) {
        return { ok: false, error: '심법·무공 구조 초기화 검증 실패.' };
      }

      return { ok: true };
    }

    hasV01Backup() {
      try {
        return Boolean(global.localStorage.getItem(this.backupV01Key));
      } catch (err) {
        return false;
      }
    }

    clearSave() {
      try {
        global.localStorage.removeItem(this.saveKey);
        return true;
      } catch (err) {
        return false;
      }
    }

    getLifeRecords() {
      try {
        const raw = global.localStorage.getItem(this.archiveKey);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (err) {
        return [];
      }
    }

    hasLifeRecord(summaryOrId) {
      const list = this.getLifeRecords();
      if (!summaryOrId) return false;
      const targetId = typeof summaryOrId === 'string' ? summaryOrId : summaryOrId.id;
      return list.some((item) => {
        if (targetId && item.id) {
          return item.id === targetId;
        }
        if (typeof summaryOrId === 'object' && !item.id) {
          return (
            item.name === summaryOrId.name &&
            item.finalDate === summaryOrId.finalDate &&
            item.ageYears === summaryOrId.ageYears
          );
        }
        return false;
      });
    }

    addLifeRecord(summary) {
      try {
        if (!summary) return false;
        if (this.hasLifeRecord(summary)) {
          return true;
        }
        const list = this.getLifeRecords();
        list.unshift({
          ...summary,
          archivedAt: new Date().toISOString()
        });
        const trimmed = list.slice(0, 30);
        global.localStorage.setItem(this.archiveKey, JSON.stringify(trimmed));
        return true;
      } catch (err) {
        console.error('[SaveManager] Failed to archive life record:', err);
        return false;
      }
    }

    exportToJson() {
      const current = this.load();
      const archives = this.getLifeRecords();
      return JSON.stringify(
        {
          app: 'ImmortalCultivation',
          version: SAVE_VERSION,
          exportedAt: new Date().toISOString(),
          currentSave: current,
          lifeRecords: archives
        },
        null,
        2
      );
    }

    importFromJson(jsonText, dataLoader = null) {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || parsed.app !== 'ImmortalCultivation') {
          return { ok: false, error: '선도록 백업 파일 형식이 아닙니다.' };
        }

        if (parsed.currentSave && parsed.currentSave.data && parsed.currentSave.data.character) {
          let toStore = parsed.currentSave;
          if (toStore.version !== SAVE_VERSION) {
            const migrated = this._migrateEnvelopeClone(toStore, dataLoader);
            if (!migrated.ok) {
              return { ok: false, error: `백업 파일 마이그레이션 실패: ${migrated.error}` };
            }
            toStore = migrated.envelope;
          }
          global.localStorage.setItem(this.saveKey, JSON.stringify(toStore));
        }

        if (Array.isArray(parsed.lifeRecords)) {
          const deduped = [];
          const seenIds = new Set();
          const seenLegacy = new Set();
          parsed.lifeRecords.forEach((item) => {
            if (!item || typeof item !== 'object') return;
            if (item.id) {
              if (seenIds.has(item.id)) return;
              seenIds.add(item.id);
            } else {
              const key = `${item.name}|${item.finalDate}|${item.ageYears}`;
              if (seenLegacy.has(key)) return;
              seenLegacy.add(key);
            }
            deduped.push({
              ...item,
              highlights: Array.isArray(item.highlights) ? item.highlights.map((h) => ({ ...h })) : [],
              records: Array.isArray(item.records) ? item.records.map((r) => ({ ...r })) : undefined
            });
          });
          global.localStorage.setItem(this.archiveKey, JSON.stringify(deduped.slice(0, 30)));
        }

        return { ok: true };
      } catch (err) {
        return { ok: false, error: '손상되었거나 올바르지 않은 JSON 파일입니다.' };
      }
    }
  }

  SaveManager.SAVE_VERSION = SAVE_VERSION;
  SaveManager.BACKUP_V01_KEY = BACKUP_V01_KEY;

  IC.SaveManager = SaveManager;
})(window);
