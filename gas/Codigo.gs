/**
 * Célula Esperança — Amigo Chocolate
 * Backend API (Google Apps Script + Google Sheets)
 *
 * Planilha gerada e mantida automaticamente com 4 abas:
 * - Config: Configurações do evento e senha de administrador
 * - Participantes: Cadastro, preferências, tokens e status de visualização
 * - Restricoes: Pares que não podem se tirar (ex: casais, familiares)
 * - Sorteio: Pares sorteados com alvo ofuscado para preservar o sigilo
 */

const SHEET_CONFIG = 'Config';
const SHEET_PARTICIPANTS = 'Participantes';
const SHEET_RESTRICTIONS = 'Restricoes';
const SHEET_DRAW = 'Sorteio';

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || 'getPublicEvent';

    ensureSetup_();

    if (action === 'ping') {
      return jsonResponse_({ ok: true, message: 'API Amigo Chocolate ativa' });
    }

    if (action === 'getPublicEvent') {
      const cfg = getConfigMap_();
      return jsonResponse_({ ok: true, event: publicEvent_(cfg) });
    }

    if (action === 'getParticipant') {
      const token = (params.t || '').trim();
      if (!token) {
        return jsonResponse_({ ok: false, error: 'Link inválido ou sem token de acesso.' });
      }
      return jsonResponse_(handleGetParticipant_(token));
    }

    return jsonResponse_({ ok: false, error: 'Ação GET desconhecida.' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    ensureSetup_();

    let payload = {};
    if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    }

    const action = payload.action || '';

    // Ações do Participante (autenticado pelo token único)
    if (action === 'reveal') {
      return jsonResponse_(handleReveal_(payload.token));
    }
    if (action === 'updateMyPrefs') {
      return jsonResponse_(handleUpdateMyPrefs_(payload));
    }

    // Ações do Administrador (autenticado por senha)
    if (!verifyAdminPassword_(payload.password)) {
      return jsonResponse_({ ok: false, error: 'Senha de organizador incorreta.', unauthorized: true });
    }

    if (action === 'adminLogin') {
      return jsonResponse_({ ok: true, data: getAdminState_() });
    }
    if (action === 'saveConfig') {
      return jsonResponse_(handleSaveConfig_(payload.config || {}));
    }
    if (action === 'saveParticipant') {
      return jsonResponse_(handleSaveParticipant_(payload.participant || {}));
    }
    if (action === 'deleteParticipant') {
      return jsonResponse_(handleDeleteParticipant_(payload.id));
    }
    if (action === 'saveRestriction') {
      return jsonResponse_(handleSaveRestriction_(payload.idA, payload.idB, payload.motivo));
    }
    if (action === 'deleteRestriction') {
      return jsonResponse_(handleDeleteRestriction_(payload.index));
    }
    if (action === 'runDraw') {
      return jsonResponse_(handleRunDraw_());
    }
    if (action === 'resetDraw') {
      return jsonResponse_(handleResetDraw_());
    }

    return jsonResponse_({ ok: false, error: 'Ação POST desconhecida.' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

/* =========================================================================
   INICIALIZAÇÃO AUTOMÁTICA DA PLANILHA
   ========================================================================= */

function ensureSetup_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Config
  let shCfg = ss.getSheetByName(SHEET_CONFIG);
  if (!shCfg) {
    shCfg = ss.insertSheet(SHEET_CONFIG);
    shCfg.getRange(1, 1, 1, 2).setValues([['Chave', 'Valor']]).setFontWeight('bold');
    const defaults = [
      ['admin_password', 'esperanca2026'],
      ['secret_salt', generateToken_(16)],
      ['event_title', 'Amigo Chocolate — Célula Esperança'],
      ['event_date', 'Sábado às 19:30h'],
      ['event_location', 'Rua Marieta Honorato de Oliveira, 68 — Palmital, Santa Luzia'],
      ['event_maps_url', 'https://www.google.com/maps/search/?api=1&query=Rua+Marieta+Honorato+de+Oliveira,+68+-+Palmital+-+Santa+Luzia'],
      ['suggested_value', 'R$ 30,00 a R$ 50,00'],
      ['event_notes', 'Capriche na escolha do chocolate e traga com carinho para celebrarmos juntos!'],
      ['show_preferences', 'true'],
      ['show_date', 'true'],
      ['show_value', 'true'],
      ['show_location', 'true'],
      ['show_maps', 'true'],
      ['whatsapp_template', 'A paz, {nome}! Tudo bem?\nPassando pra avisar que está chegando o Amigo Chocolate da nossa célula.\nAcesse o link para descobrir quem você tirou, qualquer dificuldade é só chamar:\n\n{link}'],
      ['draw_status', 'PENDENTE'],
      ['draw_timestamp', '']
    ];
    shCfg.getRange(2, 1, defaults.length, 2).setValues(defaults);
    shCfg.setFrozenRows(1);
    shCfg.autoResizeColumns(1, 2);
  }

  // 2. Participantes
  let shPart = ss.getSheetByName(SHEET_PARTICIPANTS);
  if (!shPart) {
    shPart = ss.insertSheet(SHEET_PARTICIPANTS);
    shPart.getRange(1, 1, 1, 7)
      .setValues([['ID', 'Nome', 'WhatsApp', 'Preferencia', 'Alergias', 'Token', 'Abriu_Em']])
      .setFontWeight('bold');
    shPart.setFrozenRows(1);
  }

  // 3. Restricoes
  let shRest = ss.getSheetByName(SHEET_RESTRICTIONS);
  if (!shRest) {
    shRest = ss.insertSheet(SHEET_RESTRICTIONS);
    shRest.getRange(1, 1, 1, 5)
      .setValues([['ID_A', 'Nome_A', 'ID_B', 'Nome_B', 'Motivo']])
      .setFontWeight('bold');
    shRest.setFrozenRows(1);
  }

  // 4. Sorteio
  let shDraw = ss.getSheetByName(SHEET_DRAW);
  if (!shDraw) {
    shDraw = ss.insertSheet(SHEET_DRAW);
    shDraw.getRange(1, 1, 1, 3)
      .setValues([['Giver_ID', 'Giver_Nome', 'Target_Ofuscado']])
      .setFontWeight('bold');
    shDraw.setFrozenRows(1);
  }

  // Remover aba padrão vazia ("Página1" ou "Sheet1") se todas as 4 abas já existem
  const defaultNames = ['Página1', 'Sheet1'];
  defaultNames.forEach(function (name) {
    const def = ss.getSheetByName(name);
    if (def && ss.getSheets().length > 4) {
      ss.deleteSheet(def);
    }
  });
}

/* =========================================================================
   HELPERS DE DADOS & OFUSCAÇÃO
   ========================================================================= */

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function generateToken_(len) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function obfuscate_(plainText, key) {
  const bytes = Utilities.newBlob(plainText).getBytes();
  const keyBytes = Utilities.newBlob(key).getBytes();
  const out = [];
  for (let i = 0; i < bytes.length; i++) {
    out.push((bytes[i] ^ keyBytes[i % keyBytes.length]) & 0xff);
  }
  return Utilities.base64EncodeWebSafe(out);
}

function deobfuscate_(encoded, key) {
  const bytes = Utilities.base64DecodeWebSafe(encoded);
  const keyBytes = Utilities.newBlob(key).getBytes();
  const out = [];
  for (let i = 0; i < bytes.length; i++) {
    out.push((bytes[i] ^ keyBytes[i % keyBytes.length]) & 0xff);
  }
  return Utilities.newBlob(out).getDataAsString();
}

function getConfigMap_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET_CONFIG);
  const rows = sh.getDataRange().getValues();
  const map = {};
  for (let i = 1; i < rows.length; i++) {
    const k = String(rows[i][0] || '').trim();
    if (k) {
      const raw = rows[i][1];
      if (raw === false) {
        map[k] = 'false';
      } else if (raw === true) {
        map[k] = 'true';
      } else {
        map[k] = raw === null || raw === undefined ? '' : String(raw);
      }
    }
  }
  return map;
}

