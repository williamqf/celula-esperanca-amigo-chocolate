/**
 * Célula Esperança — Amigo Chocolate
 * Frontend Mobile-First conectado à API Google Apps Script + Google Sheets
 */

(function () {
  'use strict';

  const API_URL = 'https://script.google.com/macros/s/AKfycbxKF3RW4gZrGnWMZPuCLZ9L9_n_O51WCTgDK1dQCggZ10yfV8OuZ97SNKlvPzTeuWfj/exec';
  const SESSION_PWD_KEY = 'ce_amigo_choc_admin_pwd';

  const state = {
    token: null,
    participantData: null,
    adminPassword: sessionStorage.getItem(SESSION_PWD_KEY) || '',
    adminData: null,
    confirmCallback: null
  };

  const el = {
    screens: {
      loading: document.getElementById('screen-loading'),
      home: document.getElementById('screen-home'),
      participant: document.getElementById('screen-participant'),
      adminLogin: document.getElementById('screen-admin-login'),
      admin: document.getElementById('screen-admin')
    },
    btnHeaderAdmin: document.getElementById('btn-header-admin'),
    btnHeaderLogout: document.getElementById('btn-header-logout'),
    homeEventBox: document.getElementById('home-event-box'),
    btnOpenAdmin: document.getElementById('btn-open-admin'),

    // Participante
    pStatusBadge: document.getElementById('p-status-badge'),
    pGreetingTitle: document.getElementById('p-greeting-title'),
    pGreetingSub: document.getElementById('p-greeting-sub'),
    pStatePending: document.getElementById('p-state-pending'),
    pStateReady: document.getElementById('p-state-ready'),
    pStateRevealed: document.getElementById('p-state-revealed'),
    rouletteStage: document.getElementById('roulette-stage'),
    rouletteLabel: document.getElementById('roulette-label'),
    rouletteName: document.getElementById('roulette-name'),
    btnRevealFriend: document.getElementById('btn-reveal-friend'),
    revealedTargetName: document.getElementById('revealed-target-name'),
    revealedTargetPref: document.getElementById('revealed-target-pref'),
    revealedTargetAlerg: document.getElementById('revealed-target-alerg'),
    btnRefreshHints: document.getElementById('btn-refresh-hints'),
    btnReplayAnimation: document.getElementById('btn-replay-animation'),
    myPrefInput: document.getElementById('my-pref-input'),
    myAlergInput: document.getElementById('my-alerg-input'),
    btnSaveMyPrefs: document.getElementById('btn-save-my-prefs'),
    pEventBox: document.getElementById('p-event-box'),

    // Login
    btnLoginBack: document.getElementById('btn-login-back'),
    formAdminLogin: document.getElementById('form-admin-login'),
    adminPasswordInput: document.getElementById('admin-password-input'),

    // Admin
    adminStatsGrid: document.getElementById('admin-stats-grid'),
    participantsList: document.getElementById('participants-list'),
    btnOpenAddParticipant: document.getElementById('btn-open-add-participant'),
    restPersonA: document.getElementById('rest-person-a'),
    restPersonB: document.getElementById('rest-person-b'),
    restReason: document.getElementById('rest-reason'),
    btnAddRestriction: document.getElementById('btn-add-restriction'),
    restrictionsList: document.getElementById('restrictions-list'),
    drawStatusBanner: document.getElementById('draw-status-banner'),
    btnRunDraw: document.getElementById('btn-run-draw'),
    btnResetDraw: document.getElementById('btn-reset-draw'),
    formEventConfig: document.getElementById('form-event-config'),
    cfgTitle: document.getElementById('cfg-title'),
    cfgDate: document.getElementById('cfg-date'),
    cfgValue: document.getElementById('cfg-value'),
    cfgLocation: document.getElementById('cfg-location'),
    cfgMaps: document.getElementById('cfg-maps'),
    cfgNotes: document.getElementById('cfg-notes'),
    cfgNewPass: document.getElementById('cfg-new-pass'),

    // Modais e Toast
    modalParticipant: document.getElementById('modal-participant'),
    modalPTitle: document.getElementById('modal-p-title'),
    formParticipant: document.getElementById('form-participant'),
    pEditId: document.getElementById('p-edit-id'),
    pInputName: document.getElementById('p-input-name'),
    pInputWhatsapp: document.getElementById('p-input-whatsapp'),
    pInputPref: document.getElementById('p-input-pref'),
    pInputAlerg: document.getElementById('p-input-alerg'),
    btnPCancel: document.getElementById('btn-p-cancel'),

    modalConfirm: document.getElementById('modal-confirm'),
    modalConfirmTitle: document.getElementById('modal-confirm-title'),
    modalConfirmDesc: document.getElementById('modal-confirm-desc'),
    btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
    btnConfirmOk: document.getElementById('btn-confirm-ok'),
    toast: document.getElementById('toast-msg')
  };

  /* =======================================================================
     API HELPERS
     ======================================================================= */

  async function apiGet(params) {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${API_URL}?${qs}`, { method: 'GET' });
    if (!res.ok) {
      throw new Error(`Falha ao comunicar com a planilha (${res.status}). Verifique se a API foi autorizada.`);
    }
    return res.json();
  }

  async function apiPost(body) {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      throw new Error(`Erro na requisição (${res.status}).`);
    }
    return res.json();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showScreen(name) {
    Object.keys(el.screens).forEach((key) => {
      if (el.screens[key]) {
        el.screens[key].classList.toggle('active', key === name);
      }
    });
    const isAdmin = name === 'admin';
    const isHome = name === 'home';
    el.btnHeaderAdmin.style.display = isHome ? 'inline-flex' : 'none';
    el.btnHeaderLogout.style.display = isAdmin ? 'inline-flex' : 'none';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  let toastTimer = null;
  function showToast(msg) {
    if (toastTimer) clearTimeout(toastTimer);
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 3200);
  }

  /* =======================================================================
     INICIALIZAÇÃO E ROTEAMENTO
     ======================================================================= */

  async function init() {
    bindEvents();

    const params = new URLSearchParams(window.location.search);
    const token = (params.get('t') || '').trim();
    const wantAdmin = params.get('admin') === '1';

    if (token) {
      state.token = token;
      await loadParticipantView(token);
      return;
    }

    if (wantAdmin) {
      await openAdminFlow();
      return;
    }

    await loadHomeView();
  }

  async function loadHomeView() {
    showScreen('loading');
    try {
      const resp = await apiGet({ action: 'getPublicEvent' });
      if (resp.ok && resp.event) {
        renderEventBox(el.homeEventBox, resp.event);
      } else {
        el.homeEventBox.innerHTML = `<div class="event-info-line"><span>Bem-vindo(a) ao Amigo Chocolate da Célula Esperança!</span></div>`;
      }
    } catch (err) {
      el.homeEventBox.innerHTML = `<div class="event-info-line"><span>${escapeHtml(err.message)}</span></div>`;
    }
    showScreen('home');
  }

  function renderEventBox(container, ev) {
    if (!container || !ev) return;
    const mapsHtml = ev.event_maps_url
      ? `<a href="${escapeHtml(ev.event_maps_url)}" target="_blank" rel="noopener noreferrer" class="btn-maps-inline">
           <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
           <span>Abrir Local no Google Maps</span>
         </a>`
      : '';

    container.innerHTML = `
      ${ev.event_date ? `<div class="event-info-line"><span>📅</span><div><strong>Quando:</strong> ${escapeHtml(ev.event_date)}</div></div>` : ''}
      ${ev.suggested_value ? `<div class="event-info-line"><span>🎁</span><div><strong>Valor sugerido:</strong> ${escapeHtml(ev.suggested_value)}</div></div>` : ''}
      ${ev.event_location ? `<div class="event-info-line"><span>📍</span><div><strong>Onde:</strong> ${escapeHtml(ev.event_location)}</div></div>` : ''}
      ${ev.event_notes ? `<div class="event-info-line"><span>💬</span><div>${escapeHtml(ev.event_notes)}</div></div>` : ''}
      ${mapsHtml}
    `;
  }

  /* =======================================================================
     FLUXO DO PARTICIPANTE (?t=TOKEN)
     ======================================================================= */

  async function loadParticipantView(token) {
    showScreen('loading');
    try {
      const resp = await apiGet({ action: 'getParticipant', t: token });
      if (!resp.ok) {
        showToast(resp.error || 'Link inválido.');
        await loadHomeView();
        return;
      }

      state.participantData = resp;
      const p = resp.participant;

      el.pGreetingTitle.textContent = `Olá, ${p.nome}!`;
      el.myPrefInput.value = p.preferencia || '';
      el.myAlergInput.value = p.alergias || '';
      renderEventBox(el.pEventBox, resp.event);

      el.pStatePending.style.display = 'none';
      el.pStateReady.style.display = 'none';
      el.pStateRevealed.style.display = 'none';

      if (resp.drawStatus !== 'SORTEADO') {
        el.pStatusBadge.textContent = 'Aguardando Sorteio';
        el.pGreetingSub.textContent = 'O sorteio será liberado em breve pelo organizador.';
        el.pStatePending.style.display = 'block';
      } else if (resp.alreadyRevealed && resp.target) {
        el.pStatusBadge.textContent = 'Sorteio Revelado';
        el.pGreetingSub.textContent = 'Veja abaixo quem você tirou e as dicas de chocolate!';
        showRevealedTarget(resp.target, false);
      } else {
        el.pStatusBadge.textContent = 'Sorteio Pronto!';
        el.pGreetingSub.textContent = 'Chegou a hora de descobrir quem você vai presentear!';
        el.rouletteName.textContent = '🍫 ??? 🍫';
        el.pStateReady.style.display = 'block';
      }

      showScreen('participant');
    } catch (err) {
      showToast(err.message);
      await loadHomeView();
    }
  }

  async function handleRevealClick() {
    if (!state.token) return;
    el.btnRevealFriend.disabled = true;

    try {
      const resp = await apiPost({ action: 'reveal', token: state.token });
      if (!resp.ok || !resp.target) {
        showToast(resp.error || 'Não foi possível revelar o sorteio.');
        el.btnRevealFriend.disabled = false;
        return;
      }

      state.participantData.target = resp.target;
      state.participantData.alreadyRevealed = true;

      const pool = (state.participantData.rouletteNames || []).slice();
      await runRouletteAnimation(pool, resp.target.nome);
      showRevealedTarget(resp.target, true);
    } catch (err) {
      showToast(err.message);
      el.btnRevealFriend.disabled = false;
    }
  }

  async function runRouletteAnimation(namesPool, finalName) {
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const pool = namesPool.length > 0 ? namesPool : ['Ana', 'Pedro', 'Lucas', 'Mariana', 'João'];
    const winEl = document.querySelector('.roulette-window');
    if (winEl) winEl.classList.add('spinning');
    el.rouletteLabel.textContent = 'Sorteando seu Amigo Chocolate...';

    const totalSteps = 28;
    for (let i = 0; i < totalSteps; i++) {
      const progress = i / totalSteps;
      // Desaceleração progressiva (de 45ms até ~320ms)
      const delay = Math.round(45 + Math.pow(progress, 2.4) * 280);
      const display = i === totalSteps - 1
        ? finalName
        : pool[i % pool.length];

      el.rouletteName.textContent = display;
      el.rouletteName.classList.toggle('pop', i % 2 === 0);

      if (navigator.vibrate && i % 4 === 0) {
        try { navigator.vibrate(12); } catch (e) {}
      }
      await new Promise((r) => setTimeout(r, delay));
    }

    el.rouletteName.classList.add('pop');
    el.rouletteName.textContent = `✨ ${finalName} ✨`;
    el.rouletteLabel.textContent = 'Amigo Chocolate sorteado!';
    if (winEl) winEl.classList.remove('spinning');

    if (navigator.vibrate) {
      try { navigator.vibrate([40, 60, 80]); } catch (e) {}
    }

    await new Promise((r) => setTimeout(r, 650));
  }

  function showRevealedTarget(target, withConfetti) {
    el.pStateReady.style.display = 'none';
    el.pStateRevealed.style.display = 'block';
    el.pStatusBadge.textContent = 'Sorteio Revelado';

    el.revealedTargetName.textContent = target.nome;
    el.revealedTargetPref.textContent = target.preferencia || 'Ainda não informou preferências de chocolate.';
    el.revealedTargetAlerg.textContent = target.alergias || 'Nenhuma alergia ou restrição informada.';

    if (withConfetti) {
      launchConfetti();
    }
  }

  async function refreshTargetFromServer() {
    if (!state.token) return false;
    try {
      const resp = await apiGet({ action: 'getParticipant', t: state.token });
      if (resp.ok && resp.target) {
        state.participantData = resp;
        return true;
      }
    } catch (e) {
      // Mantém dados atuais se offline
    }
    return false;
  }

  async function handleRefreshTargetHints() {
    if (!el.btnRefreshHints) return;
    el.btnRefreshHints.disabled = true;
    const ok = await refreshTargetFromServer();
    el.btnRefreshHints.disabled = false;
    if (ok && state.participantData && state.participantData.target) {
      showRevealedTarget(state.participantData.target, false);
      showToast('Dicas atualizadas!');
    } else {
      showToast('Não foi possível atualizar agora.');
    }
  }

  async function handleReplayAnimation() {
    if (!state.participantData || !state.participantData.target) return;
    el.pStateRevealed.style.display = 'none';
    el.pStateReady.style.display = 'block';
    el.btnRevealFriend.style.display = 'none';

    // Buscar preferências mais recentes do amigo sorteado enquanto inicia a roleta
    const refreshPromise = refreshTargetFromServer();
    const pool = (state.participantData.rouletteNames || []).slice();
    await Promise.all([
      runRouletteAnimation(pool, state.participantData.target.nome),
      refreshPromise
    ]);

    el.btnRevealFriend.style.display = 'inline-flex';
    showRevealedTarget(state.participantData.target, true);
  }

  async function handleSaveMyPrefs() {
    if (!state.token) return;
    el.btnSaveMyPrefs.disabled = true;
    el.btnSaveMyPrefs.textContent = 'Salvando...';
    try {
      const resp = await apiPost({
        action: 'updateMyPrefs',
        token: state.token,
        preferencia: el.myPrefInput.value.trim(),
        alergias: el.myAlergInput.value.trim()
      });
      if (resp.ok) {
        showToast('Suas dicas de chocolate foram salvas!');
      } else {
        showToast(resp.error || 'Erro ao salvar dicas.');
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      el.btnSaveMyPrefs.disabled = false;
      el.btnSaveMyPrefs.textContent = 'Salvar Minhas Dicas';
    }
  }

  /* =======================================================================
     ÁREA DO ORGANIZADOR (ADMIN)
     ======================================================================= */

  async function openAdminFlow() {
    if (state.adminPassword) {
      showScreen('loading');
      try {
        const resp = await apiPost({ action: 'adminLogin', password: state.adminPassword });
        if (resp.ok && resp.data) {
          state.adminData = resp.data;
          renderAdminPanel();
          showScreen('admin');
          return;
        }
      } catch (e) {
        // Segue para tela de login
      }
      state.adminPassword = '';
      sessionStorage.removeItem(SESSION_PWD_KEY);
    }
    showScreen('adminLogin');
  }

  async function handleAdminLogin(e) {
    e.preventDefault();
    const pwd = el.adminPasswordInput.value.trim();
    if (!pwd) return;

    showScreen('loading');
    try {
      const resp = await apiPost({ action: 'adminLogin', password: pwd });
      if (resp.ok && resp.data) {
        state.adminPassword = pwd;
        sessionStorage.setItem(SESSION_PWD_KEY, pwd);
        state.adminData = resp.data;
        renderAdminPanel();
        showScreen('admin');
        el.adminPasswordInput.value = '';
      } else {
        showScreen('adminLogin');
        showToast(resp.error || 'Senha incorreta.');
      }
    } catch (err) {
      showScreen('adminLogin');
      showToast(err.message);
    }
  }

  function renderAdminPanel() {
    const d = state.adminData;
    if (!d) return;

    // 1. Estatísticas
    el.adminStatsGrid.innerHTML = `
      <div class="stat-card">
        <div class="stat-val">${d.stats.totalParticipants}</div>
        <div class="stat-lbl">Participantes</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">${d.stats.totalRestrictions}</div>
        <div class="stat-lbl">Restrições</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">${d.stats.revealedCount}/${d.stats.totalParticipants}</div>
        <div class="stat-lbl">Já abriram</div>
      </div>
    `;

    // 2. Lista de Participantes
    renderParticipantsList(d.participants, d.config.draw_status === 'SORTEADO');

    // 3. Restrições
    renderRestrictionsUI(d.participants, d.restrictions);

    // 4. Sorteio
    if (d.config.draw_status === 'SORTEADO') {
      el.drawStatusBanner.className = 'draw-status-banner done';
      el.drawStatusBanner.innerHTML = `<strong>✅ Sorteio Realizado!</strong><br>Data: ${escapeHtml(d.config.draw_timestamp || 'Recente')}<br>Envie os links individuais na aba <em>Participantes</em>.`;
      el.btnRunDraw.textContent = 'Refazer Sorteio';
      el.btnResetDraw.style.display = 'block';
    } else {
      el.drawStatusBanner.className = 'draw-status-banner waiting';
      el.drawStatusBanner.innerHTML = `<strong>⏳ Sorteio Pendente</strong><br>Cadastre todos os participantes e restrições antes de sortear.`;
      el.btnRunDraw.textContent = 'Realizar Sorteio Agora';
      el.btnResetDraw.style.display = 'none';
    }

    // 5. Configurações
    el.cfgTitle.value = d.config.event_title || '';
    el.cfgDate.value = d.config.event_date || '';
    el.cfgValue.value = d.config.suggested_value || '';
    el.cfgLocation.value = d.config.event_location || '';
    el.cfgMaps.value = d.config.event_maps_url || '';
    el.cfgNotes.value = d.config.event_notes || '';
    el.cfgNewPass.value = '';
  }

  function buildParticipantLink(token) {
    const base = window.location.origin + window.location.pathname;
    return `${base}?t=${encodeURIComponent(token)}`;
  }

  function renderParticipantsList(participants, isDrawn) {
    if (!participants.length) {
      el.participantsList.innerHTML = `<p class="form-helper" style="text-align:center; padding:16px 0;">Nenhum participante cadastrado ainda. Toque em <strong>+ Adicionar</strong> acima.</p>`;
      return;
    }

    el.participantsList.innerHTML = participants.map((p) => {
      const link = buildParticipantLink(p.token);
      const firstName = p.nome.split(' ')[0];
      const msgText = `Oi, ${firstName}! 🍫✨\n\nO nosso *Amigo Chocolate da Célula Esperança* já está pronto!\nToque no seu link exclusivo para descobrir quem você tirou (e deixe suas dicas de chocolate por lá):\n\n${link}`;
      const wppNum = p.whatsapp ? (p.whatsapp.startsWith('55') ? p.whatsapp : `55${p.whatsapp}`) : '';
      const wppHref = wppNum
        ? `https://wa.me/${wppNum}?text=${encodeURIComponent(msgText)}`
        : `https://wa.me/?text=${encodeURIComponent(msgText)}`;

      const statusBadge = p.abriuEm
        ? `<span class="status-pill seen">Já abriu (${escapeHtml(p.abriuEm)})</span>`
        : `<span class="status-pill pending">${isDrawn ? 'Ainda não abriu' : 'Aguardando sorteio'}</span>`;

      return `
        <div class="p-item-card">
          <div class="p-item-top">
            <div>
              <div class="p-item-name">${escapeHtml(p.nome)}</div>
              <div class="p-item-meta">${p.whatsapp ? `📱 ${escapeHtml(p.whatsapp)}` : 'Sem WhatsApp'}${p.preferencia ? ` • 🍫 ${escapeHtml(p.preferencia)}` : ''}</div>
            </div>
            ${statusBadge}
          </div>
          <div class="p-item-actions">
            <a href="${wppHref}" target="_blank" rel="noopener noreferrer" class="btn-wpp-mini">Enviar Link no WhatsApp</a>
            <button type="button" class="btn-mini" data-copy-link="${escapeHtml(link)}">Copiar Link</button>
            <button type="button" class="btn-mini" data-edit-p="${escapeHtml(p.id)}">Editar</button>
            <button type="button" class="btn-mini danger" data-del-p="${escapeHtml(p.id)}" data-del-name="${escapeHtml(p.nome)}">Excluir</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderRestrictionsUI(participants, restrictions) {
    const opts = participants.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.nome)}</option>`).join('');
    el.restPersonA.innerHTML = opts || '<option value="">Cadastre participantes primeiro</option>';
    el.restPersonB.innerHTML = opts || '<option value="">Cadastre participantes primeiro</option>';
    if (participants.length > 1) {
      el.restPersonB.selectedIndex = 1;
    }

    if (!restrictions.length) {
      el.restrictionsList.innerHTML = `<p class="form-helper" style="text-align:center;">Nenhuma restrição cadastrada.</p>`;
      return;
    }

    el.restrictionsList.innerHTML = restrictions.map((r) => `
      <div class="rest-item">
        <div>
          <strong>${escapeHtml(r.nomeA)}</strong> ⇄ <strong>${escapeHtml(r.nomeB)}</strong>
          ${r.motivo ? `<div class="p-item-meta">${escapeHtml(r.motivo)}</div>` : ''}
        </div>
        <button type="button" class="btn-mini danger" data-del-rest="${r.index}">Remover</button>
      </div>
    `).join('');
  }

  /* =======================================================================
     EVENTOS & MODAIS
     ======================================================================= */

  function bindEvents() {
    el.btnOpenAdmin.addEventListener('click', openAdminFlow);
    el.btnHeaderAdmin.addEventListener('click', openAdminFlow);
    el.btnHeaderLogout.addEventListener('click', () => {
      state.adminPassword = '';
      sessionStorage.removeItem(SESSION_PWD_KEY);
      loadHomeView();
    });
    el.btnLoginBack.addEventListener('click', loadHomeView);
    el.formAdminLogin.addEventListener('submit', handleAdminLogin);

    // Participante
    el.btnRevealFriend.addEventListener('click', handleRevealClick);
    if (el.btnRefreshHints) el.btnRefreshHints.addEventListener('click', handleRefreshTargetHints);
    el.btnReplayAnimation.addEventListener('click', handleReplayAnimation);
    el.btnSaveMyPrefs.addEventListener('click', handleSaveMyPrefs);

    // Abas Admin
    document.querySelectorAll('.admin-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.admin-tab').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.admin-tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        const panel = document.getElementById(`tab-${btn.dataset.tab}`);
        if (panel) panel.classList.add('active');
      });
    });

    // Participantes CRUD
    el.btnOpenAddParticipant.addEventListener('click', () => openParticipantModal(null));
    el.btnPCancel.addEventListener('click', () => el.modalParticipant.classList.remove('active'));
    el.formParticipant.addEventListener('submit', handleSaveParticipantSubmit);

    el.participantsList.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('[data-copy-link]');
      if (copyBtn) {
        copyText(copyBtn.dataset.copyLink);
        return;
      }
      const editBtn = e.target.closest('[data-edit-p]');
      if (editBtn && state.adminData) {
        const p = state.adminData.participants.find((item) => item.id === editBtn.dataset.editP);
        if (p) openParticipantModal(p);
        return;
      }
      const delBtn = e.target.closest('[data-del-p]');
      if (delBtn) {
        openConfirmModal(
          'Excluir Participante?',
          `Deseja remover ${delBtn.dataset.delName} da lista? Se já houver sorteio, ele será limpo para refazer.`,
          () => executeAdminAction({ action: 'deleteParticipant', id: delBtn.dataset.delP }, 'Participante removido.')
        );
      }
    });

    // Restrições
    el.btnAddRestriction.addEventListener('click', () => {
      const idA = el.restPersonA.value;
      const idB = el.restPersonB.value;
      if (!idA || !idB || idA === idB) {
        showToast('Selecione duas pessoas diferentes.');
        return;
      }
      executeAdminAction(
        { action: 'saveRestriction', idA, idB, motivo: el.restReason.value.trim() },
        'Restrição adicionada!'
      );
      el.restReason.value = '';
    });

    el.restrictionsList.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-rest]');
      if (delBtn) {
        executeAdminAction({ action: 'deleteRestriction', index: delBtn.dataset.delRest }, 'Restrição removida.');
      }
    });

    // Sorteio
    el.btnRunDraw.addEventListener('click', () => {
      const isDrawn = state.adminData && state.adminData.config.draw_status === 'SORTEADO';
      const title = isDrawn ? 'Refazer o Sorteio?' : 'Realizar Sorteio Agora?';
      const desc = isDrawn
        ? 'Atenção: isso criará novos pares e invalidará os links anteriores já abertos. Deseja continuar?'
        : 'Todos os participantes cadastrados receberão um amigo secreto respeitando as restrições.';
      openConfirmModal(title, desc, () => executeAdminAction({ action: 'runDraw' }, 'Sorteio realizado com sucesso! 🎉'));
    });

    el.btnResetDraw.addEventListener('click', () => {
      openConfirmModal(
        'Limpar Sorteio?',
        'Todos os pares sorteados e registros de visualização serão apagados.',
        () => executeAdminAction({ action: 'resetDraw' }, 'Sorteio reiniciado.')
      );
    });

    // Configurações
    el.formEventConfig.addEventListener('submit', (e) => {
      e.preventDefault();
      executeAdminAction({
        action: 'saveConfig',
        config: {
          event_title: el.cfgTitle.value.trim(),
          event_date: el.cfgDate.value.trim(),
          suggested_value: el.cfgValue.value.trim(),
          event_location: el.cfgLocation.value.trim(),
          event_maps_url: el.cfgMaps.value.trim(),
          event_notes: el.cfgNotes.value.trim(),
          new_password: el.cfgNewPass.value.trim()
        }
      }, 'Configurações salvas!');
      if (el.cfgNewPass.value.trim().length >= 4) {
        state.adminPassword = el.cfgNewPass.value.trim();
        sessionStorage.setItem(SESSION_PWD_KEY, state.adminPassword);
      }
    });

    // Modal Confirm
    el.btnConfirmCancel.addEventListener('click', () => el.modalConfirm.classList.remove('active'));
    el.btnConfirmOk.addEventListener('click', () => {
      el.modalConfirm.classList.remove('active');
      if (state.confirmCallback) state.confirmCallback();
    });
  }

  function openParticipantModal(p) {
    el.modalPTitle.textContent = p ? 'Editar Participante' : 'Adicionar Participante';
    el.pEditId.value = p ? p.id : '';
    el.pInputName.value = p ? p.nome : '';
    el.pInputWhatsapp.value = p ? p.whatsapp : '';
    el.pInputPref.value = p ? p.preferencia : '';
    el.pInputAlerg.value = p ? p.alergias : '';
    el.modalParticipant.classList.add('active');
    el.pInputName.focus();
  }

  async function handleSaveParticipantSubmit(e) {
    e.preventDefault();
    el.modalParticipant.classList.remove('active');
    await executeAdminAction({
      action: 'saveParticipant',
      participant: {
        id: el.pEditId.value || null,
        nome: el.pInputName.value.trim(),
        whatsapp: el.pInputWhatsapp.value.trim(),
        preferencia: el.pInputPref.value.trim(),
        alergias: el.pInputAlerg.value.trim()
      }
    }, 'Participante salvo!');
  }

  function openConfirmModal(title, desc, cb) {
    el.modalConfirmTitle.textContent = title;
    el.modalConfirmDesc.textContent = desc;
    state.confirmCallback = cb;
    el.modalConfirm.classList.add('active');
  }

  async function executeAdminAction(payload, successMsg) {
    showToast('Processando...');
    try {
      const resp = await apiPost(Object.assign({}, payload, { password: state.adminPassword }));
      if (resp.ok && resp.data) {
        state.adminData = resp.data;
        renderAdminPanel();
        showToast(successMsg);
      } else {
        showToast(resp.error || 'Erro ao executar ação.');
      }
    } catch (err) {
      showToast(err.message);
    }
  }

  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast('Link copiado!'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Link copiado!');
    }
  }

  /* =======================================================================
     CONFETES SUAVES NA REVELAÇÃO
     ======================================================================= */

  function launchConfetti() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#243B32', '#A3AE9B', '#C89B3C', '#5A352E', '#F3C969'];
    const particles = Array.from({ length: 65 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 120,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 3,
      vy: 2.5 + Math.random() * 3.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.15,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      frame++;
      if (frame < 130) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
