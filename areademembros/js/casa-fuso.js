/* Minha Clínica · fuso horário (Terapia Automatizada, Fase 1).
   A sessão continua sendo marcada no relógio de quem atende. Este arquivo acrescenta: o fuso da agenda, o fuso de cada cliente,
   o horário do cliente ao lado do seu na hora de agendar, o convite para a Agenda Google e o aviso pelo WhatsApp.
   Depende de js/fuso.js. Se o banco ainda não tiver as colunas de fuso, nada disto aparece e a agenda segue como era. */
(function (C) {
  "use strict";
  if (!C || !window.Fuso) return;
  const esc = C.esc, AREA = "https://ressignificarterapiaseconsultorias.com/areademembros/";
  C.temFuso = false;

  /* ---------- quem está em que horário ---------- */
  C.fusoAgenda = function () { const f = C.d && C.d.ajustes && C.d.ajustes.fuso; return Fuso.valido(f) ? f : Fuso.local(); };
  /* fuso do cliente: o que você escolheu na ficha; sem isso, o do aparelho dele; sem isso, não sei */
  C.fusoCliente = function (pid) {
    const f = (C.d.fichas || {})[pid] || {};
    return Fuso.valido(f.fuso) ? f.fuso : Fuso.valido(f.fuso_aparelho) ? f.fuso_aparelho : "";
  };
  /* o instante de uma sessão (pela coluna do banco; sem ela, pela conta) */
  C.inicioDe = function (s) { if (!s || !s.hora) return null; return s.inicio ? new Date(s.inicio) : Fuso.instante(s.data, C.hora(s.hora), Fuso.valido(s.fuso) ? s.fuso : C.fusoAgenda()); };
  /* o horário do cliente, quando o relógio dele é outro: { hora, cidade, dia } */
  C.horaLa = function (s) {
    if (!C.temFuso) return null;
    const fc = C.fusoCliente(s.perfil_id), ini = C.inicioDe(s), fa = Fuso.valido(s.fuso) ? s.fuso : C.fusoAgenda();
    if (!fc || !ini || Fuso.mesmaHora(fc, fa, ini)) return null;
    const la = Fuso.relogio(ini, fc), aqui = Fuso.relogio(ini, fa);
    return { hora: la.hora, cidade: Fuso.cidade(fc), outroDia: la.data !== aqui.data, inicio: ini, fuso: fc };
  };
  /* para as linhas da agenda: " · 19:00 em Estocolmo" */
  C.notaFuso = function (s) { const l = C.horaLa(s); return l ? esc(l.hora + " em " + l.cidade + (l.outroDia ? " (" + Fuso.texto(l.inicio, l.fuso, "curto").toLowerCase() + ")" : "")) : ""; };

  /* ---------- peças das janelas de agendar e remarcar ---------- */
  /* texto que explica o horário: o seu e o do cliente. datas = todas as datas da série (para avisar da virada do horário de verão) */
  C.fusoTexto = function (pid, data, hora, datas, fusoEscolhido) {
    const fa = C.fusoAgenda(), cli = C.d.porId[pid], nome = cli ? C.primeiro(cli.nome) : "";
    let h = "Você marca no " + esc(Fuso.apelido(fa)) + ".";
    if (!pid) return h;
    const fc = fusoEscolhido != null ? fusoEscolhido : C.fusoCliente(pid), ini = Fuso.instante(data, hora, fa);
    if (!fc) return h + " Ainda não sei o fuso de " + esc(nome) + ": considero o mesmo que o seu. Se a pessoa mora fora, escolha o fuso abaixo.";
    if (!ini) return h;
    if (Fuso.mesmaHora(fc, fa, ini)) { const m0 = Fuso.mudancas(datas || [data], hora, fa, fc); return h + " " + esc(nome) + " está no mesmo horário que você" + (m0.length > 1 ? ", mas a partir de " + C.dataCurta(m0[1].data) + " passa a ser " + m0[1].hora + " lá." : "."); }
    h += " <b>Para " + esc(nome) + ": " + esc(Fuso.quando(ini, fc).replace(/^./, function (x) { return x.toLowerCase(); })) + "</b>, " + esc(Fuso.apelido(fc, ini)) + ".";
    const m = Fuso.mudancas(datas || [data], hora, fa, fc);
    if (m.length > 1) h += " A partir de " + C.dataCurta(m[1].data) + " passa a ser " + m[1].hora + " lá, por causa do horário de verão.";
    return h;
  };
  /* campo para escolher o fuso do cliente */
  C.fusoCampo = function (pid, id) {
    const f = (C.d.fichas || {})[pid] || {}, cli = C.d.porId[pid], nome = cli ? C.primeiro(cli.nome) : "do cliente";
    const auto = Fuso.valido(f.fuso_aparelho) ? "Automático: o do aparelho (" + Fuso.cidade(f.fuso_aparelho) + ")" : "Automático: aparece quando a pessoa abrir a área";
    return '<div class="t-campo"><label for="' + id + '">Fuso de ' + esc(nome) + '</label><select id="' + id + '">' + Fuso.opcoes(Fuso.valido(f.fuso) ? f.fuso : "", [f.fuso_aparelho], auto) + "</select></div>";
  };
  C.salvarFusoCliente = async function (pid, fuso) {
    const atual = (C.d.fichas || {})[pid] || {}, novo = Fuso.valido(fuso) ? fuso : null;
    if ((atual.fuso || null) === novo) return true;
    const r = await supa().from("terapia_fichas").upsert({ perfil_id: pid, fuso: novo, atualizado_em: new Date().toISOString() }, { onConflict: "perfil_id" });
    if (!r.error) { C.d.fichas[pid] = Object.assign({}, atual, { perfil_id: pid, fuso: novo }); }
    return !r.error;
  };
  /* endereço da videochamada: confere e devolve { ok, valor } */
  C.lerLink = function (texto) {
    const t = String(texto || "").trim();
    if (!t) return { ok: true, valor: null };
    return /^https:\/\/[^\s]{4,400}$/.test(t) ? { ok: true, valor: t } : { ok: false, valor: null };
  };
  C.linkCampo = function (id, valor) {
    const pad = C.d.ajustes && C.d.ajustes.link_chamada;
    return '<div class="t-campo"><label for="' + id + '">Endereço da videochamada <span class="t-selo neutro">opcional</span></label><input id="' + id + '" inputmode="url" maxlength="400" value="' + esc(valor || "") + '" placeholder="' + esc(pad ? "Em branco: usa o seu padrão" : C.podeVideo ? "Em branco: usa a sala do site" : "https://meet.google.com/…") + '">' +
      '<div class="ajuda">' + (C.podeVideo && !pad && !valor ? "Deixe em branco: a sala do site já nasce com a sessão. " : "") + 'O cliente vê o botão Entrar na sessão na área dele, 15 minutos antes.' + (pad ? "" : " Você pode deixar um endereço fixo em Ajustes.") + "</div></div>";
  };

  /* ---------- convite: Agenda Google e WhatsApp ---------- */
  /* o = { pid, data, hora, minutos, vezes, passo, link } */
  C.textoConvite = function (o) {
    const cli = C.d.porId[o.pid] || {}, fa = C.fusoAgenda(), fc = C.fusoCliente(o.pid) || fa, ini = Fuso.instante(o.data, o.hora, fa);
    if (!ini) return "";
    const datas = []; for (let i = 0; i < (o.vezes || 1); i++) datas.push(C.somaDias(o.data, i * (o.passo || 7)));
    const m = Fuso.mudancas(datas, o.hora, fa, fc), outro = !Fuso.mesmaHora(fc, fa, ini);
    let t = "Oi, " + C.primeiro(cli.nome) + "! Sua sessão ficou marcada para " + Fuso.quando(ini, fc).replace(/^./, function (x) { return x.toLowerCase(); }) + (outro ? ", " + Fuso.apelido(fc, ini) : "") + ".";
    if ((o.vezes || 1) > 1) t += " As próximas seguem " + (o.passo === 14 ? "a cada 15 dias" : "toda semana") + ", no mesmo horário" + (m.length > 1 ? ". A partir de " + C.dataCurta(m[1].data) + " passa a ser " + m[1].hora + " no seu horário" : "") + ".";
    t += o.link || (C.d.ajustes && C.d.ajustes.link_chamada) ? " No dia, abra a sua área 15 minutos antes e toque em Entrar na sessão: " + AREA : " O horário também aparece na sua área: " + AREA;
    return t;
  };
  C.convite = function (o) {
    const cli = C.d.porId[o.pid] || {}, fa = C.fusoAgenda(), ini = Fuso.instante(o.data, o.hora, fa);
    if (!ini) return;
    const nome = C.primeiro(cli.nome), fc = C.fusoCliente(o.pid), vezes = o.vezes || 1;
    const la = fc && !Fuso.mesmaHora(fc, fa, ini) ? "Para " + esc(nome) + ": " + Fuso.hora(ini, fc) + ", " + esc(Fuso.apelido(fc, ini)) + "." : "";
    const g = Fuso.google({ titulo: "Sessão com " + (cli.nome || "cliente"), inicio: ini, minutos: o.minutos || 50, fuso: fa, convidado: cli.email || "",
      detalhes: "Sessão de terapia. Área do cliente: " + AREA, repetir: vezes > 1 ? { vezes: vezes, intervalo: o.passo === 14 ? 2 : 1 } : null });
    const zap = C.zap(cli.telefone, C.textoConvite(o)), auto = !!(C.agendaG && C.agendaG.conectada);   /* conectada: a sessão entra sozinha (casa-agenda-google.js) */
    C.janela({ titulo: "Sessão agendada", selo: nome, semFoco: true,
      corpo: '<p style="margin:0 0 6px;font-weight:700">' + esc(Fuso.quando(ini, fa)) + (vezes > 1 ? " · e mais " + (vezes - 1) + (o.passo === 14 ? ", a cada 15 dias" : ", toda semana") : "") + "</p>" +
        (la ? '<p class="k-fuso" style="margin:0 0 12px">' + la + "</p>" : "") +
        (auto ? '<p data-ag-estado role="status" style="margin:0 0 12px">' + C.agendaG.estado() + "</p>" : "") + '<div class="k-conv">' + (auto ? "" : '<a class="t-btn" target="_blank" rel="noopener" href="' + esc(g) + '">Pôr na minha Agenda Google</a>') +
        (zap ? '<a class="t-btn zap" target="_blank" rel="noopener" href="' + esc(zap) + '">Avisar ' + esc(nome) + " pelo WhatsApp</a>" : "") + "</div>" +
        '<p class="k-mini" style="margin:12px 0 0">' + (auto ? "" : "O Google abre o evento já preenchido" + (cli.email ? ", com " + esc(nome) + " na lista de convidados" : "") + ": confira e salve.") + (zap ? " A mensagem do WhatsApp abre pronta, com o horário de " + esc(nome) + ", e só vai quando você enviar." : "") + "</p>",
      botoes: [{ txt: "Fechar", cls: "sec" }] });
  };

  /* ---------- primeira vez: confirma o fuso da agenda ----------
     As sessões antigas foram marcadas como horário de Brasília. Se o seu aparelho marca a mesma hora, só anoto o fuso.
     Se marca outra hora (Manaus, Lisboa…), pergunto uma vez qual é o da agenda e acerto as sessões que ainda vão acontecer. */
  async function gravarFuso(fuso, acertarFuturas) {
    const reg = Object.assign({}, C.d.ajustes, { terapeuta_id: C.eu.id, fuso: fuso, atualizado_em: new Date().toISOString() });
    const r = await supa().from("terapeuta_ajustes").upsert(reg, { onConflict: "terapeuta_id" }).select("*").single();
    if (r.error) return false;
    C.d.ajustes = r.data;
    if (acertarFuturas) {
      const ids = C.d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data >= C.hoje && s.fuso !== fuso; }).map(function (s) { return s.id; });
      if (ids.length) { await supa().from("terapia_sessoes").update({ fuso: fuso }).in("id", ids); await C.carregar(); }
    }
    return true;
  }
  C.confirmarFuso = async function () {
    try { C.temFuso = !(await supa().from("terapia_sessoes").select("fuso").limit(1)).error; } catch (e) { C.temFuso = false; }
    if (!C.temFuso || Fuso.valido(C.d.ajustes && C.d.ajustes.fuso)) return;
    const meu = Fuso.local(), agora = new Date();
    if (Fuso.mesmaHora(meu, Fuso.PADRAO, agora)) { await gravarFuso(meu, false); return; }
    const futuras = C.d.sessoes.filter(function (s) { return s.situacao === "agendada" && s.data >= C.hoje; }).length;
    /* a pergunta aparece por cima da casa já aberta: não segura a abertura */
    setTimeout(function () {
      C.janela({ titulo: "Em que horário você atende?", semFoco: true,
        corpo: '<p style="margin:0 0 12px">A agenda agora mostra a sessão no horário de cada pessoa. Este aparelho está no ' + esc(Fuso.apelido(meu, agora)) + ". Confirme o horário em que você marca as suas sessões.</p>" +
          '<div class="t-campo" style="margin:0"><label for="fzAgenda">Fuso da sua agenda</label><select id="fzAgenda">' + Fuso.opcoes(meu) + "</select></div>" +
          (futuras ? '<p class="k-mini" style="margin:10px 0 0">' + futuras + (futuras === 1 ? " sessão agendada continua" : " sessões agendadas continuam") + " na mesma hora do relógio, agora neste fuso.</p>" : ""),
        botoes: [{ txt: "Confirmar", acao: async function (j) { const f = j.q("#fzAgenda").value; const deu = await gravarFuso(f, true); j.fechar(); if (deu) { C.toast("Fuso da agenda salvo."); C.mesmaTela = true; C.render(); } else C.toast("Não consegui salvar o fuso. Tente em Ajustes.", true); } },
          { txt: "Agora não", cls: "sec" }] });
    }, 500);
  };
})(window.Casa);
