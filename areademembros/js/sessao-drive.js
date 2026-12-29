/* Envio da gravação para o Google Drive, em pedaços, enquanto a sessão acontece.
   Usa o envio retomável do Drive: se a internet cair, pergunta ao Drive onde parou e continua dali.
   A autorização pedida (drive.file) só deixa o site enxergar as pastas e os arquivos que ele mesmo cria.
   A gravação nasce protegida: só o dono da conta baixa; quem recebe o acesso para assistir não baixa, não copia e não
   repassa. O vídeo é transmitido pelo próprio Google (player do Drive), não pelo site. */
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
      if (r && r.ok) return r.status === 204 ? {} : r.json().catch(function () { return {}; });
      const passageiro = !r || r.status >= 500 || r.status === 429 || r.status === 408;
      if (!passageiro || i >= 3) throw new Error(r ? await motivo(r) : "Sem conexão com o Google Drive.");
      await esperar(700 * Math.pow(2, i));
    }
  }

  /* ---------- conta Google ----------
     Com "chamar" (a função clinica-drive), a pessoa conecta o Drive uma vez e o servidor renova o acesso sozinho, sem janela.
     Sem o servidor, ou se ele não responder, vale o jeito antigo: a janela do Google dá um acesso de 1 hora. */
  function Conta(clientId, chamar) { this.clientId = clientId; this._chamar = chamar || null; this._servidor = ""; this._token = ""; this._vence = 0; this._cliente = null; this.casa = false; this.casaOk = false; }
  /* casa: a pessoa grava no Drive da Ressignificar. Aqui não chega acesso nenhum: o servidor abre cada envio e devolve só o endereço dele */
  Conta.prototype._gis = function () {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise(function (ok, falha) {
      const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = ok; s.onerror = function () { falha(new Error("Não consegui carregar o login do Google.")); };
      document.head.appendChild(s);
    });
  };
  Conta.prototype._guardar = function (token, segundos) { this._token = token; this._vence = Date.now() + (Number(segundos) || 3600) * 1000; return token; };
  Conta.prototype._folga = function () { return !!this._token && Date.now() < this._vence - 5 * 60000; };
  /* pede ao servidor um acesso novo. Devolve true se veio */
  Conta.prototype._buscar = function () {
    const eu = this;
    if (!eu._chamar) return Promise.resolve(false);
    if (!eu._buscando) eu._buscando = Promise.resolve(eu._chamar({ acao: "token" })).catch(function () { return {}; }).then(function (r) {
      eu._buscando = null;
      if (r && r.casa) { eu.casa = true; eu.casaOk = !!r.conectada; return true; }
      if (r && r.ok && r.token) { eu._servidor = "sim"; eu._guardar(r.token, r.vence_em); return true; }
      eu._servidor = r && (r.motivo === "desconectada" || r.motivo === "reconectar") ? "nao" : "fora"; return false;
    });
    return eu._buscando;
  };
  /* deixa pronto: já conectada, vem com acesso e nem carrega o Google; senão, carrega para a janela abrir no toque */
  Conta.prototype._carregar = function () {
    const eu = this; if (eu._folga() || eu.casa && eu.casaOk) return Promise.resolve();
    return eu._buscar().then(function (ok) { return ok ? undefined : eu._gis(); });
  };
  /* a conexão que vale para sempre: precisa vir de um toque */
  Conta.prototype._conectar = function () {
    const eu = this;
    return eu._gis().then(function () {
      return new Promise(function (ok, falha) {
        google.accounts.oauth2.initCodeClient({ client_id: eu.clientId, scope: ESCOPO, ux_mode: "popup", include_granted_scopes: false,
          callback: function (x) {
            if (!x || !x.code) return falha(new Error("O Google não autorizou o acesso ao Drive."));
            Promise.resolve(eu._chamar({ acao: "conectar", code: x.code })).catch(function () { return {}; }).then(function (r) {
              if (!r || !r.ok) return falha(new Error((r && r.erro) || "Não consegui guardar a ligação com o Drive. Tente de novo."));
              eu._servidor = "sim"; eu.email = r.email || ""; ok(eu._guardar(r.token, r.vence_em));
            });
          },
          error_callback: function (e) { falha(new Error(e && e.type === "popup_failed_to_open" ? "O navegador bloqueou a janela do Google. Permita pop-ups deste site e toque de novo." : "A janela do Google foi fechada antes de autorizar.")); }
        }).requestCode();
      });
    });
  };
  Conta.prototype._pedir = function (silencioso) {
    const eu = this;
    if (eu.casa) return eu._buscar().then(function () { if (!eu.casaOk) throw new Error("O Drive da Ressignificar não está conectado. Avise a equipe."); return ""; });
    if (eu._servidor === "nao") return eu._conectar();
    if (eu._servidor === "sim") return eu._buscar().then(function (ok) { if (ok) return eu._token; return eu._gis().then(function () { throw new Error("Toque de novo para ligar o Google Drive."); }); });
    return this._gis().then(function () {
      return new Promise(function (ok, falha) {
        eu._cliente = google.accounts.oauth2.initTokenClient({
          client_id: eu.clientId, scope: ESCOPO,
          callback: function (resp) {
            if (!resp || resp.error || !resp.access_token) { falha(new Error("O Google não autorizou o acesso ao Drive.")); return; }
            ok(eu._guardar(resp.access_token, resp.expires_in));
          },
          error_callback: function () { falha(new Error("A janela do Google foi fechada antes de autorizar.")); }
        });
        eu._cliente.requestAccessToken({ prompt: silencioso ? "" : "consent" });
      });
    });
  };
  Conta.prototype.entrar = function () { return this._pedir(false); };                 // precisa vir de um clique
  Conta.prototype.ligada = function () { return this.casa ? this.casaOk : !!this._token && Date.now() < this._vence; };
  Conta.prototype.token = function () {                                              // renova quando falta pouco para vencer
    if (this.casa) return Promise.resolve("");
    if (this._folga()) return Promise.resolve(this._token);
    if (!this._token) return Promise.reject(new Error("Falta ligar o Google Drive."));
    const eu = this; return (eu._servidor === "sim" ? eu._buscar() : eu._pedir(true)).catch(function () {}).then(function () { return eu._token; });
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
      descricao: "",        // anotação que fica no próprio arquivo, no Drive (quem autorizou e quando)
      nome: "gravacao", mime: "application/octet-stream", pasta: "",
      url: "",              // endereço de envio já criado (quando outro sistema abre o envio)
      lote: 8,              // quantos blocos de 256 KB por pedido (8 = 2 MB)
      tentativas: 6,
      protegido: true,      // nasce sem download, cópia e impressão para quem só assiste
      aoProgresso: null     // function ({ enviado, naFila })
    }, opcoes || {});
    this.url = this.op.url || ""; this.enviado = 0; this.arquivo = null; this.protegido = false;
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
    if (this.op.descricao) meta.description = this.op.descricao;
    const abrir = function (m) {
      return fetch(API + "/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,webViewLink,copyRequiresWriterPermission", {
        method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": tipo }, body: JSON.stringify(m)
      });
    };
    let r = null;
    try {
      if (this.op.protegido) {
        r = await abrir(Object.assign({}, meta, PROTECAO)); this.protegido = r.ok;
        if (r.status === 400 || r.status === 403) r = await abrir(meta);          // se o Drive recusar a proteção agora, ela é aplicada no fim do envio
      } else r = await abrir(meta);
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
    if (this.op.protegido && !this.protegido && this.arquivo && this.arquivo.id) {
      try { await proteger(await this._token(), this.arquivo.id); this.protegido = true; } catch (e) { this.protegido = false; }
    }
    return this.arquivo;
  };

  /* ---------- quem pode ver a gravação ---------- */
  const PROTECAO = { copyRequiresWriterPermission: true, writersCanShare: false };
  const cabJson = function (token) { return { Authorization: "Bearer " + token, "Content-Type": "application/json; charset=UTF-8" }; };
  const arq = function (id) { return API + "/drive/v3/files/" + encodeURIComponent(id); };
  /* quem só assiste não baixa, não copia e não imprime; quem edita não repassa. O dono continua baixando. */
  function proteger(token, id) {
    return pedir(arq(id) + "?fields=id,copyRequiresWriterPermission,writersCanShare", { method: "PATCH", headers: cabJson(token), body: JSON.stringify(PROTECAO) });
  }
  /* como o arquivo está: tamanho, proteção, quem tem acesso e se o Drive já preparou o vídeo */
  async function situacao(token, id) {
    const f = await pedir(arq(id) + "?fields=id,name,size,mimeType,copyRequiresWriterPermission,webViewLink,videoMediaMetadata(durationMillis,width,height),permissions(id,type,role,emailAddress)", { headers: { Authorization: "Bearer " + token } });
    const outros = (f.permissions || []).filter(function (x) { return x.role !== "owner"; });
    return { id: f.id, nome: f.name, bytes: Number(f.size) || 0, protegido: f.copyRequiresWriterPermission === true,
      preparado: !!(f.videoMediaMetadata && f.videoMediaMetadata.durationMillis), segundos: f.videoMediaMetadata ? Number(f.videoMediaMetadata.durationMillis) / 1000 || 0 : 0,
      aberto: outros.some(function (x) { return x.type === "anyone"; }), pessoas: outros.filter(function (x) { return x.type === "user"; }).map(function (x) { return x.emailAddress || ""; }), acessos: outros };
  }
  /* libera para assistir. Sem e-mail: qualquer pessoa com o endereço (não aparece em busca). Com e-mail: só aquela conta Google. */
  async function liberar(token, id, email) {
    await proteger(token, id);
    const corpo = email ? { type: "user", role: "reader", emailAddress: String(email).trim() } : { type: "anyone", role: "reader", allowFileDiscovery: false };
    return pedir(arq(id) + "/permissions?fields=id,type,role" + (email ? "&sendNotificationEmail=false" : ""), { method: "POST", headers: cabJson(token), body: JSON.stringify(corpo) });
  }
  /* fecha o acesso de todo mundo, menos do dono */
  async function fechar(token, id) {
    const s = await situacao(token, id);
    for (let i = 0; i < s.acessos.length; i++) await pedir(arq(id) + "/permissions/" + encodeURIComponent(s.acessos[i].id), { method: "DELETE", headers: { Authorization: "Bearer " + token } });
    return s.acessos.length;
  }
  /* endereços do player do Drive: o de dentro do site e o de abrir em outra aba */
  function player(id) { return "https://drive.google.com/file/d/" + encodeURIComponent(id) + "/preview"; }
  function pagina(id) { return "https://drive.google.com/file/d/" + encodeURIComponent(id) + "/view"; }

  return { Conta: Conta, Envio: Envio, pasta: pasta, caminho: caminho, proteger: proteger, situacao: situacao, liberar: liberar, fechar: fechar, player: player, pagina: pagina, BLOCO: BLOCO, ESCOPO: ESCOPO };
})();