function setConfigValues_(updates) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET_CONFIG);
  const rows = sh.getDataRange().getValues();
  const rowByKey = {};
  for (let i = 1; i < rows.length; i++) {
    const k = String(rows[i][0] || '').trim();
    if (k) rowByKey[k] = i + 1;
  }
  Object.keys(updates).forEach(function (k) {
    const val = updates[k] === undefined || updates[k] === null ? '' : String(updates[k]);
    if (rowByKey[k]) {
      sh.getRange(rowByKey[k], 2).setValue(val);
    } else {
      sh.appendRow([k, val]);
    }
  });
}

function publicEvent_(cfg) {
  const defaultWpp = 'A paz, {nome}! Tudo bem?\nPassando pra avisar que está chegando o Amigo Chocolate da nossa célula.\nAcesse o link para descobrir quem você tirou, qualquer dificuldade é só chamar:\n\n{link}';
  let wppTpl = cfg.whatsapp_template || defaultWpp;
  if (wppTpl.indexOf('\uFFFD') !== -1 || wppTpl.indexOf('Oi, {nome}!') === 0) {
    wppTpl = defaultWpp;
  }
  return {
    event_title: cfg.event_title || 'Amigo Chocolate — Célula Esperança',
    event_date: cfg.event_date || '',
    event_location: cfg.event_location || '',
    event_maps_url: cfg.event_maps_url || '',
    suggested_value: cfg.suggested_value || '',
    event_notes: cfg.event_notes || '',
    show_preferences: String(cfg.show_preferences).toLowerCase() !== 'false' ? 'true' : 'false',
    show_date: String(cfg.show_date).toLowerCase() !== 'false' ? 'true' : 'false',
    show_value: String(cfg.show_value).toLowerCase() !== 'false' ? 'true' : 'false',
    show_location: String(cfg.show_location).toLowerCase() !== 'false' ? 'true' : 'false',
    show_maps: String(cfg.show_maps).toLowerCase() !== 'false' ? 'true' : 'false',
    whatsapp_template: wppTpl,
    draw_status: cfg.draw_status || 'PENDENTE',
    draw_timestamp: cfg.draw_timestamp || ''
  };
}

