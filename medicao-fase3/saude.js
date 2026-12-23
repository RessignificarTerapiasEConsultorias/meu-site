// Fase 3 — verificação diária do site AO VIVO, sem gravar nada de verdade:
// Supabase (escritas), Pixel/analytics e WhatsApp são simulados. Uso: node saude.js
const { chromium, devices } = require("playwright");
const SITE = "https://ressignificarterapiaseconsultorias.com";
const WHATS = "5581992864351";   // com o 9, desde a publicação do Raio-X (22/12)
const erros = [], ok = [], envios = [];
const conf = (cond, msg) => (cond ? ok : erros).push(msg);

async function abrir(b, op) {
  const ctx = await b.newContext({ ...op, locale: "pt-BR" });
  await ctx.addInitScript(() => { HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; });
  await ctx.route("**/*", async (r) => {
    const req = r.request(), u = new URL(req.url());
    if (/facebook|fbevents|googletagmanager|google-analytics|clarity|hotjar|doubleclick/.test(u.hostname + u.pathname)) return r.fulfill({ body: "" });
    if (/wa\.me|whatsapp\.com/.test(u.hostname)) { envios.push("whatsapp " + decodeURIComponent(u.pathname + u.search).slice(0, 60)); return r.fulfill({ body: "ok" }); }
    if (u.hostname.endsWith("supabase.co") && req.method() !== "GET" && req.method() !== "OPTIONS") {
      let d = {}; try { d = JSON.parse(req.postData() || "{}"); } catch (e) {}
      envios.push(u.pathname.split("/").pop() + (d.p_evento ? " " + d.p_evento + " origem=" + d.p_origem : ""));
      return r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" }, body: "{}" });
    }
    return r.continue();
  });
  const pg = await ctx.newPage();
  pg.on("pageerror", (e) => erros.push("erro de script em " + pg.url().replace(SITE, "") + ": " + e.message.slice(0, 120)));
  return { ctx, pg };
}

async function links(pg, nome) {
  const hrefs = await pg.evaluate(() => [...new Set([...document.querySelectorAll("a[href]")].map((a) => a.href))]);
  const internos = hrefs.filter((h) => h.startsWith(SITE)).map((h) => h.split("#")[0]);
  const ws = hrefs.filter((h) => /wa\.me|api\.whatsapp/.test(h));
  let quebrados = [];
  for (const h of [...new Set(internos)]) {
    const r = await pg.request.get(h, { maxRedirects: 3 }).catch(() => null);
    if (!r || r.status() >= 400) quebrados.push(h.replace(SITE, "") + " (" + (r ? r.status() : "sem resposta") + ")");
  }
  conf(!quebrados.length, nome + ": links internos " + (quebrados.length ? "QUEBRADOS: " + quebrados.join(", ") : "ok (" + new Set(internos).size + ")"));
  const wsErr = ws.filter((h) => h.indexOf(WHATS) < 0);
  conf(!wsErr.length, nome + ": links de WhatsApp " + (wsErr.length ? "com número diferente: " + wsErr.join(", ") : "ok (" + ws.length + ", todos no número da Lia)"));
}

(async () => {
  const b = await chromium.launch();
  for (const [nome, op] of [["computador", { viewport: { width: 1440, height: 900 } }], ["celular", { ...devices["iPhone 13"] }]]) {
    const { ctx, pg } = await abrir(b, op);
    const resp = await pg.goto(SITE + "/?v=" + Date.now(), { waitUntil: "load" });
    conf(resp && resp.status() === 200, nome + ": página principal abre (" + (resp ? resp.status() : "sem resposta") + ")");
    await pg.waitForTimeout(800);
    const card = await pg.$eval(".jogo-card", (a) => a.getAttribute("href")).catch(() => null);
    conf(card === "jogo/?origem=site", nome + ": card do jogo aponta para jogo/?origem=site (" + card + ")");
    await pg.click("#heroCta"); await pg.waitForTimeout(500);
    const quiz = await pg.evaluate(() => !document.getElementById("quizModal").hidden);
    conf(quiz, nome + ": \"Agendar minha sessão gratuita\" abre a triagem");
    await pg.click("#quizModal .quiz-x").catch(() => {}); await pg.waitForTimeout(300);
    if (nome === "celular") {
      await pg.click(".mf-trilha");
      const chegou = await pg.waitForFunction(() => Math.abs(document.getElementById("terapeutas").getBoundingClientRect().top) < 200, null, { timeout: 8000 }).then(() => true, () => false);
      conf(chegou, "celular: \"É terapeuta? Ver a trilha\" leva até a seção");
      await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForTimeout(400);
    }
    await links(pg, nome + " /");
    const antes = envios.length;
    await Promise.all([pg.waitForNavigation({ waitUntil: "load" }), pg.click(".jogo-card")]);
    await pg.waitForTimeout(1500);
    const jogoOk = await pg.evaluate(() => !!document.getElementById("t-inicio") && !document.getElementById("t-inicio").hidden);
    conf(/\/jogo\/\?origem=site/.test(pg.url()) && jogoOk, nome + ": card abre o jogo na tela inicial");
    conf(envios.slice(antes).some((e) => /jogo_registrar jogo_aberto origem=site/.test(e)), nome + ": contador do jogo tenta registrar a abertura com origem site");
    const r2 = await pg.goto(SITE + "/terapia/?v=" + Date.now(), { waitUntil: "load" });
    conf(r2 && r2.status() === 200, nome + ": /terapia abre (" + (r2 ? r2.status() : "sem resposta") + ")");
    await links(pg, nome + " /terapia");
    await ctx.close();
  }
  // o banco aceita o contador do jogo? (só a checagem prévia do navegador, que não grava)
  const pre = await fetch("https://gobjhepmnijoceirwgow.supabase.co/rest/v1/rpc/jogo_registrar", { method: "OPTIONS", headers: { Origin: SITE, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "apikey,authorization,content-type" } }).then((r) => r.status, () => 0);
  conf(pre === 200 || pre === 204, "banco responde ao contador do jogo (" + pre + ")");
  await b.close();
  console.log("OK:\n  " + ok.join("\n  "));
  console.log(erros.length ? "ERROS:\n  " + erros.join("\n  ") : "ERROS: nenhum");
  console.log("Envios simulados (nada gravado): " + envios.length);
})();
