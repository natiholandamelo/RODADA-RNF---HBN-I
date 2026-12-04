// App Rodada RNF: senha do time -> chave AES (PBKDF2), dados .bin = iv(12) + AES-GCM(gzip(json))
(() => {
  const SALT = Uint8Array.from(atob("tyrQ45sZdj7Il98UaCRI+A=="), c => c.charCodeAt(0)), ITER = 250000;
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  let keyP = null;
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const imp = raw => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const key = () => keyP || (LS.get("rnf_k") ? (keyP = imp(unb64(LS.get("rnf_k")))) : Promise.reject("sem chave"));
  async function dec(buf, k) {
    const pl = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, k, buf.slice(12));
    const st = new Blob([pl]).stream().pipeThrough(new DecompressionStream("gzip"));
    return JSON.parse(await new Response(st).text());
  }
  const get = async (url, k) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return dec(await r.arrayBuffer(), k || await key()); };
  window.__GETJ = url => get(url);
  window.__NEEDKEY = home => { if (!LS.get("rnf_k")) location.replace(home); };
  window.__LOCKAPP = () => { LS.del("rnf_k"); location.reload(); };
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) {
    const base = location.pathname.includes("/v/") ? "../" : "./";
    navigator.serviceWorker.register(base + "sw.js").catch(() => {});
  }
  window.__GATE = () => {
    const st = document.getElementById("offst");
    const ok = idx => { document.body.classList.remove("lockd"); window.__HOME(idx); offline(st); };
    if (LS.get("rnf_k")) { get("dados/idx.bin").then(ok).catch(() => { LS.del("rnf_k"); keyP = null; window.__GATE(); }); return; }
    const f = document.getElementById("gatef"), m = document.getElementById("gatemsg");
    f.addEventListener("submit", async e => {
      e.preventDefault(); m.textContent = "Conferindo…";
      try {
        const pw = document.getElementById("gatepw").value.trim();
        const bk = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
        const raw = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: SALT, iterations: ITER }, bk, 256);
        const k = await imp(raw), idx = await get("dados/idx.bin", k);
        LS.set("rnf_k", b64(raw)); keyP = Promise.resolve(k); m.textContent = ""; ok(idx);
      } catch (err) { m.textContent = navigator.onLine === false && !LS.get("rnf_k") ? "Sem internet: na primeira vez o app precisa de conexão." : "Senha incorreta."; }
    });
  };
  async function offline(st) {
    if (!st) return;
    if (!("caches" in window) || !/^https?:/.test(location.protocol)) { st.textContent = ""; return; }
    const chk = async () => { const r = await caches.match("dados/full/mm.json.bin", { ignoreSearch: true }).catch(() => null); st.textContent = r ? "✓ Pronto para usar sem internet neste aparelho" : "Baixando os dados para usar sem internet… deixe o app aberto com conexão por alguns minutos."; st.className = r ? "ok" : ""; return !!r; };
    if (!(await chk())) { const t = setInterval(async () => { if (await chk()) clearInterval(t); }, 3000); }
  }
})();
