/* Envio da gravação para o Google Drive, em pedaços, enquanto a sessão acontece.
   Usa o envio retomável do Drive: se a internet cair, pergunta ao Drive onde parou e continua dali.
   A autorização pedida (drive.file) só deixa o site enxergar as pastas e os arquivos que ele mesmo cria. */
window.SessaoDrive = (function () {
  "use strict";
  const BLOCO = 256 * 1024;                       // o Drive pede pedaços em múltiplos de 256 KB (menos o último)
  const API = "https://www.googleapis.com";
  const ESCOPO = "https://www.googleapis.com/auth/drive.file";
  const PASTA_TIPO = "application/vnd.google-apps.folder";
  const esperar = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  async function motivo(r) {
    try { const j = await r.json(); return (j && j.error && j.error.message) || ("O Drive respondeu " + r.status + "."); }
    catch (e) { return "O Drive respondeu " + r.status + "."; }
  }
  /* chamada simples ao Drive, com novas tentativas quando a falha é passageira */
  async function pedir(url, opcoes) {
    for (let i = 0; ; i++) {
      let r = null;
      try { r = await fetch(url, opcoes); } catch (e) { r = null; }
      if (r && r.ok) return r.json();
      const passageiro = !r || r.status >= 500 || r.status === 429 || r.status === 408;
      if (!passageiro || i >= 3) throw new Error(r ? await motivo(r) : "Sem conexão com o Google Drive.");
      await esperar(700 * Math.pow(2, i));
    }
  }

  /* ---------- conta Google: pede a autorização uma vez e renova sozinha ---------- */
  function Conta(clientId) { this.clientId = clientId; this._token = ""; this._vence = 0; this._cliente = null; }
  Conta.prototype._carregar = function () {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise(function (ok, falha) {
      const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = ok; s.onerror = function () { falha(new Error("Não consegui carregar o login do Google.")); };
      document.head.appendChild(s);
    });
  };
  Conta.prototype._pedir = function (silencioso) {
    const eu = this;
    return this._carregar().then(function () {
      return new Promise(function (ok, falha) {
        eu._cliente = google.accounts.oauth2.initTokenClient({
          client_id: eu.clientId, scope: ESCOPO,
          callback: function (resp) {
            if (!resp || resp.error || !resp.access_token) { falha(new Error("O Google não autorizou o acesso ao Drive.")); return; }
            eu._token = resp.access_token; eu._vence = Date.now() + (Number(resp.expires_in) || 3600) * 1000; ok(eu._token);
          },
          error_callback: function () { falha(new Error("A janela do Google foi fechada antes de autorizar.")); }
        });
        eu._cliente.requestAccessToken({ prompt: silencioso ? "" : "consent" });
      });
    });
  };
  Conta.prototype.entrar = function () { return this._pedir(false); };                 // precisa vir de um clique
  Conta.prototype.ligada = function () { return !!this._token && Date.now() < this._vence; };
  Conta.prototype.token = function () {                                              // renova quando falta pouco para vencer
    if (this._token && Date.now() < this._vence - 5 * 60000) return Promise.resolve(this._token);
    if (!this._token) return Promise.reject(new Error("Falta ligar o Google Drive."));
    const eu = this; return this._pedir(true).catch(function () { return eu._token; });
  };

  /* ---------- pastas: acha a pasta criada pelo site ou cria ---------- */
  async function pasta(token, nome, dentroDe) {
    const cab = { Authorization: "Bearer " + token };
    const q = "name = '" + String(nome).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "' and mimeType = '" + PASTA_TIPO + "' and trashed = false" + (dentroDe ? " and '" + dentroDe + "' in parents" : "");
    const achou = await pedir(API + "/drive/v3/files?spaces=drive&pageSize=5&fields=files(id,name)&q=" + encodeURIComponent(q), { headers: cab });
    if (achou.files && achou.files.length) return achou.files[0].id;
    const corpo = { name: nome, mimeType: PASTA_TIPO }; if (dentroDe) corpo.parents = [dentroDe];
    const nova = await pedir(API + "/drive/v3/files?fields=id", { method: "POST", headers: Object.assign({ "Content-Type": "application/json; charset=UTF-8" }, cab), body: JSON.stringify(corpo) });
    return nova.id;
  }
  /* caminho de pastas, criando o que faltar: ["Sessões Ressignificar", "Ana Demonstração"] */
  async function caminho(token, nomes) { let id = ""; for (let i = 0; i < nomes.length; i++) id = await pasta(token, nomes[i], id); return id; }

  /* ---------- um envio ---------- */
  function Envio(opcoes) {
    this.op = Object.assign({
      token: null,          // texto, ou função que devolve o token (pode ser uma promessa)
      nome: "gravacao", mime: "application/octet-stream", pasta: "",
      url: "",              // endereço de envio já criado (quando outro sistema abre o envio)
      lote: 8,              // quantos blocos de 256 KB por pedido (8 = 2 MB)
      tentativas: 6,
      aoProgresso: null     // function ({ enviado, naFila })
    }, opcoes || {});
    this.url = this.op.url || ""; this.enviado = 0; this.arquivo = null;
    this._fila = []; this._naFila = 0; this._corrente = Promise.resolve(); this._erro = null;
  }
  const E = Envio.prototype;
  E._token = async function () { const t = this.op.token; return typeof t === "function" ? await t() : (t || ""); };
  E._avisar = function () { if (this.op.aoProgresso) this.op.aoProgresso({ enviado: this.enviado, naFila: this._naFila }); };
  E.pendente = function () { return this._naFila; };

  E.abrir = async function () {
    if (this.url) return this.url;
    const tk = await this._token(); if (!tk) throw new Error("Falta a autorização do Google Drive.");
    const tipo = String(this.op.mime).split(";")[0], meta = { name: this.op.nome, mimeType: tipo }; if (this.op.pasta) meta.parents = [this.op.pasta];
    let r = null;
    try {
      r = await fetch(API + "/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,webViewLink", {
        method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": tipo }, body: JSON.stringify(meta)
      });
    } catch (e) { throw new Error("Sem conexão com o Google Drive."); }
    if (!r.ok) throw new Error(await motivo(r));
    this.url = r.headers.get("Location") || "";
    if (!this.url) throw new Error("O Drive não devolveu o endereço de envio.");
    return this.url;
  };

  /* tira da fila exatamente n bytes */
  E._retirar = function (n) {
    const junto = new Blob(this._fila), corpo = junto.slice(0, n), resto = junto.slice(n);
    this._fila = resto.size ? [resto] : []; this._naFila = resto.size;
    return corpo;
  };
  const faixa = function (cab) { const m = /bytes=0-(\d+)/.exec(cab || ""); return m ? Number(m[1]) + 1 : null; };   // até que byte o Drive já tem

  /* pergunta ao Drive onde o envio parou */
  E._ondeParou = async function (total) {
    const cab = { "Content-Range": "bytes */" + total }, tk = await this._token().catch(function () { return ""; }); if (tk) cab.Authorization = "Bearer " + tk;
    let r = null; try { r = await fetch(this.url, { method: "PUT", headers: cab }); } catch (e) { return null; }
    if (r.status === 200 || r.status === 201) return { completo: await r.json().catch(function () { return {}; }) };
    if (r.status === 308) return { recebido: faixa(r.headers.get("Range")) || 0 };
    if (r.status === 404 || r.status === 410) throw new Error("O endereço de envio do Drive venceu. É preciso começar o envio de novo.");
    return null;
  };

  E._enviar = async function (corpo, final) {
    let ini = this.enviado, falhas = 0;
    for (;;) {
      const total = final ? String(ini + corpo.size) : "*";
      const cab = { "Content-Range": corpo.size ? "bytes " + ini + "-" + (ini + corpo.size - 1) + "/" + total : "bytes */" + total };
      const tk = await this._token().catch(function () { return ""; }); if (tk) cab.Authorization = "Bearer " + tk;
      let r = null;
      try { r = await fetch(this.url, corpo.size ? { method: "PUT", headers: cab, body: corpo } : { method: "PUT", headers: cab }); } catch (e) { r = null; }
      if (r && r.status === 308 && !final) {
        const tem = faixa(r.headers.get("Range")), ate = tem == null ? ini + corpo.size : tem;
        if (ate >= ini + corpo.size) { this.enviado = ini + corpo.size; this._avisar(); return; }
        corpo = corpo.slice(Math.max(0, ate - ini)); ini = Math.max(ini, ate); falhas = 0; continue;          // o Drive ficou só com uma parte: manda o resto
      }
      if (r && (r.status === 200 || r.status === 201)) { this.enviado = ini + corpo.size; this.arquivo = await r.json().catch(function () { return {}; }); this._avisar(); return; }
      if (r && (r.status === 404 || r.status === 410)) throw new Error("O endereço de envio do Drive venceu. É preciso começar o envio de novo.");
      if (r && r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) throw new Error(await motivo(r));
      /* falha passageira: espera, pergunta onde parou e continua dali */
      if (++falhas > this.op.tentativas) throw new Error("Sem conexão com o Google Drive depois de várias tentativas.");
      await esperar(Math.min(30000, 600 * Math.pow(2, falhas - 1)));
      const ponto = await this._ondeParou(total);
      if (ponto && ponto.completo) { this.enviado = ini + corpo.size; this.arquivo = ponto.completo; this._avisar(); return; }
      if (ponto && ponto.recebido > ini) {
        const pulo = Math.min(corpo.size, ponto.recebido - ini); corpo = corpo.slice(pulo); ini += pulo;
        if (!corpo.size && !final) { this.enviado = ini; this._avisar(); return; }
      }
    }
  };

  E._escoar = async function () {
    const lote = BLOCO * this.op.lote;
    while (!this._erro && this._naFila >= lote) {
      const n = Math.min(Math.floor(this._naFila / lote), 4) * lote;       // no máximo 4 lotes por pedido
      await this._enviar(this._retirar(n), false);
    }
  };
  /* recebe um pedaço da gravação e envia quando juntar o suficiente */
  E.acrescentar = function (blob) {
    const eu = this; this._fila.push(blob); this._naFila += blob.size;
    this._corrente = this._corrente.then(function () { return eu._escoar(); }).catch(function (e) { eu._erro = eu._erro || e; });
    return this._corrente;
  };
  /* manda o que sobrou e fecha o arquivo no Drive */
  E.fechar = async function () {
    await this._corrente; if (this._erro) throw this._erro;
    await this._enviar(this._retirar(this._naFila), true);
    return this.arquivo;
  };

  return { Conta: Conta, Envio: Envio, pasta: pasta, caminho: caminho, BLOCO: BLOCO, ESCOPO: ESCOPO };
})();