function verifyAdminPassword_(pwd) {
  if (!pwd) return false;
  const cfg = getConfigMap_();
  return String(pwd) === String(cfg.admin_password || 'esperanca2026');
}

function getParticipantsList_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET_PARTICIPANTS);
  const rows = sh.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const id = String(rows[i][0] || '').trim();
    if (!id) continue;
    list.push({
      rowIndex: i + 1,
      id: id,
      nome: String(rows[i][1] || '').trim(),
      whatsapp: String(rows[i][2] || '').trim(),
      preferencia: String(rows[i][3] || '').trim(),
      alergias: String(rows[i][4] || '').trim(),
      token: String(rows[i][5] || '').trim(),
      abriuEm: rows[i][6] ? String(rows[i][6]) : ''
    });
  }
  return list;
}

function getRestrictionsList_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET_RESTRICTIONS);
  const rows = sh.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const idA = String(rows[i][0] || '').trim();
    const idB = String(rows[i][2] || '').trim();
    if (!idA || !idB) continue;
    list.push({
      index: i + 1,
      idA: idA,
      nomeA: String(rows[i][1] || '').trim(),
      idB: idB,
      nomeB: String(rows[i][3] || '').trim(),
      motivo: String(rows[i][4] || '').trim()
    });
  }
  return list;
}

function findDrawTarget_(giver, participants, cfg) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET_DRAW);
  const rows = sh.getDataRange().getValues();
  const key = (cfg.secret_salt || '') + giver.token;

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === giver.id) {
      const obf = String(rows[i][2] || '').trim();
      if (!obf) return null;
      const targetId = deobfuscate_(obf, key);
      for (let j = 0; j < participants.length; j++) {
        if (participants[j].id === targetId) {
          return participants[j];
        }
      }
    }
  }
  return null;
}

