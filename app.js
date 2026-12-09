/**
 * Célula Esperança — Amigo Chocolate
 * Frontend Editorial Mobile-First conectado ao Google Apps Script + Google Sheets
 */

(function () {
  'use strict';

  const API_URL = 'https://script.google.com/macros/s/AKfycbxKF3RW4gZrGnWMZPuCLZ9L9_n_O51WCTgDK1dQCggZ10yfV8OuZ97SNKlvPzTeuWfj/exec';
  const SESSION_PWD_KEY = 'ce_amigo_choc_admin_pwd';
  const DEFAULT_WPP_TEMPLATE = 'A paz, {nome}! Tudo bem?\nPassando pra avisar que está chegando o Amigo Chocolate da nossa célula.\nAcesse o link para descobrir quem você tirou, qualquer dificuldade é só chamar:\n\n{link}';

  const state = {
    token: null,
    participantData: null,
    adminPassword: sessionStorage.getItem(SESSION_PWD_KEY) || '',
    adminData: null,
    confirmCallback: null
  };

  const el = {
    appContainer: document.getElementById('app-container'),
    screens: {
      loading: document.getElementById('screen-loading'),
      home: document.getElementById('screen-home'),
      participant: document.getElementById('screen-participant'),
      adminLogin: document.getElementById('screen-admin-login'),
      admin: document.getElementById('screen-admin')
    },
    btnHeaderAdmin: document.getElementById('btn-header-admin'),
    btnHeaderLogout: document.getElementById('btn-header-logout'),
    homeEventSection: document.getElementById('home-event-section'),
    homeEventBox: document.getElementById('home-event-box'),
    btnOpenAdmin: document.getElementById('btn-open-admin'),

    // Participante
    pGreetingTitle: document.getElementById('p-greeting-title'),
    pGreetingSub: document.getElementById('p-greeting-sub'),
    pStatePending: document.getElementById('p-state-pending'),
    pStateReady: document.getElementById('p-state-ready'),
    pStateRevealed: document.getElementById('p-state-revealed'),
    rouletteWindow: document.getElementById('roulette-window'),
    rouletteLabel: document.getElementById('roulette-label'),
    rouletteName: document.getElementById('roulette-name'),
    btnRevealFriend: document.getElementById('btn-reveal-friend'),
    revealedTargetName: document.getElementById('revealed-target-name'),
    pEventSection: document.getElementById('p-event-section'),
    pEventBox: document.getElementById('p-event-box'),

    // Login
    btnLoginBack: document.getElementById('btn-login-back'),
    formAdminLogin: document.getElementById('form-admin-login'),
    adminPasswordInput: document.getElementById('admin-password-input'),

    // Admin
    adminSubStats: document.getElementById('admin-sub-stats'),
    participantsList: document.getElementById('participants-list'),
    btnGoQuickSend: document.getElementById('btn-go-quick-send'),
    btnOpenAddParticipant: document.getElementById('btn-open-add-participant'),
    btnAdminViewHome: document.getElementById('btn-admin-view-home'),
    restPersonA: document.getElementById('rest-person-a'),
    restPersonB: document.getElementById('rest-person-b'),
    restReason: document.getElementById('rest-reason'),
    btnAddRestriction: document.getElementById('btn-add-restriction'),
    restrictionsList: document.getElementById('restrictions-list'),
    drawStatusBanner: document.getElementById('draw-status-banner'),
    btnRunDraw: document.getElementById('btn-run-draw'),
    btnResetDraw: document.getElementById('btn-reset-draw'),
    quickSendPanel: document.getElementById('quick-send-panel'),
    quickSendCounter: document.getElementById('quick-send-counter'),
    quickSendProgressFill: document.getElementById('quick-send-progress-fill'),
    quickSendCard: document.getElementById('quick-send-card'),

    // Config & Parametrização
    formEventConfig: document.getElementById('form-event-config'),
    cfgShowPrefs: document.getElementById('cfg-show-prefs'),
    cfgShowDate: document.getElementById('cfg-show-date'),
    cfgShowValue: document.getElementById('cfg-show-value'),
    cfgShowLocation: document.getElementById('cfg-show-location'),
    cfgShowMaps: document.getElementById('cfg-show-maps'),
    cfgWppTemplate: document.getElementById('cfg-wpp-template'),
    btnRestoreWppTemplate: document.getElementById('btn-restore-wpp-template'),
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
      throw new Error(`Falha ao comunicar com a planilha (${res.status}).`);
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

  function formatOpenTime(raw) {
    if (!raw) return '';
    const str = String(raw).trim();
    if (/^\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}/.test(str)) {
      return `${str.slice(0, 5)} às ${str.slice(11, 16)}`;
    }
    const d = new Date(str);
    if (!Number.isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      return `${dd}/${mm} às ${hh}:${mi}`;
    }
    return str;
  }

  function showScreen(name) {
    Object.keys(el.screens).forEach((key) => {
      if (el.screens[key]) {
        el.screens[key].classList.toggle('active', key === name);
      }
    });
    const isAdmin = name === 'admin';
    const isHome = name === 'home';
    el.appContainer.classList.toggle('admin-wide', isAdmin);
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
        renderEventSection(el.homeEventSection, el.homeEventBox, resp.event);
      }
    } catch (err) {
      el.homeEventBox.innerHTML = `<p class="helper-copy">${escapeHtml(err.message)}</p>`;
    }
    showScreen('home');
  }

  function renderEventSection(sectionEl, boxEl, ev) {
    if (!sectionEl || !boxEl || !ev) return;

    const showDate = ev.show_date !== 'false' && Boolean(ev.event_date);
    const showValue = ev.show_value !== 'false' && Boolean(ev.suggested_value);
    const showLoc = ev.show_location !== 'false' && Boolean(ev.event_location);
    const showMaps = ev.show_maps !== 'false' && Boolean(ev.event_maps_url);
    const hasNotes = Boolean(ev.event_notes);

    if (!showDate && !showValue && !showLoc && !showMaps && !hasNotes) {
      sectionEl.style.display = 'none';
      return;
    }

    sectionEl.style.display = 'block';

    const rows = [];
    if (showDate) {
      rows.push(`
        <div class="event-row-item">
          <svg width="17" height="17" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
          <span>${escapeHtml(ev.event_date)}</span>
        </div>
      `);
    }
    if (showValue) {
      rows.push(`
        <div class="event-row-item">
          <svg width="17" height="17" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"/></svg>
          <span>${escapeHtml(ev.suggested_value)}</span>
        </div>
      `);
    }
    if (showLoc) {
      rows.push(`
        <div class="event-row-item">
          <svg width="17" height="17" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
          <span>${escapeHtml(ev.event_location)}</span>
        </div>
      `);
    }

    const notesHtml = hasNotes ? `<p class="event-notes-text">${escapeHtml(ev.event_notes)}</p>` : '';
    const mapsHtml = showMaps
      ? `<a href="${escapeHtml(ev.event_maps_url)}" target="_blank" rel="noopener noreferrer" class="btn-maps-outline">Abrir no Maps</a>`
      : '';

    boxEl.innerHTML = `<div class="event-rows">${rows.join('')}</div>${notesHtml}${mapsHtml}`;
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
      const ev = resp.event || {};

      el.pGreetingTitle.textContent = `Oi, ${p.nome}!`;
      renderEventSection(el.pEventSection, el.pEventBox, ev);

      el.pStatePending.style.display = 'none';
      el.pStateReady.style.display = 'none';
      el.pStateRevealed.style.display = 'none';

      if (resp.drawStatus !== 'SORTEADO') {
        el.pGreetingSub.textContent = 'O sorteio será liberado em breve pelo organizador.';
        el.pStatePending.style.display = 'block';
      } else if (resp.alreadyRevealed && resp.target) {
        el.pGreetingSub.textContent = 'Veja abaixo quem você vai presentear!';
        showRevealedTarget(resp.target, false);
      } else {
        el.pGreetingSub.textContent = 'Chegou a hora de descobrir quem você vai presentear!';
        el.rouletteWindow.style.display = 'none';
        el.btnRevealFriend.style.display = 'inline-flex';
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

      el.btnRevealFriend.style.display = 'none';
      el.rouletteWindow.style.display = 'block';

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
    el.rouletteLabel.textContent = 'Sorteando...';

    const totalSteps = 26;
    for (let i = 0; i < totalSteps; i++) {
      const progress = i / totalSteps;
      const delay = Math.round(45 + Math.pow(progress, 2.3) * 260);
      const display = i === totalSteps - 1 ? finalName : pool[i % pool.length];

      el.rouletteName.textContent = display;
      el.rouletteName.classList.toggle('pop', i % 2 === 0);

      if (navigator.vibrate && i % 4 === 0) {
        try { navigator.vibrate(12); } catch (e) {}
      }
      await new Promise((r) => setTimeout(r, delay));
    }

    el.rouletteName.classList.add('pop');
    el.rouletteName.textContent = finalName;
    el.rouletteLabel.textContent = 'Amigo sorteado!';

    if (navigator.vibrate) {
      try { navigator.vibrate([40, 60, 80]); } catch (e) {}
    }
    await new Promise((r) => setTimeout(r, 550));
  }

  function showRevealedTarget(target, withConfetti) {
    el.pStateReady.style.display = 'none';
    el.pStateRevealed.style.display = 'block';
    el.pGreetingSub.textContent = 'Veja abaixo quem você vai presentear!';

    el.revealedTargetName.textContent = target.nome;

    if (withConfetti) {
      launchConfetti();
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
      } catch (e) {}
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

    const total = d.stats.totalParticipants;
    const opened = d.stats.revealedCount;
    el.adminSubStats.textContent = `${total} ${total === 1 ? 'participante' : 'participantes'} • ${opened} de ${total} abriram`;

    renderParticipantsList(d.participants, d.config);
    renderRestrictionsUI(d.participants, d.restrictions);

    if (d.config.draw_status === 'SORTEADO') {
      el.drawStatusBanner.className = 'draw-status-banner done';
      el.drawStatusBanner.innerHTML = `<strong>Sorteio Realizado</strong><br>Em: ${escapeHtml(formatOpenTime(d.config.draw_timestamp) || 'Recente')}`;
      el.btnRunDraw.textContent = 'Refazer Sorteio';
      el.btnResetDraw.style.display = 'block';
      el.btnGoQuickSend.style.display = 'inline-flex';
      el.quickSendPanel.style.display = 'block';
      renderQuickSendQueue(d.participants, d.config);
    } else {
      el.drawStatusBanner.className = 'draw-status-banner waiting';
      el.drawStatusBanner.innerHTML = `<strong>Sorteio Pendente</strong><br>Cadastre participantes e restrições antes de sortear.`;
      el.btnRunDraw.textContent = 'Realizar Sorteio Agora';
      el.btnResetDraw.style.display = 'none';
      el.btnGoQuickSend.style.display = 'none';
      el.quickSendPanel.style.display = 'none';
    }

    // Config & Parametrização
    const c = d.config;
    el.cfgShowPrefs.checked = c.show_preferences !== 'false';
    el.cfgShowDate.checked = c.show_date !== 'false';
    el.cfgShowValue.checked = c.show_value !== 'false';
    el.cfgShowLocation.checked = c.show_location !== 'false';
    el.cfgShowMaps.checked = c.show_maps !== 'false';
    el.cfgWppTemplate.value = c.whatsapp_template || DEFAULT_WPP_TEMPLATE;

    el.cfgTitle.value = c.event_title || '';
    el.cfgDate.value = c.event_date || '';
    el.cfgValue.value = c.suggested_value || '';
    el.cfgLocation.value = c.event_location || '';
    el.cfgMaps.value = c.event_maps_url || '';
    el.cfgNotes.value = c.event_notes || '';
    el.cfgNewPass.value = '';
  }

  function buildParticipantLink(token) {
    const base = window.location.origin + window.location.pathname;
    return `${base}?t=${encodeURIComponent(token)}`;
  }

  function buildWhatsappUrl(p, cfg, link) {
    const personName = (p.nome || '').trim();
    let tpl = (cfg && cfg.whatsapp_template) ? cfg.whatsapp_template : DEFAULT_WPP_TEMPLATE;
    if (tpl.indexOf('\uFFFD') !== -1 || tpl.indexOf('Oi, {nome}!') === 0) {
      tpl = DEFAULT_WPP_TEMPLATE;
    }
    const msgText = tpl
      .replace(/\{nome\}/gi, personName)
      .replace(/\{link\}/gi, link);
    const wppNum = p.whatsapp ? (p.whatsapp.startsWith('55') ? p.whatsapp : `55${p.whatsapp}`) : '';
    return wppNum
      ? `https://wa.me/${wppNum}?text=${encodeURIComponent(msgText)}`
      : `https://wa.me/?text=${encodeURIComponent(msgText)}`;
  }

  function getSentStorageKey() {
    const ts = state.adminData && state.adminData.config ? (state.adminData.config.draw_timestamp || 'atual') : 'atual';
    return `ce_amigo_choc_sent_${ts}`;
  }

  function getSentIds() {
    try {
      const raw = localStorage.getItem(getSentStorageKey());
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function markAsSent(participantId) {
    const sent = getSentIds();
    if (!sent.includes(participantId)) {
      sent.push(participantId);
      try {
        localStorage.setItem(getSentStorageKey(), JSON.stringify(sent));
      } catch (e) {}
    }
    if (state.adminData) {
      renderParticipantsList(state.adminData.participants, state.adminData.config);
      renderQuickSendQueue(state.adminData.participants, state.adminData.config);
    }
  }

  function resetSentQueue() {
    try {
      localStorage.removeItem(getSentStorageKey());
    } catch (e) {}
    if (state.adminData) {
      renderParticipantsList(state.adminData.participants, state.adminData.config);
      renderQuickSendQueue(state.adminData.participants, state.adminData.config);
    }
    showToast('Fila de envio reiniciada!');
  }

  function renderQuickSendQueue(participants, cfg) {
    if (!participants.length) {
      el.quickSendPanel.style.display = 'none';
      return;
    }
    const sentIds = getSentIds();
    const sentCount = participants.filter((p) => sentIds.includes(p.id)).length;
    const total = participants.length;
    const pct = Math.round((sentCount / total) * 100);

    el.quickSendCounter.textContent = `${sentCount} de ${total} enviados`;
    el.quickSendProgressFill.style.width = `${pct}%`;

    const nextPerson = participants.find((p) => !sentIds.includes(p.id));
    if (!nextPerson) {
      el.quickSendCard.innerHTML = `
        <div class="quick-send-next-label">Concluído</div>
        <div class="quick-send-name">Todos os ${total} links foram enviados!</div>
        <p class="helper-copy">Você pode acompanhar na aba Participantes quem já abriu.</p>
        <button type="button" class="btn btn-outline btn-block" id="btn-queue-reset">Reiniciar fila de envio</button>
      `;
      return;
    }

    const link = buildParticipantLink(nextPerson.token);
    const wppHref = buildWhatsappUrl(nextPerson, cfg, link);
    const phoneInfo = nextPerson.whatsapp
      ? `WhatsApp: ${escapeHtml(nextPerson.whatsapp)}`
      : 'Sem número cadastrado (abrirá escolha de contato no WhatsApp)';

    el.quickSendCard.innerHTML = `
      <div class="quick-send-next-label">Próximo da fila (${sentCount + 1} de ${total})</div>
      <div class="quick-send-name">${escapeHtml(nextPerson.nome)}</div>
      <div class="quick-send-phone">${phoneInfo}</div>
      <div class="quick-send-actions">
        <a href="${wppHref}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-block" data-queue-send="${escapeHtml(nextPerson.id)}">
          Enviar para ${escapeHtml(nextPerson.nome.split(' ')[0])} no WhatsApp
        </a>
        <button type="button" class="btn btn-outline btn-sm" data-queue-skip="${escapeHtml(nextPerson.id)}">
          Já enviei / Pular para o próximo
        </button>
      </div>
    `;
  }

  function renderParticipantsList(participants, cfg) {
    if (!participants.length) {
      el.participantsList.innerHTML = `<p class="helper-copy" style="padding:18px 0; text-align:center;">Nenhum participante cadastrado ainda. Toque em <strong>+ Adicionar</strong>.</p>`;
      return;
    }

    const sentIds = getSentIds();

    el.participantsList.innerHTML = participants.map((p) => {
      const link = buildParticipantLink(p.token);
      const wppHref = buildWhatsappUrl(p, cfg, link);
      const openTime = formatOpenTime(p.abriuEm);
      const wasSent = cfg.draw_status === 'SORTEADO' && sentIds.includes(p.id);

      const statusHtml = openTime
        ? `<span class="status-pill seen">Abriu</span><span class="status-time">${escapeHtml(openTime)}</span>`
        : `<span class="status-pill pending">Ainda não abriu</span>${wasSent ? '<span class="sent-tag">Enviado ✓</span>' : ''}`;

      return `
        <div class="p-table-row">
          <div>
            <div class="p-row-name">${escapeHtml(p.nome)}</div>
            ${p.whatsapp ? `<div class="p-row-sub">${escapeHtml(p.whatsapp)}</div>` : ''}
          </div>
          <div class="p-row-status">${statusHtml}</div>
          <div class="p-row-actions">
            <a href="${wppHref}" target="_blank" rel="noopener noreferrer" class="btn-action-send" data-send-p="${escapeHtml(p.id)}">Enviar link</a>
            <button type="button" class="btn-action-copy" data-copy-link="${escapeHtml(link)}">Copiar link</button>
            <button type="button" class="btn-more" aria-label="Mais opções" data-toggle-menu="${escapeHtml(p.id)}">
              <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
            </button>
            <div class="row-menu-popover" id="menu-${escapeHtml(p.id)}">
              <button type="button" class="row-menu-item" data-copy-link="${escapeHtml(link)}">Copiar link</button>
              <button type="button" class="row-menu-item" data-edit-p="${escapeHtml(p.id)}">Editar</button>
              <button type="button" class="row-menu-item danger" data-del-p="${escapeHtml(p.id)}" data-del-name="${escapeHtml(p.nome)}">Excluir</button>
            </div>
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
      el.restrictionsList.innerHTML = `<p class="helper-copy" style="text-align:center;">Nenhuma restrição cadastrada.</p>`;
      return;
    }

    el.restrictionsList.innerHTML = restrictions.map((r) => `
      <div class="rest-item">
        <div>
          <strong>${escapeHtml(r.nomeA)}</strong> ⇄ <strong>${escapeHtml(r.nomeB)}</strong>
          ${r.motivo ? `<div class="p-row-sub">${escapeHtml(r.motivo)}</div>` : ''}
        </div>
        <button type="button" class="btn-action-copy" style="color:var(--danger); border-color:var(--danger);" data-del-rest="${r.index}">Remover</button>
      </div>
    `).join('');
  }

  /* =======================================================================
     EVENTOS & MODAIS
     ======================================================================= */

  function closeAllMenus() {
    document.querySelectorAll('.row-menu-popover.open').forEach((m) => m.classList.remove('open'));
  }

  function bindEvents() {
    el.btnOpenAdmin.addEventListener('click', openAdminFlow);
    el.btnHeaderAdmin.addEventListener('click', openAdminFlow);
    el.btnHeaderLogout.addEventListener('click', () => {
      state.adminPassword = '';
      sessionStorage.removeItem(SESSION_PWD_KEY);
      loadHomeView();
    });
    el.btnAdminViewHome.addEventListener('click', loadHomeView);
    el.btnLoginBack.addEventListener('click', loadHomeView);
    el.formAdminLogin.addEventListener('submit', handleAdminLogin);

    // Participante
    el.btnRevealFriend.addEventListener('click', handleRevealClick);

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

    // Participantes CRUD & Menus
    el.btnGoQuickSend.addEventListener('click', () => {
      const drawTabBtn = document.querySelector('.admin-tab[data-tab="draw"]');
      if (drawTabBtn) drawTabBtn.click();
    });
    el.btnOpenAddParticipant.addEventListener('click', () => openParticipantModal(null));
    el.btnPCancel.addEventListener('click', () => el.modalParticipant.classList.remove('active'));
    el.formParticipant.addEventListener('submit', handleSaveParticipantSubmit);

    el.quickSendCard.addEventListener('click', (e) => {
      const sendBtn = e.target.closest('[data-queue-send]');
      if (sendBtn) {
        const pid = sendBtn.dataset.queueSend;
        setTimeout(() => markAsSent(pid), 150);
        return;
      }
      const skipBtn = e.target.closest('[data-queue-skip]');
      if (skipBtn) {
        markAsSent(skipBtn.dataset.queueSkip);
        return;
      }
      if (e.target.closest('#btn-queue-reset')) {
        resetSentQueue();
      }
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.p-row-actions')) {
        closeAllMenus();
      }
    });

    el.participantsList.addEventListener('click', (e) => {
      const sendLinkBtn = e.target.closest('[data-send-p]');
      if (sendLinkBtn) {
        const pid = sendLinkBtn.dataset.sendP;
        setTimeout(() => markAsSent(pid), 150);
        return;
      }
      const toggleBtn = e.target.closest('[data-toggle-menu]');
      if (toggleBtn) {
        const menu = document.getElementById(`menu-${toggleBtn.dataset.toggleMenu}`);
        const wasOpen = menu && menu.classList.contains('open');
        closeAllMenus();
        if (menu && !wasOpen) menu.classList.add('open');
        return;
      }

      const copyBtn = e.target.closest('[data-copy-link]');
      if (copyBtn) {
        closeAllMenus();
        copyText(copyBtn.dataset.copyLink);
        return;
      }

      const editBtn = e.target.closest('[data-edit-p]');
      if (editBtn && state.adminData) {
        closeAllMenus();
        const p = state.adminData.participants.find((item) => item.id === editBtn.dataset.editP);
        if (p) openParticipantModal(p);
        return;
      }

      const delBtn = e.target.closest('[data-del-p]');
      if (delBtn) {
        closeAllMenus();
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
        ? 'Isso criará novos pares e limpará o status de quem já abriu. Deseja continuar?'
        : 'Todos os participantes receberão um amigo secreto respeitando as restrições.';
      openConfirmModal(title, desc, () => executeAdminAction({ action: 'runDraw' }, 'Sorteio realizado com sucesso!'));
    });

    el.btnResetDraw.addEventListener('click', () => {
      openConfirmModal(
        'Limpar Sorteio?',
        'Todos os pares sorteados e registros de visualização serão apagados.',
        () => executeAdminAction({ action: 'resetDraw' }, 'Sorteio reiniciado.')
      );
    });

    // Configurações (auto-salvar toggles de visibilidade + salvar formulário completo)
    [el.cfgShowPrefs, el.cfgShowDate, el.cfgShowValue, el.cfgShowLocation, el.cfgShowMaps].forEach((chk) => {
      chk.addEventListener('change', () => {
        executeAdminAction({
          action: 'saveConfig',
          config: {
            show_preferences: el.cfgShowPrefs.checked ? 'true' : 'false',
            show_date: el.cfgShowDate.checked ? 'true' : 'false',
            show_value: el.cfgShowValue.checked ? 'true' : 'false',
            show_location: el.cfgShowLocation.checked ? 'true' : 'false',
            show_maps: el.cfgShowMaps.checked ? 'true' : 'false'
          }
        }, 'Visibilidade atualizada!');
      });
    });

    el.btnRestoreWppTemplate.addEventListener('click', () => {
      el.cfgWppTemplate.value = DEFAULT_WPP_TEMPLATE;
      showToast('Mensagem padrão restaurada (clique em Salvar).');
    });

    el.formEventConfig.addEventListener('submit', (e) => {
      e.preventDefault();
      executeAdminAction({
        action: 'saveConfig',
        config: {
          show_preferences: el.cfgShowPrefs.checked ? 'true' : 'false',
          show_date: el.cfgShowDate.checked ? 'true' : 'false',
          show_value: el.cfgShowValue.checked ? 'true' : 'false',
          show_location: el.cfgShowLocation.checked ? 'true' : 'false',
          show_maps: el.cfgShowMaps.checked ? 'true' : 'false',
          whatsapp_template: el.cfgWppTemplate.value.trim() || DEFAULT_WPP_TEMPLATE,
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

    const colors = ['#083A28', '#8C5332', '#F3C969', '#A3AE9B'];
    const particles = Array.from({ length: 60 }, () => ({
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
      if (frame < 120) {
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
