/* Minha Clínica: quem usa responde uma vez se atende como psicólogo(a) e para que vai usar.
   Para psicólogos, gravação e transcrição ficam desligadas (a trava também está no banco). Dá para corrigir em Ajustes. */
(function (C) {
  "use strict";
  const USOS = [["atendimento", "Atendimento de clientes", "Terapia, mentoria e acompanhamento"], ["consultoria", "Consultoria", "Reuniões com empresas e projetos"], ["reunioes", "Reuniões de equipe", ""], ["treinamento", "Treinamentos", "Aulas e capacitações"]];
  async function ler() { try { const r = await supa().rpc("atuacao_ler"); return r.data && r.data.ok && Array.isArray(r.data.usos) ? r.data : null; } catch (e) { return null; } }
  function campos(d) {
    const op = function (v, t) { return '<label class="k-check"><input type="radio" name="atPsi" value="' + v + '"' + (d.psicologo === (v === "sim") ? " checked" : "") + "><span>" + t + "</span></label>"; };
    return '<fieldset class="k-at"><legend>Você atende como psicólogo(a), com registro no CRP?</legend>' + op("sim", "Sim") + op("nao", "Não") +
      '<div class="ajuda">Para psicólogos, a gravação e a transcrição das sessões ficam desligadas.</div></fieldset>' +
      '<fieldset class="k-at"><legend>Para que você vai usar a plataforma?</legend><div class="ajuda">Pode marcar mais de uma.</div>' +
      USOS.map(function (u) { return '<label class="k-check"><input type="checkbox" name="atUso" value="' + u[0] + '"' + (d.usos.indexOf(u[0]) > -1 ? " checked" : "") + "><span>" + u[1] + (u[2] ? "<small>" + u[2] + "</small>" : "") + "</span></label>"; }).join("") + "</fieldset>" +
      '<p class="k-at-erro" role="alert" hidden></p>';
  }
  async function salvar(raiz) {
    const p = raiz.querySelector("[name=atPsi]:checked"), usos = Array.prototype.map.call(raiz.querySelectorAll("[name=atUso]:checked"), function (x) { return x.value; }), er = raiz.querySelector(".k-at-erro");
    const erro = function (t) { er.textContent = t; er.hidden = !t; return false; };
    erro("");
    if (!p) return erro("Responda se você atende como psicólogo(a).");
    if (!usos.length) return erro("Marque pelo menos um uso.");
    try { const r = await supa().rpc("atuacao_informar", { p_psicologo: p.value === "sim", p_usos: usos }); if (r.data && r.data.ok) return true; } catch (e) {}
    return erro("Não consegui salvar. Confira a internet e tente de novo.");
  }
  /* primeira vez: aparece por cima da casa já aberta. Se o banco não responder, não atrapalha */
  C.perguntarAtuacao = async function () {
    const d = await ler(); if (!d || d.psicologo !== null && d.usos.length) return;
    C.janela({ titulo: "Antes de começar", fixa: true, semFoco: true, corpo: '<p style="margin:0 0 14px">São duas perguntas, só na primeira vez. Depois, você pode mudar em Ajustes.</p>' + campos(d),
      botoes: [{ txt: "Salvar e continuar", acao: async function (j) { if (await salvar(j.el)) { j.fechar(); C.toast("Resposta salva."); } } }] });
  };
  C.ajustesAtuacao = async function (raiz) {
    raiz.innerHTML = '<section class="t-cartao" style="max-width:640px"><p style="margin:0">Abrindo…</p></section>';
    const d = await ler(); if (!raiz.isConnected) return;
    if (!d) { raiz.innerHTML = '<section class="t-cartao" style="max-width:640px"><p style="margin:0">Não consegui abrir agora. Atualize a página e tente de novo.</p></section>'; return; }
    raiz.innerHTML = '<section class="t-cartao" style="max-width:640px">' + campos(d) + '<button class="t-btn" type="button">Salvar</button></section>';
    raiz.querySelector(".t-btn").addEventListener("click", async function (e) { e.target.classList.add("carregando"); if (await salvar(raiz)) C.toast("Salvo."); e.target.classList.remove("carregando"); });
  };
})(window.Casa);
