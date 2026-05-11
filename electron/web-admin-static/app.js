(function () {
  'use strict';
  let TOKEN = null;
  // Stato del riavvio in corso. Persistito su sessionStorage per sopravvivere
  // al refresh automatico della pagina mentre il servizio è giù.
  const RESTART_KEY = 'cn_agent_restart_state';
  let restartState = loadRestartState();
  let restartTimerId = null;
  let restartPollId = null;

  function loadRestartState() {
    try {
      const raw = sessionStorage.getItem(RESTART_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      // Scarta stati vecchi (>5 min)
      if (!s.startedAt || Date.now() - s.startedAt > 5 * 60 * 1000) {
        sessionStorage.removeItem(RESTART_KEY);
        return null;
      }
      return s;
    } catch { return null; }
  }
  function saveRestartState(s) {
    try {
      if (s) sessionStorage.setItem(RESTART_KEY, JSON.stringify(s));
      else sessionStorage.removeItem(RESTART_KEY);
    } catch { /* ignore */ }
  }

  const $ = (id) => document.getElementById(id);
  const badge = $('badge-status');

  function setBadge(text, cls) {
    badge.textContent = text;
    badge.className = 'badge ' + (cls || 'muted');
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (TOKEN) headers['X-Admin-Token'] = TOKEN;
    const res = await fetch(path, Object.assign({}, opts, { headers }));
    const ct = res.headers.get('content-type') || '';
    const body = ct.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) throw Object.assign(new Error((body && body.error) || ('HTTP ' + res.status)), { body });
    return body;
  }

  function fmtUptime(sec) {
    if (sec == null) return '—';
    const s = Math.floor(sec);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (d) return `${d}g ${h}h ${m}m`;
    if (h) return `${h}h ${m}m`;
    return `${m}m ${s % 60}s`;
  }

  async function refreshStatus() {
    try {
      const st = await api('/api/status');
      // Mostra il pannello "Attivazione" solo se l'agent NON è ancora attivato.
      // Dopo pre-attivazione CLI installer (/CODE=...) il pannello resta nascosto.
      const panelActivate = document.getElementById('panel-activate');
      if (panelActivate) {
        const needsActivation = !st.agent_id;
        panelActivate.hidden = !needsActivation;
      }
      $('st-agent-id').textContent = st.agent_id || '— non attivato —';
      $('st-company').textContent = st.company_id || '—';
      $('st-connected').textContent = st.connected ? 'sì' : 'no';
      $('st-version').textContent = st.version || '—';
      $('st-mode').textContent = st.mode || 'headless';
      $('st-uptime').textContent = fmtUptime(st.uptime);
      $('st-ram').textContent = st.memory_mb != null ? st.memory_mb + ' MB' : '—';
      $('st-devices').textContent = st.knownDevices ?? '0';
      $('st-scanning').textContent = st.isScanning ? 'in corso' : 'inattiva';
      $('badge-version').textContent = 'v' + (st.version || '—');
      if (st.connected) setBadge('connesso', 'ok');
      else if (st.agent_id) setBadge('offline', 'err');
      else setBadge('non attivato', 'warn');
    } catch (e) {
      setBadge('errore', 'err');
    }
  }

  async function refreshLogs() {
    try {
      const { logs = [] } = await api('/api/logs');
      $('logs').textContent = logs.slice(-200).join('\n') || '—';
      $('logs').scrollTop = $('logs').scrollHeight;
    } catch { /* ignore */ }
  }

  async function refreshDevices() {
    try {
      const { devices = [] } = await api('/api/devices');
      const body = $('dev-body');
      if (!devices.length) {
        body.innerHTML = '<tr><td colspan="4" class="empty">Nessun dispositivo rilevato.</td></tr>';
        return;
      }
      body.innerHTML = devices.slice(0, 200).map((d) => `
        <tr>
          <td>${escapeHtml(d.ip || '—')}</td>
          <td>${escapeHtml(d.model || d.brand || '—')}</td>
          <td>${escapeHtml(d.serial || '—')}</td>
          <td>${escapeHtml(d.last_seen_at || d.last_seen || d.updated_at || '—')}</td>
        </tr>`).join('');
    } catch { /* ignore */ }
  }

  async function refreshSupervisor() {
    try {
      const sup = await api('/api/supervisor');
      $('sv-installed').textContent = sup.installed ? 'installato' : 'NON installato';
      $('sv-state').textContent = sup.state || '—';
      $('sv-managed-pid').textContent = sup.managed_pid != null ? sup.managed_pid : '—';
      $('sv-current-pid').textContent = sup.current_pid != null ? sup.current_pid : '—';
      $('sv-supervised').textContent = sup.is_supervised ? 'sì (riavvio automatico attivo)' : 'no';
      const lr = sup.last_restart;
      if (lr) {
        const when = new Date(lr.requested_at);
        const ago = Math.max(0, Math.round((Date.now() - when.getTime()) / 1000));
        const agoStr = ago < 60 ? `${ago}s fa` : ago < 3600 ? `${Math.round(ago/60)}m fa` : `${Math.round(ago/3600)}h fa`;
        $('sv-last-restart').textContent = `${when.toLocaleString()} (${agoStr}) · ${lr.mode}`;
        $('sv-prev-pid').textContent = lr.previous_pid != null ? lr.previous_pid : '—';
        $('sv-req-by').textContent = `${lr.requested_by || '—'} · ${lr.remote_addr || '—'}`;
      } else {
        $('sv-last-restart').textContent = 'nessun riavvio recente';
        $('sv-prev-pid').textContent = '—';
        $('sv-req-by').textContent = '—';
      }
      const notes = $('sv-notes');
      notes.textContent = sup.notes || '';
      if (!sup.installed) notes.className = 'msg err';
      else if (!sup.is_supervised) notes.className = 'msg warn';
      else notes.className = 'msg ok';
      // Adatta il tooltip del pulsante Riavvia in base allo stato.
      const btn = $('btn-restart');
      if (btn && !restartState) {
        if (sup.is_supervised) {
          btn.title = 'Riavvia il servizio Windows "CN Agent Service" (sc stop && sc start). Tempo previsto ~10s.';
        } else if (sup.installed) {
          btn.title = 'Servizio installato ma questo processo non è quello gestito. Termina il processo: il servizio è già attivo con PID ' + (sup.managed_pid ?? '?');
        } else {
          btn.title = 'Servizio Windows non installato — al riavvio dovrai rilanciare manualmente l\'agent. Esegui repair-service.bat per installare il supervisor.';
        }
      }
    } catch { /* ignore */ }
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  async function onActivate(ev) {
    ev.preventDefault();
    const msg = $('activate-msg');
    const code = $('inp-code').value.trim();
    msg.textContent = '';
    msg.className = 'msg';
    $('btn-activate').disabled = true;
    try {
      await api('/api/activate', { method: 'POST', body: JSON.stringify({ code }) });
      msg.textContent = '✓ Attivazione riuscita.';
      msg.className = 'msg ok';
      $('inp-code').value = '';
      await Promise.all([refreshStatus(), refreshDevices()]);
    } catch (e) {
      msg.textContent = '✗ ' + (e.message || 'Errore sconosciuto');
      msg.className = 'msg err';
    } finally {
      $('btn-activate').disabled = false;
    }
  }

  async function onScan(mode) {
    try { await api('/api/scan', { method: 'POST', body: JSON.stringify({ mode }) }); setBadge('scansione…', 'warn'); } catch (e) { /* ignore */ }
    setTimeout(refreshStatus, 2000);
  }

  async function onLogout() {
    if (!confirm('Disconnettere l\'agent? Verrà richiesto un nuovo codice di attivazione.')) return;
    try { await api('/api/logout', { method: 'POST' }); } catch { /* ignore */ }
    await refreshStatus();
  }

  async function onRestart() {
    if (restartState) return; // già in corso
    if (!confirm('Riavviare l\'agent?\n\nIl processo verrà terminato. Se è gestito da un servizio Windows / task scheduler verrà rilanciato automaticamente in pochi secondi. Altrimenti dovrai riavviarlo manualmente.')) return;

    let resp = null;
    try {
      resp = await api('/api/restart', { method: 'POST', body: JSON.stringify({ requested_by: 'console-locale' }) });
    } catch (e) {
      // L'API risponde 200 ma poi il processo termina: la connessione potrebbe
      // chiudersi prima che il fetch completi. Questo NON è un errore reale.
    }
    const expectedDowntime = (resp && resp.restart_info && resp.restart_info.expected_downtime_seconds) || 12;
    const maxWait = 60; // secondi totali di attesa massima
    restartState = {
      startedAt: Date.now(),
      expectedDowntime,
      maxWait,
      previousPid: (resp && resp.pid) || null,
      mode: (resp && resp.mode) || 'exit',
    };
    saveRestartState(restartState);
    startRestartCountdown();
  }

  function startRestartCountdown() {
    if (!restartState) return;
    const btn = $('btn-restart');
    if (btn) btn.disabled = true;
    // Disabilita anche gli altri pulsanti d'azione (potrebbero rispondere
    // a un PID che sta per morire).
    ['btn-scan-full', 'btn-scan-inc', 'btn-logout'].forEach((id) => {
      const b = $(id); if (b) b.disabled = true;
    });

    if (restartTimerId) clearInterval(restartTimerId);
    if (restartPollId) clearInterval(restartPollId);

    const tick = () => {
      if (!restartState) return;
      const elapsed = Math.floor((Date.now() - restartState.startedAt) / 1000);
      const remaining = Math.max(0, restartState.maxWait - elapsed);
      const expected = restartState.expectedDowntime;
      let label;
      if (elapsed < expected) {
        const left = Math.max(1, expected - elapsed);
        label = `Riavvio in corso… ~${left}s`;
        setBadge(`riavvio (${left}s)`, 'warn');
      } else {
        label = `Attendo online… ${elapsed}s / ${restartState.maxWait}s`;
        setBadge('verifica online…', 'warn');
      }
      if (btn) btn.textContent = label;

      if (remaining <= 0) {
        // Timeout: lascia il pulsante riabilitato per consentire un retry
        finishRestart(false);
      }
    };
    tick();
    restartTimerId = setInterval(tick, 1000);

    // Polling health (parte solo dopo metà del downtime atteso, per evitare
    // hit inutili mentre il servizio sta ancora chiudendo).
    const startPollAfter = Math.max(2000, (restartState.expectedDowntime * 1000) / 2);
    setTimeout(() => {
      if (!restartState) return;
      restartPollId = setInterval(async () => {
        try {
          const r = await fetch('/api/health', { cache: 'no-store' });
          if (r.ok) finishRestart(true);
        } catch { /* still down */ }
      }, 1500);
    }, startPollAfter);
  }

  function finishRestart(success) {
    if (restartTimerId) { clearInterval(restartTimerId); restartTimerId = null; }
    if (restartPollId) { clearInterval(restartPollId); restartPollId = null; }
    restartState = null;
    saveRestartState(null);
    const btn = $('btn-restart');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Riavvia agent';
    }
    ['btn-scan-full', 'btn-scan-inc', 'btn-logout'].forEach((id) => {
      const b = $(id); if (b) b.disabled = false;
    });
    if (success) {
      setBadge('online', 'ok');
      refreshAll();
    } else {
      setBadge('timeout — verifica supervisore', 'err');
      // Aggiorna comunque per mostrare lo stato reale
      refreshSupervisor();
    }
  }

  async function boot() {
    try {
      const t = await fetch('/api/token').then((r) => r.json());
      TOKEN = t && t.token;
    } catch { /* server not ready */ }

    $('form-activate').addEventListener('submit', onActivate);
    $('btn-scan-full').addEventListener('click', () => onScan('full'));
    $('btn-scan-inc').addEventListener('click', () => onScan('incremental'));
    const btnRestart = $('btn-restart');
    if (btnRestart) btnRestart.addEventListener('click', onRestart);
    $('btn-logout').addEventListener('click', onLogout);
    document.getElementById('lnk-refresh').addEventListener('click', (e) => { e.preventDefault(); refreshAll(); });

    // Se ricarico la pagina mentre era in corso un riavvio, riprendo il countdown.
    if (restartState) startRestartCountdown();

    refreshAll();
    setInterval(refreshStatus, 5000);
    setInterval(refreshLogs, 8000);
    setInterval(refreshDevices, 15000);
    setInterval(refreshSupervisor, 10000);
  }

  function refreshAll() {
    refreshStatus(); refreshLogs(); refreshDevices(); refreshSupervisor();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
