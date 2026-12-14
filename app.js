// App Rodada RNF. Senha -> chave (PBKDF2) -> dados/acc/<hash>.bin com as chaves das pastas que essa senha abre.
// Senha do time abre tudo; senha de indústria abre só a pasta da indústria (sem metas). Dados .bin = iv(12) + AES-GCM(gzip(json)).
(() => {
  const SALT = Uint8Array.from(atob("tyrQ45sZdj7Il98UaCRI+A=="), c => c.charCodeAt(0)), ITER = 250000;
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  const imp = raw => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  LS.del("rnf_k");
  let ACC = null; try { ACC = JSON.parse(LS.get("rnf_acc") || "null"); } catch (e) {}
  window.__QUEM = () => (ACC && ACC.quem) || "";
  window.__ACC = () => ACC;
  // prazo de acesso: passada a data, apaga a senha e os dados guardados neste aparelho
  const EXPG = 1797044399000; // prazo geral (vale também para aparelhos que entraram antes do prazo existir); senha pessoal (perm) não expira
  const vencido = a => a && !a.perm && ((a.exp && Date.now() >= a.exp) || (EXPG && Date.now() >= EXPG));
  const encerra = () => { LS.del("rnf_acc"); LS.set("rnf_fim", "1"); try { caches.keys().then(ks => ks.filter(k => k.startsWith("rnf-")).forEach(k => caches.delete(k))); } catch (e) {} };
  if (vencido(ACC)) { encerra(); ACC = null; }
  const KC = {};
  const keyFor = url => { const f = (url.match(/dados\/([^/]+)\//) || [])[1]; if (!ACC || !ACC.keys[f]) return Promise.reject("sem acesso"); return KC[f] || (KC[f] = imp(unb64(ACC.keys[f]))); };
  async function dec(buf, k) {
    const pl = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, k, buf.slice(12));
    const st = new Blob([pl]).stream().pipeThrough(new DecompressionStream("gzip"));
    return JSON.parse(await new Response(st).text());
  }
  const get = async (url, k) => { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return dec(await r.arrayBuffer(), k || await keyFor(url)); };
  window.__GETJ = url => get(url);
  if (ACC && ACC.role === "ind") document.documentElement.classList.add("sup");
  // botão Sair (trocar de senha) na barra de baixo, para todos os acessos (pedido da Nati, 10/12)
  if (ACC) {
    document.addEventListener("DOMContentLoaded", () => { const bar = document.getElementById("appbar"); if (!bar) return; const b = document.createElement("button"); b.type = "button"; b.className = "ab-home"; b.style.display = "inline-flex"; b.textContent = "Sair"; b.title = "Sair e entrar com outra senha"; b.setAttribute("aria-label", "Sair e entrar com outra senha"); b.addEventListener("click", () => window.__LOCKAPP()); bar.appendChild(b); });
  }
  window.__NEEDKEY = home => {
    if (!ACC) { location.replace(home); return; }
    if (ACC.role === "ind") { const pg = location.pathname.split("/").pop(); if (pg !== ACC.forn + ".html") location.replace(ACC.forn + ".html"); }
  };
  window.__LOCKAPP = () => { LS.del("rnf_acc"); location.reload(); };
  // botão "Atualizar app": limpa o que está guardado (mantém a senha) e baixa a versão nova
  // Atualizar app: só mexe no cache se tiver internet; a versão nova é baixada inteira antes de trocar,
  // então o app nunca fica sem os dados salvos (funciona offline no evento)
  const aviso = (t, ms) => { let d = document.getElementById("upmsg"); if (!d) { d = document.createElement("div"); d.id = "upmsg"; d.setAttribute("role", "status"); d.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:80;background:#13284a;color:#fff;border:2px solid #ffd60a;border-radius:12px;padding:12px 16px;font:600 15px/1.35 'Barlow','Segoe UI',Arial,sans-serif;max-width:min(420px,92vw);text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.3)"; document.body.appendChild(d); } d.textContent = t; clearTimeout(d._t); if (ms) d._t = setTimeout(() => d.remove(), ms); };
  window.__UPDATEAPP = async () => {
    const base = location.pathname.includes("/v/") ? "../" : "./";
    let on = navigator.onLine !== false;
    if (on) { try { const r = await fetch(base + "sw.js?t=" + Date.now(), { cache: "no-store" }); on = r.ok; } catch (e) { on = false; } }
    if (!on) { aviso("Sem internet agora. O app continua funcionando com os dados já salvos. Para atualizar, conecte à internet e toque de novo.", 7000); return; }
    aviso("Procurando atualização…");
    try {
      const r = await navigator.serviceWorker.getRegistration(base);
      if (r) {
        await r.update();
        const w = r.installing || r.waiting;
        if (w) {
          aviso("Baixando a versão nova… não feche o app.");
          const ok = await new Promise(res => { if (w.state === "activated") return res(true); const t = setTimeout(() => res(false), 120000); w.addEventListener("statechange", () => { if (w.state === "activated") { clearTimeout(t); res(true); } else if (w.state === "redundant") { clearTimeout(t); res(false); } }); });
          if (!ok) { aviso("Não deu para baixar tudo (internet instável). O app continua com a versão salva. Tente de novo com internet.", 8000); return; }
        }
        aviso("App atualizado.", 1500);
        const u = new URL(location.href); u.searchParams.set("v", Date.now()); location.replace(u.toString()); return;
      }
    } catch (e) {}
    // sem service worker registrado: recarrega e deixa o app se instalar de novo
    const u = new URL(location.href); u.searchParams.set("v", Date.now()); location.replace(u.toString());
  };
  window.__TODOSOK = () => !!(ACC && ACC.keys && ACC.keys.nati);
  window.__TODOS = () => window.__TODOSOK() && localStorage.getItem("rnf_todos") === "1";
  window.__GETD = getJ => {
    if (!window.__TODOS()) return getJ("data.json");
    const w = document.createElement("div"); w.id = "todoswait"; w.textContent = "Carregando todos os clientes Nazária (17 mil CNPJs)…";
    w.style.cssText = "position:fixed;left:50%;top:40%;transform:translateX(-50%);z-index:80;background:#13284a;color:#fff;padding:14px 20px;border-radius:12px;font:600 15px 'Barlow','Segoe UI',Arial,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3)";
    (document.body || document.documentElement).appendChild(w);
    return window.__GETJ("../dados/nati/todos.json.bin").then(d => {
      const c = d.fc, n = c.l.length, f = new Array(n); let l = 0, s = 0;
      for (let i = 0; i < n; i++) { const dl = c.l[i]; if (dl) { l += dl; s = 0; } s += c.s[i]; f[i] = [l, s, c.a[i], c.b[i], c.n[i], c.t[i], c.u[i]]; }
      delete d.fc; d.f = f; d.todos = 1; w.remove(); return d;
    }).catch(e => { w.textContent = "Não consegui abrir todos os clientes. Toque no botão laranja para voltar à Rodada."; throw e; });
  };
  document.addEventListener("DOMContentLoaded", () => {
    // botão amarelo fixo no canto superior direito de todas as telas
    const b = document.createElement("button"); b.type = "button"; b.id = "upapp"; b.setAttribute("aria-label", "Atualizar app");
    b.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);right:8px;z-index:70;background:#ffd60a;color:#13284a;border:2px solid #13284a;border-radius:999px;padding:8px 14px;font:700 14px/1 'Barlow','Segoe UI',Arial,sans-serif;display:inline-flex;align-items:center;gap:6px;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/></svg>Atualizar app';
    b.addEventListener("click", () => window.__UPDATEAPP());
    document.body.appendChild(b);
    // só a senha da Nati: atalho para a tela de pedidos realizados
    window.__PEDBTN = () => { if (!(ACC && ACC.perm) || /pedidos\.html$/.test(location.pathname) || document.getElementById("pedreal")) return;
      const q = document.createElement("button"); q.type = "button"; q.id = "pedreal"; q.textContent = "📋 Pedidos realizados";
      // estilo próprio (o cssText lido do navegador vem normalizado e o replace falhava: o botão ficava em cima do Atualizar app)
      q.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 54px);right:8px;z-index:70;background:#ffffff;color:#13284a;border:2px solid #13284a;border-radius:999px;padding:8px 14px;font:700 14px/1 'Barlow','Segoe UI',Arial,sans-serif;display:inline-flex;align-items:center;gap:6px;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer";
      q.addEventListener("click", () => { location.href = (location.pathname.includes("/v/") ? "" : "v/") + "pedidos.html"; });
      document.body.appendChild(q);
    };
    window.__PEDBTN();
    // só a senha da Nati: alterna entre os clientes da Rodada e todos os clientes Nazária (pedido da Nati, 13/12)
    if (window.__TODOSOK() && /\/(cliente|painel)\.html$/.test(location.pathname)) {
      const t = document.createElement("button"); t.type = "button"; t.id = "todosbtn"; const on = window.__TODOS();
      t.innerHTML = on ? "👥 Todos os clientes <small style='font-weight:600;opacity:.8'>· voltar p/ Rodada</small>" : "👥 Só Rodada <small style='font-weight:600;opacity:.75'>· ver todos os clientes</small>";
      t.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 100px);right:8px;z-index:70;background:" + (on ? "#f2862a;color:#fff" : "#ffffff;color:#13284a") + ";border:2px solid #13284a;border-radius:999px;padding:8px 14px;font:700 14px/1 'Barlow','Segoe UI',Arial,sans-serif;display:inline-flex;align-items:center;gap:6px;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer";
      t.addEventListener("click", () => { if (on) localStorage.removeItem("rnf_todos"); else localStorage.setItem("rnf_todos", "1"); location.hash = ""; location.reload(); });
      document.body.appendChild(t);
    } else if (window.__TODOSOK() && !location.pathname.includes("/v/")) {
      // tela inicial: atalho direto para todos os clientes (abre o painel já no modo Todos)
      const t = document.createElement("button"); t.type = "button"; t.id = "todosbtn"; t.textContent = "👥 Todos os clientes Nazária";
      t.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 100px);right:8px;z-index:70;background:#f2862a;color:#fff;border:2px solid #13284a;border-radius:999px;padding:8px 14px;font:700 14px/1 'Barlow','Segoe UI',Arial,sans-serif;display:inline-flex;align-items:center;gap:6px;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer";
      t.addEventListener("click", () => { localStorage.setItem("rnf_todos", "1"); location.href = "v/painel.html"; });
      document.body.appendChild(t);
    }
  });
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) {
    const base = location.pathname.includes("/v/") ? "../" : "./";
    navigator.serviceWorker.register(base + "sw.js", { updateViaCache: "none" }).then(r => {
      // procura versão nova ao abrir e sempre que o app volta para a frente
      const up = () => { try { r.update(); } catch (e) {} };
      up(); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") up(); });
    }).catch(() => {});
    // quando a versão nova assume, recarrega a tela uma vez para mostrar a atualização
    let rl = false; const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (rl || !had) return; rl = true; location.reload(); });
  }
  window.__GATE = () => {
    const st = document.getElementById("offst");
    const go = () => {
      if (ACC.role === "ind") { location.replace("v/" + ACC.forn + ".html"); return; }
      get("dados/home/idx.bin").then(idx => { document.body.classList.remove("lockd"); window.__HOME(idx); offline(st); })
        .catch(() => { ACC = null; LS.del("rnf_acc"); });
    };
    if (ACC) { go(); return; }
    const f = document.getElementById("gatef"), m = document.getElementById("gatemsg");
    if (LS.get("rnf_fim")) m.textContent = "Acesso encerrado. O período de consulta da Rodada terminou.";
    f.addEventListener("submit", async e => {
      e.preventDefault(); m.textContent = "Conferindo…";
      try {
        const pw = document.getElementById("gatepw").value.trim();
        const bk = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
        const raw = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: SALT, iterations: ITER }, bk, 256);
        const nm = hex(await crypto.subtle.digest("SHA-256", raw)).slice(0, 24);
        let acc;
        try { acc = await get("dados/acc/" + nm + ".bin", await imp(raw)); } catch (err) {
          // celular costuma pôr a 1ª letra maiúscula: tenta também tudo minúsculo
          if (pw !== pw.toLowerCase()) { try { const raw2 = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: SALT, iterations: ITER }, await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.toLowerCase()), "PBKDF2", false, ["deriveBits"]), 256); acc = await get("dados/acc/" + hex(await crypto.subtle.digest("SHA-256", raw2)).slice(0, 24) + ".bin", await imp(raw2)); } catch (e2) {} }
          if (!acc) { m.textContent = navigator.onLine === false ? "Sem internet: na primeira vez o app precisa de conexão." : "Senha incorreta."; return; }
        }
        if (vencido(acc)) { m.textContent = "Acesso encerrado. O período de consulta da Rodada terminou."; return; }
        LS.del("rnf_fim"); ACC = acc; LS.set("rnf_acc", JSON.stringify(acc)); m.textContent = ""; try { window.__PEDBTN && window.__PEDBTN(); } catch (e) {} go();
      } catch (err) { m.textContent = "Não foi possível entrar neste aparelho."; }
    });
  };
  async function offline(st) {
    if (!st) return;
    if (!("caches" in window) || !/^https?:/.test(location.protocol)) { st.textContent = ""; return; }
    const chk = async () => { const r = await caches.match("dados/full/mm.json.bin", { ignoreSearch: true }).catch(() => null); st.textContent = r ? "✓ Pronto para usar sem internet neste aparelho" : "Baixando os dados para usar sem internet… deixe o app aberto com conexão por alguns minutos."; st.className = r ? "ok" : ""; return !!r; };
    if (!(await chk())) { const t = setInterval(async () => { if (await chk()) clearInterval(t); }, 3000); }
  }
})();
