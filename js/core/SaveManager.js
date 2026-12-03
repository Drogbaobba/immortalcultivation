/**
 * SaveManager: handles LocalStorage persistence, life-record archiving, and JSON backup/restore.
 */
(function (global) {
  'use strict';

  const IC = (global.IC = global.IC || {});

  const SAVE_KEY = 'immortal_cultivation_save_v1';
  const ARCHIVE_KEY = 'immortal_cultivation_life_records_v1';
  const SAVE_VERSION = '0.1.0';

  class SaveManager {
    constructor() {
      this.saveKey = SAVE_KEY;
      this.archiveKey = ARCHIVE_KEY;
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
        return { ok: true, savedAt: envelope.savedAt };
      } catch (err) {
        console.error('[SaveManager] Save failed:', err);
        return { ok: false, error: '저장 공간에 기록할 수 없습니다.' };
      }
    }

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

    addLifeRecord(summary) {
      try {
        const list = this.getLifeRecords();
        list.unshift({
          ...summary,
          archivedAt: new Date().toISOString()
        });
        // Keep up to 30 historical lives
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

    importFromJson(jsonText) {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || parsed.app !== 'ImmortalCultivation') {
          return { ok: false, error: '선도록 백업 파일 형식이 아닙니다.' };
        }
        if (parsed.currentSave && parsed.currentSave.data && parsed.currentSave.data.character) {
          global.localStorage.setItem(this.saveKey, JSON.stringify(parsed.currentSave));
        }
        if (Array.isArray(parsed.lifeRecords)) {
          global.localStorage.setItem(this.archiveKey, JSON.stringify(parsed.lifeRecords.slice(0, 30)));
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: '손상되었거나 올바르지 않은 JSON 파일입니다.' };
      }
    }
  }

  IC.SaveManager = SaveManager;
})(window);
