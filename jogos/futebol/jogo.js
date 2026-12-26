/* Futebol: telas, opções e prêmios. As regras ficam em regras.js, o desenho em 3D em cena.js e os times em times.js. */
import { criarCena } from "./cena.js";
import { criarPartida, medidas, tamanho, NIVEIS } from "./regras.js";
import { escalacao, premiar, vitrine } from "./loja.js";
{
  const { el, escolha, limitar, bola: circulo, caixa } = Motor, T = window.TIMES;
  let cena = null, ajuste = { camera: "media" }; const GOLEIROS = ["#FF9F1C", "#B388FF"];
  const LETRAS = Object.keys(T), time = id => T[id] || T.nautico;
  const SONS = { carrinho: "queda", trave: "capacete", defesa: "colete" };
  const TEMPOS = [[180, "3 minutos"], [300, "5 minutos"], [600, "10 minutos"]];
  const acerta = c => ({ ...c, formato: tamanho(c.formato | 0), segundos: TEMPOS.some(t => t[0] === +c.segundos) ? +c.segundos : 180, modo: NIVEIS[c.modo] ? c.modo : "medio" });

  /* camisas */
  const media = t => { const s = [0, 0, 0], l = t.tipo === "peito" || t.tipo === "faixa" ? [t.cores[0], t.cores[0], t.cores[1]] : t.cores; for (const c of l) for (let i = 0; i < 3; i++) s[i] += parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) / l.length; return s; };
  const contraste = (a, b) => { const x = media(a), y = media(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  function uniformes(c) {        // se as cores se confundem, o segundo time usa a camisa reserva que mais se destaca
    const a = time(c.time0), b = time(c.time1); if (contraste(a, b) >= 90) return [a, b];
    return [a, ["#ffffff", "#FFD23F", "#151515"].map(k => ({ ...b, tipo: "lisa", cores: [k] })).reduce((x, y) => contraste(a, y) > contraste(a, x) ? y : x)];
  }
  const NS = "http://www.w3.org/2000/svg";
  function camisa(t) {
    const s = document.createElementNS(NS, "svg"), id = "c" + Math.random().toString(36).slice(2); s.setAttribute("viewBox", "0 0 40 40"); s.setAttribute("class", "camisa"); s.setAttribute("aria-hidden", "true");
    const f = "M12 4 2 11l5 9 4-2v18h18V18l4 2 5-9-10-7q-8 7-16 0z", n = t.cores.length; let g = `<path d="M0 0h40v40H0z" fill="${t.cores[0]}"/>`;
    if (t.tipo === "vertical") for (let i = 0; i < 10; i++) g += `<path d="M${i * 4} 0h4v40h-4z" fill="${t.cores[i % n]}"/>`;
    if (t.tipo === "horizontal") for (let i = 0; i < 8; i++) g += `<path d="M0 ${i * 5}h40v5H0z" fill="${t.cores[i % n]}"/>`;
    if (t.tipo === "faixa") g += `<path d="M8 4l8-4 18 34-8 6z" fill="${t.cores[1]}"/>`;
    if (t.tipo === "peito") g += `<path d="M0 14h40v5H0z" fill="${t.cores[1]}"/><path d="M0 21h40v5H0z" fill="${t.cores[2]}"/>`;
    s.innerHTML = `<clipPath id="${id}"><path d="${f}"/></clipPath><g clip-path="url(#${id})">${g}</g><path d="${f}" fill="none" stroke="#14204A" stroke-width="2.5" stroke-linejoin="round"/>`; return s;
  }

  function partida(bruta, elenco, api) {
    const config = acerta(bruta), roupas = uniformes(config), nomes = [time(config.time0).nome, time(config.time1).nome], sozinho = elenco.length === 1 && elenco[0].id === "eu";
    const p = criarPartida(config, elenco, { evento: (s, a) => api.evento(SONS[s] || s, a), fim: d => api.fim({ ...d, sozinho }) }, { nomes, escalacoes: sozinho ? [escalacao(config.formato), []] : [[], []] });
    const C = p.mundo, { gente, bola, pessoas } = p, dono = q => pessoas.find(h => h.p === q.i); let relogio = 0;
    return Object.assign(p, {
      desenho(c, id, v, dt) {
        const eu = pessoas.find(h => h.id === id), meu = eu && gente[eu.p], joga = v.estado === "jogando" || v.estado === "pausa", w = v.w, h = v.h; relogio += dt;
        cena.desenhar({ rumo: p.rumo, C, gente, bola, gols: p.gols, chave: elenco, roupas, goleiros: GOLEIROS, joga, relogio, camera: ajuste.camera, donoDe: dono, meu, fase: p.fase, parado: p.parado, cartao: bola.cartao && [bola.cartao[0], bola.cartao[1], relogio - (p.relogio - bola.cartao[2])] }, w, h, dt); if (!joga) return;
        const texto = (t, x, y, cor, tam) => { c.font = `800 ${tam}px Nunito,system-ui,sans-serif`; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 4; c.strokeStyle = "#14204A"; c.strokeText(t, x, y); c.fillStyle = cor; c.fillText(t, x, y); };
        for (const q of gente) { const d = dono(q), nome = d ? d.nome : bola.dono === q ? q.nome : ""; if (!nome || q.fora) continue; const o = cena.ponto(q.x, 190, q.y, w, h); if (o) texto(nome, o.x, o.y - (q === meu ? 16 : 0), q === meu ? "#FFC21A" : d ? "#fff" : "#DDE7FF", 14); }
        const a = p.parado; if (a && p.fase === "parado" && meu && a.cobra === meu) { const toque = !!document.querySelector(".arena.toque"); texto(a.tipo === "penalti" ? (toque ? "Pênalti: mire com o controle e toque em Chutar" : "Pênalti: mire com as setas e aperte Espaço") : toque ? "Toque em Passar ou Chutar para cobrar" : "Aperte X para passar ou Espaço para chutar", w / 2, h * (toque ? .22 : .8), "#FFC21A", Math.min(18, w / 30)); }
        if (eu && eu.p < 0) texto("Seu jogador foi expulso e não há outro livre", w / 2, h * .22, "#FFC21A", 16);
        if (w < h) return;   // celular em pé: sem espaço para o mapa
        const mw = Math.min(150, w * .2), k = mw / C.w, mh = C.h * k, mx = 12, my = h < 480 ? 58 : 70; c.globalAlpha = .9; caixa(c, mx, my, mw, mh, 6, "#14204A", 0); c.strokeStyle = "#ffffff55"; c.lineWidth = 1; c.strokeRect(mx + C.x1 * k, my + C.y1 * k, C.L * k, C.H * k); c.beginPath(); c.moveTo(mx + C.cx * k, my + C.y1 * k); c.lineTo(mx + C.cx * k, my + C.y2 * k); c.stroke();
        for (const q of gente) if (!q.fora) circulo(c, mx + q.x * k, my + q.y * k, q === meu ? 5 : 3.2, q === meu ? "#FFC21A" : roupas[q.time].cores[0], q === meu ? 0 : 1); circulo(c, mx + bola.x * k, my + bola.y * k, 2.4, "#fff", 0); c.globalAlpha = 1;
      }
    });
  }

  const rolagens = {};   // guarda a posição das listas de times
  window.jogo = Motor.criar({
    id: "futebol", nome: "Futebol", fundo: "#1E9450", max: 10, cena3d: true,
    preparar(arena) { cena = criarCena(arena); },
    ajustes: [{ id: "camera", nome: "Câmera", padrao: "media", itens: [["perto", "Perto"], ["media", "Média"], ["longe", "Longe"]] }], ajustar(v) { ajuste = { ...v }; },
    resumo: "Onze contra onze, com dois tempos, faltas e juiz. Ganhe moedas, compre craques na loja e monte seu time.",
    controles: {
      teclado: [["Setas ou WASD", "andar"], ["Espaço", "chutar"], ["X", "passar"], ["C", "carrinho"], ["Q", "trocar de jogador"], ["P", "pausar"]],
      toque: [["Círculo da esquerda", "andar e mirar"], ["Chutar", "chuta a gol; no alto, cabeceia"], ["Passar", "toca para o colega na direção do controle"], ["Carrinho", "desliza para tomar a bola; por trás é falta"], ["Trocar", "muda para o jogador mais perto da bola"]]
    },
    acoes: [{ id: "trocar", nome: "Trocar", teclas: ["KeyQ", "KeyL"] }, { id: "carrinho", nome: "Carrinho", teclas: ["KeyC", "KeyZ"] }, { id: "passe", nome: "Passar", teclas: ["KeyX", "KeyK"] }, { id: "chute", nome: "Chutar", teclas: ["Space", "KeyJ"] }],
    config: { formato: 11, segundos: 180, modo: "medio", time0: "nautico", time1: "sport" },
    lados: c => [0, 1].map(i => ({ nome: time(c["time" + i]).nome, marca: camisa(uniformes(c)[i]), vagas: Math.min(5, tamanho(c.formato | 0) - 1) })),
    opcoes(bruta, mudar, { souDono, lado, sozinho }) {
      const c = acerta(bruta), d = el("div"), regras = [escolha("Jogadores de cada lado", [[11, "11 contra 11"], [7, "7 contra 7"], [5, "5 contra 5"]], c.formato, v => mudar("formato", v), souDono), escolha("Tempo de jogo (dois tempos)", TEMPOS, c.segundos, v => mudar("segundos", v), souDono),
        escolha(sozinho ? "Dificuldade" : "Dificuldade dos robôs", Object.entries(NIVEIS).map(([k, v]) => [k, v.nome]), c.modo, v => mudar("modo", v), souDono)];
      for (const i of sozinho ? [0, 1] : [lado]) {
        const f = el("fieldset", "escolha"), g = el("div", "times"); f.append(el("legend", "", sozinho ? (i ? "Time adversário" : "Seu time") : "Time do seu lado"));
        for (const id of LETRAS) { const b = el("button", c["time" + i] === id ? "op sim" : "op"); b.type = "button"; b.setAttribute("aria-pressed", c["time" + i] === id); b.append(camisa(T[id]), T[id].nome); b.onclick = () => { rolagens[i] = g.scrollTop; mudar("time" + i, id); }; g.append(b); }
        g.onscroll = () => { rolagens[i] = g.scrollTop; }; requestAnimationFrame(() => { g.scrollTop = rolagens[i] || 0; }); f.append(g); d.append(f);
      }
      d.append(...regras); return d;
    },
    partida,
    loja: (t, refazer) => vitrine(t, refazer),
    resultado(fim, id, elenco) {
      const l = (elenco.find(e => e.id === id) || { lado: 0 }).lado, a = fim.gols[l], b = fim.gols[1 - l], ganho = premiar(fim, id, a > b ? 1 : a < b ? -1 : 0, a);
      return { titulo: a > b ? "Vitória!" : a < b ? "Derrota" : "Empate", texto: `${fim.nomes[0]} ${fim.gols[0]} x ${fim.gols[1]} ${fim.nomes[1]}. ${ganho.texto}`, pontos: a };
    }
  });
  document.getElementById("ja")?.remove();
}
