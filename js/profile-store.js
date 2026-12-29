/* =========================================================================
 * 資料模組：本機角色紀錄（localStorage）
 * 儲存 key：jx3combo:profile:v1
 * 依賴：無。掛載 window.ProfileStore，供 js/app-flow.js 使用。
 * ========================================================================= */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'jx3combo:profile:v1';
  const SCHEMA_VERSION = 1;

  function getStorage() {
    try {
      const storage = root.localStorage;
      if (!storage) return null;
      const probe = '__jx3combo_probe__';
      storage.setItem(probe, '1');
      storage.removeItem(probe);
      return storage;
    } catch (e) {
      return null;
    }
  }

  function validSectSet(validSectIds) {
    return new Set(Array.isArray(validSectIds) ? validSectIds : []);
  }

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function normalizeProfile(raw, validSectIds) {
    if (!isPlainObject(raw)) return null;
    if (raw.schemaVersion !== SCHEMA_VERSION) return null;
    const valid = validSectSet(validSectIds);
    if (typeof raw.sectId !== 'string' || !valid.has(raw.sectId)) return null;
    const createdAt = (typeof raw.createdAt === 'string' && raw.createdAt) ? raw.createdAt : new Date().toISOString();
    const updatedAt = (typeof raw.updatedAt === 'string' && raw.updatedAt) ? raw.updatedAt : createdAt;
    const progression = isPlainObject(raw.progression) ? raw.progression : {};
    return {
      schemaVersion: SCHEMA_VERSION,
      sectId: raw.sectId,
      createdAt,
      updatedAt,
      progression
    };
  }

  /* 回傳 { ok, status: 'ok'|'missing'|'invalid'|'unavailable', profile, error } */
  function loadProfile(validSectIds) {
    const storage = getStorage();
    if (!storage) {
      return { ok: false, status: 'unavailable', profile: null, error: '本機儲存不可用' };
    }
    let rawText = null;
    try {
      rawText = storage.getItem(STORAGE_KEY);
    } catch (e) {
      return { ok: false, status: 'unavailable', profile: null, error: '無法讀取本機儲存' };
    }
    if (!rawText) {
      return { ok: false, status: 'missing', profile: null, error: '' };
    }
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      return { ok: false, status: 'invalid', profile: null, error: '角色紀錄不是有效的 JSON' };
    }
    const profile = normalizeProfile(parsed, validSectIds);
    if (!profile) {
      return { ok: false, status: 'invalid', profile: null, error: '角色紀錄格式無效或門派不存在' };
    }
    return { ok: true, status: 'ok', profile, error: '' };
  }

  function createProfile(sectId, validSectIds, now = new Date()) {
    if (!validSectSet(validSectIds).has(sectId)) {
      return { ok: false, profile: null, error: '請選擇有效的門派' };
    }
    const iso = now.toISOString();
    return {
      ok: true,
      profile: {
        schemaVersion: SCHEMA_VERSION,
        sectId,
        createdAt: iso,
        updatedAt: iso,
        progression: {}
      },
      error: ''
    };
  }

  /* 寫入成功回傳 { ok:true, profile }；儲存不可用時回傳 { ok:false, reason:'unavailable' } */
  function saveProfile(profile, validSectIds) {
    const normalized = normalizeProfile(profile, validSectIds);
    if (!normalized) return { ok: false, reason: 'invalid', profile: null, error: '角色紀錄格式無效' };
    normalized.updatedAt = new Date().toISOString();
    const storage = getStorage();
    if (!storage) return { ok: false, reason: 'unavailable', profile: normalized, error: '本機儲存不可用' };
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      return { ok: true, reason: '', profile: normalized, error: '' };
    } catch (e) {
      return { ok: false, reason: 'unavailable', profile: normalized, error: '無法寫入本機儲存，可能已滿或遭瀏覽器封鎖' };
    }
  }

  function clearProfile() {
    const storage = getStorage();
    if (!storage) return false;
    try {
      storage.removeItem(STORAGE_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  root.ProfileStore = {
    STORAGE_KEY,
    SCHEMA_VERSION,
    loadProfile,
    createProfile,
    saveProfile,
    clearProfile
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ProfileStore;
})(typeof window !== 'undefined' ? window : globalThis);
