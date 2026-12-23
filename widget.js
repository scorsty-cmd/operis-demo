/*!
 * Operis AI — Embeddable Web Chat Widget v1.0
 * Kullanım: <script src="https://operisai.com.tr/widget.js" data-tenant="ISLETME_ID" async></script>
 */
(function () {
  if (window.__OPERIS_WIDGET_INIT__) return;
  window.__OPERIS_WIDGET_INIT__ = true;

  const API_BASE = "https://ai.operisai.com.tr";
  const scriptEl = document.currentScript || document.querySelector('script[src*="widget.js"]');
  const tenantId = (scriptEl && scriptEl.getAttribute("data-tenant")) || "operis-admin";
  const storageKey = "operis_wid_vid_" + tenantId;
  let visitorId = "";
  try {
    visitorId = localStorage.getItem(storageKey) || "";
    if (!visitorId) {
      visitorId = "v_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      localStorage.setItem(storageKey, visitorId);
    }
  } catch {
    visitorId = "v_" + Math.random().toString(36).slice(2, 10);
  }

  let lastMsgId = 0;
  let isOpen = false;
  let pollInterval = null;

  fetch(`${API_BASE}/api/widget/config?tenant=${encodeURIComponent(tenantId)}`)
    .then(r => r.json())
    .then(cfg => {
      if (!cfg || cfg.enabled === false) return;
      mountWidget(cfg);
    })
    .catch(() => {});

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function mountWidget(cfg) {
    const host = document.createElement("div");
    host.id = "operis-ai-widget-host";
    host.style.cssText = "position:fixed;bottom:20px;right:20px;z-index:2147483000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;";
    const shadow = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;

    shadow.innerHTML = `
      <style>
        *{box-sizing:border-box;margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
        .fab{width:58px;height:58px;border-radius:999px;border:none;cursor:pointer;background:linear-gradient(135deg,#10B981,#0E8F5C);color:#fff;box-shadow:0 12px 28px rgba(14,143,92,.38);display:flex;align-items:center;justify-content:center;font-size:24px;transition:transform .18s ease}
        .fab:hover{transform:scale(1.06)}
        .box{display:none;position:fixed;bottom:90px;right:20px;width:360px;max-width:calc(100vw - 24px);height:500px;max-height:calc(100vh - 115px);background:#fff;border-radius:20px;box-shadow:0 24px 60px rgba(11,18,32,.24);border:1px solid rgba(15,23,42,.09);flex-direction:column;overflow:hidden}
        .box.open{display:flex}
        .head{background:linear-gradient(135deg,#0B1220,#132238);color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px}
        .head-title{font-size:14.5px;font-weight:700}
        .head-sub{font-size:11.5px;color:#A7F3D0;margin-top:2px}
        .close{background:rgba(255,255,255,.12);border:none;color:#fff;width:28px;height:28px;border-radius:8px;cursor:pointer;font-size:14px}
        .msgs{flex:1;padding:14px;overflow-y:auto;background:#F8FAFC;display:flex;flex-direction:column;gap:9px}
        .m{max-width:84%;padding:9px 12px;border-radius:14px;font-size:13px;line-height:1.45;white-space:pre-wrap;word-break:break-word}
        .m.ai,.m.human{align-self:flex-start;background:#fff;border:1px solid rgba(15,23,42,.09);color:#0B1220;border-bottom-left-radius:4px}
        .m.human{border-color:rgba(217,119,6,.35);background:#FFFBEB}
        .m.user{align-self:flex-end;background:#0E8F5C;color:#fff;border-bottom-right-radius:4px}
        .form{display:flex;gap:8px;padding:10px;border-top:1px solid rgba(15,23,42,.08);background:#fff}
        .form input{flex:1;border:1px solid rgba(15,23,42,.18);border-radius:10px;padding:9px 11px;font-size:13px;outline:none}
        .form input:focus{border-color:#0E8F5C}
        .form button{background:#0E8F5C;color:#fff;border:none;border-radius:10px;padding:0 14px;font-size:13px;font-weight:700;cursor:pointer}
        .foot{text-align:center;font-size:10.5px;color:#94A3B8;padding:4px 0 6px;background:#fff}
        .foot a{color:#0E8F5C;text-decoration:none;font-weight:600}
      </style>
      <div class="box" id="opBox">
        <div class="head">
          <div>
            <div class="head-title">${escapeHtml(cfg.name || "Canlı Destek")}</div>
            <div class="head-sub">● Çevrimiçi · ${escapeHtml(cfg.working_hours || "7/24")}</div>
          </div>
          <button class="close" id="opClose" aria-label="Kapat">✕</button>
        </div>
        <div class="msgs" id="opMsgs">
          <div class="m ai">${escapeHtml(cfg.greeting || "Merhaba! Size nasıl yardımcı olabilirim?")}</div>
        </div>
        <form class="form" id="opForm">
          <input id="opInput" type="text" placeholder="Mesajınızı yazın..." autocomplete="off" />
          <button type="submit">Gönder</button>
        </form>
        <div class="foot">Powered by <a href="https://operisai.com.tr" target="_blank" rel="noopener">Operis AI</a></div>
      </div>
      <button class="fab" id="opFab" aria-label="Canlı Destek">💬</button>
    `;
    document.body.appendChild(host);

    const box = shadow.getElementById("opBox");
    const fab = shadow.getElementById("opFab");
    const closeBtn = shadow.getElementById("opClose");
    const msgs = shadow.getElementById("opMsgs");
    const form = shadow.getElementById("opForm");
    const inp = shadow.getElementById("opInput");

    function appendMsg(role, text) {
      const div = document.createElement("div");
      div.className = "m " + role;
      div.textContent = text;
      msgs.appendChild(div);
      msgs.scrollTop = msgs.scrollHeight;
    }

    function toggle() {
      isOpen = !isOpen;
      box.classList.toggle("open", isOpen);
      if (isOpen) {
        inp.focus();
        startPolling();
      } else {
        stopPolling();
      }
    }

    function startPolling() {
      stopPolling();
      pollInterval = setInterval(() => {
        if (!isOpen || lastMsgId === 0) return;
        fetch(`${API_BASE}/api/widget/poll?tenant=${encodeURIComponent(tenantId)}&visitor_id=${encodeURIComponent(visitorId)}&after_id=${lastMsgId}`)
          .then(r => r.json())
          .then(d => {
            (d.messages || []).forEach(m => {
              if (m.id > lastMsgId) {
                lastMsgId = m.id;
                appendMsg(m.role, m.content);
              }
            });
          })
          .catch(() => {});
      }, 4000);
    }

    function stopPolling() {
      if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
    }

    fab.addEventListener("click", toggle);
    closeBtn.addEventListener("click", toggle);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = inp.value.trim();
      if (!text) return;
      inp.value = "";
      appendMsg("user", text);
      fetch(`${API_BASE}/api/widget/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenant_id: tenantId, visitor_id: visitorId, text })
      })
        .then(r => r.json())
        .then(d => {
          if (d.last_id && d.last_id > lastMsgId) lastMsgId = d.last_id;
          if (d.reply) appendMsg("ai", d.reply);
        })
        .catch(() => appendMsg("ai", "Bağlantı hatası oluştu, lütfen tekrar deneyin."));
    });
  }
})();