/* =========================================================================
   HANDLERS DO PARTICIPANTE
   ========================================================================= */

function handleGetParticipant_(token) {
  const cfg = getConfigMap_();
  const participants = getParticipantsList_();
  const p = participants.find(function (item) { return item.token === token; });

  if (!p) {
    return { ok: false, error: 'Participante não encontrado. Verifique se o link está completo.' };
  }

  const rouletteNames = participants
    .filter(function (item) { return item.id !== p.id; })
    .map(function (item) { return item.nome; });

  const alreadyRevealed = Boolean(p.abriuEm);
  let target = null;

  if (cfg.draw_status === 'SORTEADO' && alreadyRevealed) {
    const tObj = findDrawTarget_(p, participants, cfg);
    if (tObj) {
      target = {
        nome: tObj.nome,
        preferencia: tObj.preferencia,
        alergias: tObj.alergias
      };
    }
  }

  return {
    ok: true,
    participant: {
      id: p.id,
      nome: p.nome,
      preferencia: p.preferencia,
      alergias: p.alergias,
      abriuEm: p.abriuEm
    },
    event: publicEvent_(cfg),
    drawStatus: cfg.draw_status || 'PENDENTE',
    alreadyRevealed: alreadyRevealed,
    rouletteNames: rouletteNames,
    target: target
  };
}

function handleReveal_(token) {
  if (!token) {
    return { ok: false, error: 'Token ausente.' };
  }
  const cfg = getConfigMap_();
  if (cfg.draw_status !== 'SORTEADO') {
    return { ok: false, error: 'O sorteio ainda não foi realizado pelo organizador.' };
  }

  const participants = getParticipantsList_();
  const p = participants.find(function (item) { return item.token === token; });
  if (!p) {
    return { ok: false, error: 'Participante não encontrado.' };
  }

  const target = findDrawTarget_(p, participants, cfg);
  if (!target) {
    return { ok: false, error: 'Par sorteado não encontrado. Peça ao organizador para verificar.' };
  }

  // Registrar timestamp de visualização se for a primeira vez
  let abriuEm = p.abriuEm;
  if (!abriuEm) {
    abriuEm = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    const shPart = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PARTICIPANTS);
    shPart.getRange(p.rowIndex, 7).setValue(abriuEm);
  }

  return {
    ok: true,
    abriuEm: abriuEm,
    target: {
      nome: target.nome,
      preferencia: target.preferencia,
      alergias: target.alergias
    }
  };
}

function handleUpdateMyPrefs_(payload) {
  const token = (payload.token || '').trim();
  if (!token) return { ok: false, error: 'Token inválido.' };

  const participants = getParticipantsList_();
  const p = participants.find(function (item) { return item.token === token; });
  if (!p) return { ok: false, error: 'Participante não encontrado.' };

  const pref = String(payload.preferencia || '').trim();
  const alerg = String(payload.alergias || '').trim();

  const shPart = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PARTICIPANTS);
  shPart.getRange(p.rowIndex, 4).setValue(pref);
  shPart.getRange(p.rowIndex, 5).setValue(alerg);

  return {
    ok: true,
    preferencia: pref,
    alergias: alerg
  };
}

/* =========================================================================
   HANDLERS DO ADMINISTRADOR
   ========================================================================= */

function getAdminState_() {
  const cfg = getConfigMap_();
  const participants = getParticipantsList_();
  const restrictions = getRestrictionsList_();

  const revealedCount = participants.filter(function (p) { return Boolean(p.abriuEm); }).length;

  return {
    config: publicEvent_(cfg),
    participants: participants.map(function (p) {
      return {
        id: p.id,
        nome: p.nome,
        whatsapp: p.whatsapp,
        preferencia: p.preferencia,
        alergias: p.alergias,
        token: p.token,
        abriuEm: p.abriuEm
      };
    }),
    restrictions: restrictions,
    stats: {
      totalParticipants: participants.length,
      totalRestrictions: restrictions.length,
      revealedCount: revealedCount
    }
  };
}

