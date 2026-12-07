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
  // prazo de acesso: passada a data, apaga a senha e os dados guardados neste aparelho
  const EXPG = 0; // prazo geral (vale também para aparelhos que entraram antes do prazo existir); senha pessoal (perm) não expira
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
  if (ACC && ACC.role === "ind") {
    document.documentElement.classList.add("sup");
    document.addEventListener("DOMContentLoaded", () => { const bar = document.getElementById("appbar"); if (!bar) return; const b = document.createElement("button"); b.type = "button"; b.className = "ab-home"; b.style.display = "inline-flex"; b.textContent = "Sair"; b.setAttribute("aria-label", "Sair e trocar de senha"); b.addEventListener("click", () => window.__LOCKAPP()); bar.appendChild(b); });
  }
  window.__NEEDKEY = home => {
    if (!ACC) { location.replace(home); return; }
    if (ACC.role === "ind") { const pg = location.pathname.split("/").pop(); if (pg !== ACC.forn + ".html") location.replace(ACC.forn + ".html"); }
  };
  window.__LOCKAPP = () => { LS.del("rnf_acc"); location.reload(); };
  // botão "Atualizar app": limpa o que está guardado (mantém a senha) e baixa a versão nova
  window.__UPDATEAPP = async () => {
    try { document.body.style.opacity = ".5"; } catch (e) {}
    try { const ks = await caches.keys(); await Promise.all(ks.filter(k => k.startsWith("rnf-")).map(k => caches.delete(k))); } catch (e) {}
    try { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } catch (e) {}
    const u = new URL(location.href); u.searchParams.set("v", Date.now()); location.replace(u.toString());
  };
  document.addEventListener("DOMContentLoaded", () => {
    // botão amarelo fixo no canto superior direito de todas as telas
    const b = document.createElement("button"); b.type = "button"; b.id = "upapp"; b.setAttribute("aria-label", "Atualizar app");
    b.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);right:8px;z-index:70;background:#ffd60a;color:#13284a;border:2px solid #13284a;border-radius:999px;padding:8px 14px;font:700 14px/1 'Barlow','Segoe UI',Arial,sans-serif;display:inline-flex;align-items:center;gap:6px;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/></svg>Atualizar app';
    b.addEventListener("click", () => window.__UPDATEAPP());
    document.body.appendChild(b);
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
        try { acc = await get("dados/acc/" + nm + ".bin", await imp(raw)); } catch (err) { m.textContent = navigator.onLine === false ? "Sem internet: na primeira vez o app precisa de conexão." : "Senha incorreta."; return; }
        if (vencido(acc)) { m.textContent = "Acesso encerrado. O período de consulta da Rodada terminou."; return; }
        LS.del("rnf_fim"); ACC = acc; LS.set("rnf_acc", JSON.stringify(acc)); m.textContent = ""; go();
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
