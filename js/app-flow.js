/* =========================================================================
 * 流程模組：登入首頁、選門派、大廳、角色紀錄與關卡目錄的 UI 串接
 * 依賴：data/elements-sects.js（SECTS/ELEMENTS/getSectBaseStats）、
 *       js/audio.js（playSwapSound，執行期）、js/profile-store.js、
 *       js/dungeon-catalog.js（JX3Dungeons，執行期）、
 *       js/game-state.js 的 state（本檔載入期即會讀取 state.selectedSectId，
 *       因此必須排在 js/game-state.js 之後）、
 *       js/hud.js 的 showToast、js/audio.js 的 playSwapSound（皆執行期）、
 *       index.html 內聯的 startBattleWith / resetBattleState。
 * ========================================================================= */
(function (root) {
  'use strict';

  const DOC = root.document;
  const SECT_IDS = () => SECTS.map(s => s.id);

  let activeProfile = null;
  let overwriteConfirmed = false;
  let pendingOldSectId = null;
  let catalogLoading = false;
  let catalogPromise = null;

  function $(id) { return DOC.getElementById(id); }
  function toast(msg) {
    if (typeof root.showToast === 'function') root.showToast(msg);
  }
  function swapSound() {
    if (typeof root.playSwapSound === 'function') root.playSwapSound();
  }
  function getSect(id) {
    return SECTS.find(s => s.id === id) || null;
  }
  function themeLabel(id) {
    const found = root.DungeonSchema?.BG_THEMES.find(t => t.id === id);
    return found ? found.name : '自訂背景';
  }

  const SCREEN_IDS = {
    landing: 'landing-screen',
    sect: 'sect-screen',
    lobby: 'lobby-screen',
    battle: 'battle-screen'
  };

  function showAppScreen(name) {
    Object.keys(SCREEN_IDS).forEach(key => {
      const el = $(SCREEN_IDS[key]);
      if (el) el.classList.toggle('hidden', key !== name);
    });
  }

  function showLanding() {
    state.screen = 'landing';
    renderLandingActions();
    showAppScreen('landing');
  }

  function getActiveProfile() {
    return activeProfile;
  }

  /* ---------------------------------------------------------------------
   * 角色紀錄解析
   * --------------------------------------------------------------------- */
  function resolveExistingProfile() {
    const result = root.ProfileStore.loadProfile(SECT_IDS());
    if (result.ok) return { profile: result.profile, status: 'ok', memoryOnly: false };
    if (result.status === 'unavailable' && activeProfile) {
      return { profile: activeProfile, status: 'ok', memoryOnly: true };
    }
    return { profile: null, status: result.status, memoryOnly: false };
  }

  /* 首頁按鈕依紀錄調整：無有效紀錄時只顯示「初入江湖」；有紀錄時「繼續闖蕩」在前（金色主按鈕）、「初入江湖」在後 */
  function renderLandingActions() {
    const newBtn = $('landing-new-btn');
    const continueBtn = $('landing-continue-btn');
    if (!newBtn || !continueBtn) return;
    let hasRecord = false;
    try {
      hasRecord = !!resolveExistingProfile().profile;
    } catch (e) {
      hasRecord = false;
    }
    continueBtn.classList.toggle('hidden', !hasRecord);
    continueBtn.classList.toggle('btn-gold', hasRecord);
    continueBtn.classList.toggle('btn-ink', !hasRecord);
    newBtn.classList.toggle('btn-gold', !hasRecord);
    newBtn.classList.toggle('btn-ink', hasRecord);
    const actions = newBtn.parentElement;
    if (actions) {
      actions.insertBefore(hasRecord ? continueBtn : newBtn, hasRecord ? newBtn : continueBtn);
    }
  }

  /* ---------------------------------------------------------------------
   * 登入首頁
   * --------------------------------------------------------------------- */
  function startNewGame() {
    const existing = resolveExistingProfile();
    if (existing.profile) {
      const sect = getSect(existing.profile.sectId);
      const desc = $('overwrite-desc');
      if (desc) {
        desc.textContent = `目前已有「${sect ? sect.name : existing.profile.sectId}」的角色紀錄。重新開始會取代這個角色的門派與未來修為紀錄。`;
      }
      overwriteConfirmed = false;
      pendingOldSectId = existing.profile.sectId;
      $('overwrite-modal')?.classList.add('open');
      return;
    }
    openSectSelect(false, noticeKeyForMissing(existing.status));
  }

  function continueGame() {
    const existing = resolveExistingProfile();
    if (existing.profile) {
      overwriteConfirmed = false;
      enterLobby(existing.profile);
      if (existing.memoryOnly) toast('本機儲存不可用，本次以暫存角色繼續');
      return;
    }
    openSectSelect(false, noticeKeyForMissing(existing.status));
  }

  function noticeKeyForMissing(status) {
    if (status === 'invalid') return 'invalid';
    if (status === 'unavailable') return 'unavailable';
    return 'no-record';
  }

  function cancelOverwrite() {
    overwriteConfirmed = false;
    $('overwrite-modal')?.classList.remove('open');
  }

  function confirmOverwrite() {
    overwriteConfirmed = true;
    $('overwrite-modal')?.classList.remove('open');
    openSectSelect(true, 'overwrite');
  }

  /* ---------------------------------------------------------------------
   * 選門派
   * --------------------------------------------------------------------- */
  function openSectSelect(isOverwrite, noticeKey) {
    overwriteConfirmed = !!isOverwrite;
    state.screen = 'sect';
    state.selectedSectId = SECTS[0]?.id || '';
    const notice = $('sect-notice');
    if (notice) {
      if (noticeKey === 'overwrite') {
        const oldSect = getSect(pendingOldSectId || activeProfile?.sectId);
        pendingOldSectId = null;
        notice.textContent = `將以新角色取代目前的「${oldSect ? oldSect.name : '既有'}」紀錄，請選擇新門派。`;
      } else if (noticeKey === 'invalid') {
        notice.textContent = '既有紀錄格式無效或門派不存在，請重新選擇門派（確認後將建立新紀錄並覆寫）。';
      } else if (noticeKey === 'unavailable') {
        notice.textContent = '本機儲存不可用，仍可選擇門派進行本次遊玩。';
      } else {
        notice.textContent = '尚未建立江湖紀錄，請先選擇門派。';
      }
      notice.classList.toggle('hidden', !noticeKey);
    }
    const confirmBtn = $('sect-confirm-btn');
    if (confirmBtn) confirmBtn.textContent = overwriteConfirmed ? '以此門派重新開始' : '以此門派踏入江湖';
    renderSectSelect();
    showAppScreen('sect');
  }

  function renderSectSelect() {
    const sect = getSect(state.selectedSectId) || SECTS[0];
    if (!sect) return;
    const grid = $('sect-grid');
    if (grid) {
      grid.innerHTML = '';
      SECTS.forEach(s => {
        const active = s.id === sect.id;
        const e = ELEMENTS[s.element];
        const btn = DOC.createElement('button');
        btn.type = 'button';
        btn.className = `sect-card rounded-xl p-2 border text-center transition-all ${active ? 'active' : ''}`;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        const badge = DOC.createElement('div');
        badge.className = 'sect-card-badge';
        badge.style.background = s.primaryColor;
        badge.style.borderColor = s.accentColor;
        badge.style.color = s.secondaryColor;
        badge.textContent = e.name;
        const name = DOC.createElement('div');
        name.className = 'sect-card-name font-serif-tc';
        name.textContent = s.name;
        const tag = DOC.createElement('div');
        tag.className = 'sect-card-tag';
        tag.textContent = s.tag;
        btn.append(badge, name, tag);
        btn.addEventListener('click', () => {
          state.selectedSectId = s.id;
          swapSound();
          renderSectSelect();
        });
        grid.appendChild(btn);
      });
    }

    const baseStatsEl = $('sect-base-stats');
    if (baseStatsEl) {
      const st = getSectBaseStats(sect.id);
      const srcTag = st.source === 'fallback' ? '（預設）' : st.source === 'partial' ? '（部分預設）' : '';
      baseStatsEl.textContent = `攻 ${st.baseAtk}・防 ${st.baseDef}・血 ${st.maxHp}・轉 ${st.moveTimeLimit.toFixed(1)}s${srcTag}`;
    }

    const detail = $('sect-detail');
    if (detail) {
      detail.innerHTML = `
        <div class="flex items-center gap-2 mb-2">
          <div class="w-9 h-9 rounded-lg border-2 flex items-center justify-center text-sm font-black shrink-0" style="background:${sect.primaryColor};border-color:${sect.accentColor};color:${sect.secondaryColor}">${sect.name[0]}</div>
          <div class="min-w-0">
            <div class="font-serif-tc text-base font-black text-[#f5ebd6]">${sect.name}（${ELEMENTS[sect.element].name}）<span class="ml-1.5 text-[10px] text-[#2dd4bf]">${sect.tag}</span></div>
            <div class="text-[10px] text-[#cbbfa6]/85">${sect.resourceDesc}</div>
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          ${sect.skills.map(sk => `
            <div class="bg-[#0e1117]/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-[10px] leading-relaxed">
              <span class="font-bold ${sk.type === '主動' ? 'text-[#f5d76e]' : 'text-[#86efac]'}">[${sk.type}] ${sk.name}</span>
              <span class="text-[#cbbfa6]/80">（${sk.cond}）</span>：${formatSkillDesc(sk)}
            </div>`).join('')}
        </div>`;
    }
  }

  function backToLanding() {
    overwriteConfirmed = false;
    showLanding();
  }

  function confirmSect() {
    const sect = getSect(state.selectedSectId);
    if (!sect) return toast('請選擇門派');
    const created = root.ProfileStore.createProfile(sect.id, SECT_IDS());
    if (!created.ok) return toast(created.error || '無法建立角色');
    const saved = root.ProfileStore.saveProfile(created.profile, SECT_IDS());
    activeProfile = saved.profile || created.profile;
    overwriteConfirmed = false;
    if (!saved.ok) {
      toast('本機儲存不可用，本次仍可遊玩，但重新整理後可能無法繼續');
    }
    enterLobby(activeProfile);
  }

  /* ---------------------------------------------------------------------
   * 大廳
   * --------------------------------------------------------------------- */
  function enterLobby(profile) {
    if (!profile || !getSect(profile.sectId)) return showLanding();
    activeProfile = profile;
    state.screen = 'lobby';
    state.selectedSectId = profile.sectId;
    state.player = null;
    state.phase = 'idle';
    state.isAnimating = false;
    showAppScreen('lobby');
    renderLobby();
    if (!catalogLoading) loadDungeons(false);
  }

  function logout() {
    if (state.screen !== 'lobby') return;
    state.player = null;
    state.phase = 'idle';
    state.isAnimating = false;
    showLanding();
  }

  function renderLobby() {
    const sect = activeProfile ? getSect(activeProfile.sectId) : null;
    if (!sect) return;
    const st = getSectBaseStats(sect.id);
    const summary = $('lobby-sect-summary');
    if (summary) {
      summary.innerHTML = `
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl border-2 flex items-center justify-center text-base font-black shrink-0" style="background:${sect.primaryColor};border-color:${sect.accentColor};color:${sect.secondaryColor}">${sect.name[0]}</div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-serif-tc text-base font-black text-[#f5ebd6]">${sect.name}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-black/40 border border-[#d4af37]/35 text-[#f5d76e]">${ELEMENTS[sect.element].name}・${sect.tag}</span>
            </div>
            <div class="text-[10px] text-[#cbbfa6]/85 mt-0.5">攻 ${st.baseAtk}・防 ${st.baseDef}・血 ${st.maxHp}・轉 ${st.moveTimeLimit.toFixed(1)}s</div>
          </div>
        </div>
        <div class="text-[10px] text-[#cbbfa6]/70 mt-1.5">目前門派已固定；如需更換門派，請登出後重新選擇「初入江湖」。</div>`;
    }

    const list = $('dungeon-list');
    const stateEl = $('lobby-dungeon-state');
    const retryBtn = $('dungeon-retry-btn');
    const startBtn = $('lobby-start-btn');
    if (!list) return;

    const catalog = root.JX3Dungeons ? root.JX3Dungeons.getState() : { status: 'error', entries: [], errors: [], fatalError: '關卡目錄模組未載入' };

    if (catalog.status === 'loading' || catalogLoading) {
      if (stateEl) { stateEl.textContent = '正在載入關卡資料…'; stateEl.className = 'lobby-load-note loading'; }
      list.innerHTML = '<div class="lobby-empty">正在讀取 data/dungeons/ 的關卡資料…</div>';
      retryBtn?.classList.add('hidden');
      setStartEnabled(false);
      return;
    }

    if (catalog.status !== 'ready' || !catalog.entries.length) {
      let msg = catalog.fatalError || '關卡載入失敗';
      if (location.protocol === 'file:' && !catalog.entries.length) {
        msg += '（若使用 file:// 仍無法載入，請確認 index.js 與關卡檔路徑是否正確）';
      }
      if (stateEl) { stateEl.textContent = '關卡載入失敗'; stateEl.className = 'lobby-load-note error'; }
      list.innerHTML = '';
      const box = DOC.createElement('div');
      box.className = 'lobby-error-box';
      const main = DOC.createElement('div');
      main.className = 'font-bold text-[#fca5a5] text-xs';
      main.textContent = msg;
      const detail = DOC.createElement('div');
      detail.className = 'text-[10px] text-[#cbbfa6]/80 mt-1 whitespace-pre-line';
      detail.textContent = catalog.errors.slice(0, 4).map(e => `${e.file || 'index.js'}${e.path ? ' → ' + e.path : ''}：${e.message}`).join('\n')
        + (catalog.errors.length > 4 ? `\n…另有 ${catalog.errors.length - 4} 項錯誤，請查看 console` : '');
      box.append(main, detail);
      list.appendChild(box);
      retryBtn?.classList.remove('hidden');
      setStartEnabled(false);
      return;
    }

    let selectedId = state.selectedDungeonId;
    if (!catalog.entries.some(e => e.data.id === selectedId)) {
      selectedId = catalog.entries[0].data.id;
      state.selectedDungeonId = selectedId;
    }
    if (stateEl) {
      stateEl.textContent = catalog.errors.length
        ? `已載入 ${catalog.entries.length} 個關卡（另有 ${catalog.errors.length} 個檔案未通過驗證）`
        : `共 ${catalog.entries.length} 個關卡`;
      stateEl.className = 'lobby-load-note';
    }
    retryBtn?.classList.add('hidden');
    list.innerHTML = '';

    catalog.entries.forEach((entry, idx) => {
      const d = entry.data;
      const active = d.id === selectedId;
      const btn = DOC.createElement('button');
      btn.type = 'button';
      btn.className = `dungeon-card ${active ? 'active' : ''}`;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.dataset.dungeonId = d.id;

      const left = DOC.createElement('div');
      left.className = 'min-w-0';
      const top = DOC.createElement('div');
      top.className = 'flex items-center gap-1.5 flex-wrap';
      const no = DOC.createElement('span');
      no.className = 'dungeon-no';
      no.textContent = String(idx + 1).padStart(2, '0');
      const name = DOC.createElement('span');
      name.className = 'font-serif-tc text-sm font-bold text-[#f5ebd6]';
      name.textContent = d.name;
      const theme = DOC.createElement('span');
      theme.className = 'text-[9px] px-1.5 py-0.5 rounded bg-black/40 border border-[#d4af37]/35 text-[#f5d76e]';
      theme.textContent = themeLabel(d.bgTheme);
      top.append(no, name, theme);
      const sub = DOC.createElement('div');
      sub.className = 'text-[10px] text-[#cbbfa6]/80 truncate';
      sub.textContent = d.subtitle || '';
      left.append(top, sub);

      const right = DOC.createElement('div');
      right.className = 'text-[10px] font-bold text-[#f5d76e] shrink-0';
      right.textContent = `${d.waves.length} 波`;

      btn.append(left, right);
      btn.addEventListener('click', () => {
        if (state.selectedDungeonId === d.id) return;
        state.selectedDungeonId = d.id;
        swapSound();
        renderLobby();
      });
      list.appendChild(btn);
    });

    setStartEnabled(!!activeProfile && !!getSect(activeProfile.sectId) && !!selectedId);
  }

  function setStartEnabled(enabled) {
    const startBtn = $('lobby-start-btn');
    if (!startBtn) return;
    startBtn.disabled = !enabled;
    startBtn.classList.toggle('is-disabled', !enabled);
    startBtn.setAttribute('aria-disabled', enabled ? 'false' : 'true');
  }

  function loadDungeons(force) {
    if (!root.JX3Dungeons) return Promise.resolve();
    if (catalogPromise) return catalogPromise;
    catalogLoading = true;
    if (state.screen === 'lobby') renderLobby();
    catalogPromise = root.JX3Dungeons.loadAll({ basePath: './data/dungeons/', force: !!force })
      .then(result => {
        catalogLoading = false;
        catalogPromise = null;
        if (result.status === 'ready') {
          const first = state.selectedDungeonId;
          if (!result.entries.some(e => e.data.id === first)) {
            state.selectedDungeonId = result.entries[0]?.data.id || '';
          }
        }
        if (state.screen === 'lobby') renderLobby();
        return result;
      })
      .catch(err => {
        catalogLoading = false;
        catalogPromise = null;
        console.error('[dungeon-catalog] 載入失敗', err);
        if (state.screen === 'lobby') renderLobby();
      });
    return catalogPromise;
  }

  function retryDungeonLoad() {
    if (catalogPromise) return;
    loadDungeons(true);
  }

  function startSelectedBattle() {
    if (!activeProfile || state.screen !== 'lobby') return;
    const sect = getSect(activeProfile.sectId);
    if (!sect) return toast('角色紀錄的門派無效');
    if (catalogLoading || (root.JX3Dungeons?.getState().status !== 'ready')) {
      return toast('關卡尚未載入完成');
    }
    const entry = root.JX3Dungeons.getById(state.selectedDungeonId);
    if (!entry) return toast('請先選擇關卡');
    if (typeof root.startBattleWith !== 'function') return;
    root.startBattleWith(sect, entry.data);
  }

  function returnToLobby() {
    if (typeof root.resetBattleState === 'function') root.resetBattleState();
    const profile = activeProfile || resolveExistingProfile().profile;
    if (profile) enterLobby(profile);
    else showLanding();
  }

  /* ---------------------------------------------------------------------
   * 啟動
   * --------------------------------------------------------------------- */
  function init() {
    const existing = root.ProfileStore.loadProfile(SECT_IDS());
    activeProfile = existing.ok ? existing.profile : null;
    overwriteConfirmed = false;
    showLanding();
    loadDungeons(false);
  }

  root.AppFlow = {
    init,
    startNewGame,
    continueGame,
    cancelOverwrite,
    confirmOverwrite,
    backToLanding,
    confirmSect,
    logout,
    selectedDungeonChanged: renderLobby,
    retryDungeonLoad,
    startSelectedBattle,
    returnToLobby,
    showAppScreen,
    renderLandingActions,
    renderLobby,
    getActiveProfile
  };

  /* 本腳本位於 body 末端且依賴（SECTS、ProfileStore）已先載入，先依紀錄調整首頁按鈕，避免等 window.onload 的 AppFlow.init() 才修正而閃爍 */
  renderLandingActions();
})(typeof window !== 'undefined' ? window : globalThis);