function handleSaveConfig_(newCfg) {
  const allowed = [
    'event_title',
    'event_date',
    'event_location',
    'event_maps_url',
    'suggested_value',
    'event_notes',
    'show_preferences',
    'show_date',
    'show_value',
    'show_location',
    'show_maps',
    'whatsapp_template'
  ];
  const updates = {};
  allowed.forEach(function (k) {
    if (newCfg[k] !== undefined) {
      updates[k] = String(newCfg[k]).trim();
    }
  });
  if (newCfg.new_password && String(newCfg.new_password).trim().length >= 4) {
    updates.admin_password = String(newCfg.new_password).trim();
  }
  setConfigValues_(updates);
  return { ok: true, data: getAdminState_() };
}

function handleSaveParticipant_(pInput) {
  const nome = String(pInput.nome || '').trim();
  if (!nome) return { ok: false, error: 'O nome do participante é obrigatório.' };

  const whatsapp = String(pInput.whatsapp || '').replace(/\D/g, '');
  const preferencia = String(pInput.preferencia || '').trim();
  const alergias = String(pInput.alergias || '').trim();

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shPart = ss.getSheetByName(SHEET_PARTICIPANTS);
  const participants = getParticipantsList_();

  if (pInput.id) {
    const existing = participants.find(function (item) { return item.id === pInput.id; });
    if (!existing) return { ok: false, error: 'Participante não encontrado para edição.' };
    shPart.getRange(existing.rowIndex, 2, 1, 4).setValues([[nome, whatsapp, preferencia, alergias]]);
    return { ok: true, data: getAdminState_() };
  }

  // Novo participante: gerar ID sequencial e token secreto
  let maxNum = 0;
  participants.forEach(function (item) {
    const m = /^P(\d+)$/.exec(item.id);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  const newId = 'P' + ('000' + (maxNum + 1)).slice(-3);
  const token = generateToken_(12);

  shPart.appendRow([newId, nome, whatsapp, preferencia, alergias, token, '']);

  // Se já havia sorteio anterior, resetar para garantir inclusão justa do novo participante
  const cfg = getConfigMap_();
  if (cfg.draw_status === 'SORTEADO') {
    clearDrawData_();
  }

  return { ok: true, data: getAdminState_() };
}

function handleDeleteParticipant_(id) {
  if (!id) return { ok: false, error: 'ID inválido.' };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shPart = ss.getSheetByName(SHEET_PARTICIPANTS);
  const participants = getParticipantsList_();
  const existing = participants.find(function (item) { return item.id === id; });

  if (!existing) return { ok: false, error: 'Participante não encontrado.' };

  shPart.deleteRow(existing.rowIndex);

  // Limpar restrições vinculadas a esse participante
  const shRest = ss.getSheetByName(SHEET_RESTRICTIONS);
  const restRows = shRest.getDataRange().getValues();
  for (let i = restRows.length - 1; i >= 1; i--) {
    if (String(restRows[i][0]).trim() === id || String(restRows[i][2]).trim() === id) {
      shRest.deleteRow(i + 1);
    }
  }

  clearDrawData_();
  return { ok: true, data: getAdminState_() };
}

function handleSaveRestriction_(idA, idB, motivo) {
  if (!idA || !idB || idA === idB) {
    return { ok: false, error: 'Selecione duas pessoas diferentes para criar uma restrição.' };
  }
  const participants = getParticipantsList_();
  const pA = participants.find(function (p) { return p.id === idA; });
  const pB = participants.find(function (p) { return p.id === idB; });
  if (!pA || !pB) {
    return { ok: false, error: 'Participantes não encontrados.' };
  }

  const restrictions = getRestrictionsList_();
  const exists = restrictions.some(function (r) {
    return (r.idA === idA && r.idB === idB) || (r.idA === idB && r.idB === idA);
  });
  if (exists) {
    return { ok: false, error: 'Essa restrição já está cadastrada.' };
  }

  const shRest = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_RESTRICTIONS);
  shRest.appendRow([pA.id, pA.nome, pB.id, pB.nome, String(motivo || 'Casal / Família').trim()]);

  return { ok: true, data: getAdminState_() };
}

function handleDeleteRestriction_(rowIndex) {
  const idx = parseInt(rowIndex, 10);
  if (!idx || idx < 2) return { ok: false, error: 'Restrição inválida.' };
  const shRest = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_RESTRICTIONS);
  if (idx <= shRest.getLastRow()) {
    shRest.deleteRow(idx);
  }
  return { ok: true, data: getAdminState_() };
}

function clearDrawData_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shDraw = ss.getSheetByName(SHEET_DRAW);
  if (shDraw.getLastRow() > 1) {
    shDraw.deleteRows(2, shDraw.getLastRow() - 1);
  }

  const shPart = ss.getSheetByName(SHEET_PARTICIPANTS);
  if (shPart.getLastRow() > 1) {
    shPart.getRange(2, 7, shPart.getLastRow() - 1, 1).clearContent();
  }

  setConfigValues_({
    draw_status: 'PENDENTE',
    draw_timestamp: ''
  });
}

function handleResetDraw_() {
  clearDrawData_();
  return { ok: true, data: getAdminState_() };
}

function handleRunDraw_() {
  const participants = getParticipantsList_();
  if (participants.length < 2) {
    return { ok: false, error: 'É necessário ter pelo menos 2 participantes cadastrados para realizar o sorteio.' };
  }

  const restrictions = getRestrictionsList_();
  const forbidden = {};
  participants.forEach(function (p) {
    forbidden[p.id] = {};
    forbidden[p.id][p.id] = true; // Nunca tirar a si mesmo
  });
  restrictions.forEach(function (r) {
    if (forbidden[r.idA]) forbidden[r.idA][r.idB] = true;
    if (forbidden[r.idB]) forbidden[r.idB][r.idA] = true;
  });

  const ids = participants.map(function (p) { return p.id; });
  const n = ids.length;

  // Ordenar participantes pelos mais restritos primeiro (heurística MRV) para garantir velocidade
  const order = ids.slice().sort(function (a, b) {
    return Object.keys(forbidden[b]).length - Object.keys(forbidden[a]).length;
  });

  const assignment = {};
  const used = {};
  let steps = 0;
  const MAX_STEPS = 20000;

  function shuffle_(arr) {
    const copyArr = arr.slice();
    for (let i = copyArr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copyArr[i];
      copyArr[i] = copyArr[j];
      copyArr[j] = tmp;
    }
    return copyArr;
  }

  function backtrack(idx) {
    if (steps++ > MAX_STEPS) return false;
    if (idx === n) return true;

    const giverId = order[idx];
    const candidates = shuffle_(ids).filter(function (candId) {
      return !used[candId] && !forbidden[giverId][candId];
    });

    for (let i = 0; i < candidates.length; i++) {
      const targetId = candidates[i];
      used[targetId] = true;
      assignment[giverId] = targetId;
      if (backtrack(idx + 1)) return true;
      delete used[targetId];
      delete assignment[giverId];
    }
    return false;
  }

  if (!backtrack(0)) {
    return {
      ok: false,
      error: 'Não foi possível gerar um sorteio válido com as restrições atuais. Verifique se há participantes com restrições excessivas.'
    };
  }

  // Salvar pares ofuscados na aba Sorteio e limpar status de visualização
  clearDrawData_();

  const cfg = getConfigMap_();
  const salt = cfg.secret_salt || generateToken_(16);
  if (!cfg.secret_salt) {
    setConfigValues_({ secret_salt: salt });
  }

  const drawRows = participants.map(function (giver) {
    const targetId = assignment[giver.id];
    const obf = obfuscate_(targetId, salt + giver.token);
    return [giver.id, giver.nome, obf];
  });

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shDraw = ss.getSheetByName(SHEET_DRAW);
  shDraw.getRange(2, 1, drawRows.length, 3).setValues(drawRows);

  const nowStr = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  setConfigValues_({
    draw_status: 'SORTEADO',
    draw_timestamp: nowStr
  });

  return { ok: true, data: getAdminState_() };
}
