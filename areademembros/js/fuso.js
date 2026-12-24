/* Fuso horário: um lugar só para as contas de data e hora entre quem atende e o cliente.
   A sessão é escrita no relógio de quem atende (data + hora + fuso) e vira um instante exato; cada pessoa vê no seu horário.
   Tudo aqui é conta pura: não lê nem grava nada. Os nomes de fuso são os oficiais (ex.: America/Recife, Europe/Stockholm). */
(function (raiz) {
  "use strict";
  const z = function (n) { return String(n).padStart(2, "0"); };
  const PADRAO = "America/Sao_Paulo";

  /* nome em português para os fusos mais usados; os outros mostram a cidade do próprio nome */
  const NOMES = {
    "America/Sao_Paulo": "Brasília", "America/Recife": "Recife", "America/Fortaleza": "Fortaleza", "America/Maceio": "Maceió", "America/Bahia": "Salvador",
    "America/Belem": "Belém", "America/Araguaina": "Palmas", "America/Santarem": "Santarém", "America/Manaus": "Manaus", "America/Cuiaba": "Cuiabá",
    "America/Campo_Grande": "Campo Grande", "America/Porto_Velho": "Porto Velho", "America/Boa_Vista": "Boa Vista", "America/Rio_Branco": "Rio Branco",
    "America/Eirunepe": "Eirunepé", "America/Noronha": "Fernando de Noronha",
    "Europe/Lisbon": "Lisboa", "Atlantic/Azores": "Açores", "Atlantic/Madeira": "Madeira", "Europe/London": "Londres", "Europe/Dublin": "Dublin", "Europe/Madrid": "Madri",
    "Europe/Paris": "Paris", "Europe/Brussels": "Bruxelas", "Europe/Amsterdam": "Amsterdã", "Europe/Berlin": "Berlim", "Europe/Zurich": "Zurique", "Europe/Rome": "Roma",
    "Europe/Vienna": "Viena", "Europe/Stockholm": "Estocolmo", "Europe/Oslo": "Oslo", "Europe/Copenhagen": "Copenhague", "Europe/Helsinki": "Helsinque",
    "Europe/Warsaw": "Varsóvia", "Europe/Athens": "Atenas", "Europe/Istanbul": "Istambul", "Europe/Moscow": "Moscou", "Europe/Luxembourg": "Luxemburgo",
    "America/New_York": "Nova York", "America/Chicago": "Chicago", "America/Denver": "Denver", "America/Los_Angeles": "Los Angeles", "America/Toronto": "Toronto",
    "America/Vancouver": "Vancouver", "America/Mexico_City": "Cidade do México", "America/Bogota": "Bogotá", "America/Lima": "Lima", "America/Santiago": "Santiago",
    "America/Argentina/Buenos_Aires": "Buenos Aires", "America/Montevideo": "Montevidéu", "America/Asuncion": "Assunção", "America/La_Paz": "La Paz",
    "Africa/Luanda": "Luanda", "Africa/Maputo": "Maputo", "Africa/Johannesburg": "Joanesburgo", "Atlantic/Cape_Verde": "Cabo Verde",
    "Asia/Dubai": "Dubai", "Asia/Jerusalem": "Jerusalém", "Asia/Kolkata": "Índia", "Asia/Shanghai": "Xangai", "Asia/Tokyo": "Tóquio", "Asia/Singapore": "Singapura",
    "Australia/Sydney": "Sydney", "Australia/Perth": "Perth", "Pacific/Auckland": "Auckland"
  };
  const BRASIL = ["America/Sao_Paulo", "America/Recife", "America/Fortaleza", "America/Maceio", "America/Bahia", "America/Belem", "America/Araguaina", "America/Santarem",
    "America/Noronha", "America/Manaus", "America/Cuiaba", "America/Campo_Grande", "America/Porto_Velho", "America/Boa_Vista", "America/Rio_Branco"];
  const FORA = ["Europe/Lisbon", "Europe/London", "Europe/Dublin", "Europe/Madrid", "Europe/Paris", "Europe/Brussels", "Europe/Amsterdam", "Europe/Berlin", "Europe/Zurich",
    "Europe/Rome", "Europe/Vienna", "Europe/Stockholm", "Europe/Oslo", "Europe/Copenhagen", "Europe/Helsinki", "Europe/Warsaw", "Europe/Athens", "Europe/Luxembourg",
    "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Toronto", "America/Vancouver", "America/Mexico_City", "America/Bogota",
    "America/Lima", "America/Santiago", "America/Argentina/Buenos_Aires", "America/Montevideo", "America/Asuncion", "Africa/Luanda", "Africa/Maputo",
    "Africa/Johannesburg", "Atlantic/Cape_Verde", "Asia/Dubai", "Asia/Jerusalem", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland"];

  function valido(f) { if (!f || typeof f !== "string") return false; try { new Intl.DateTimeFormat("pt-BR", { timeZone: f }); return true; } catch (e) { return false; } }
  function local() { try { const f = Intl.DateTimeFormat().resolvedOptions().timeZone; return valido(f) ? f : PADRAO; } catch (e) { return PADRAO; } }

  const cache = {};
  function leitor(fuso) {
    return cache[fuso] || (cache[fuso] = new Intl.DateTimeFormat("en-US", { timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short" }));
  }
  function partes(inst, fuso) {
    const o = {}; leitor(fuso).formatToParts(inst).forEach(function (p) { o[p.type] = p.value; });
    return { ano: +o.year, mes: +o.month, dia: +o.day, h: +o.hour % 24, min: +o.minute, s: +o.second, sem: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(o.weekday) };
  }
  /* quantos minutos o fuso está à frente do horário universal naquele instante */
  function desvio(inst, fuso) {
    const p = partes(inst, fuso);
    return Math.round((Date.UTC(p.ano, p.mes - 1, p.dia, p.h, p.min, p.s) - Math.floor(inst.getTime() / 1000) * 1000) / 60000);
  }
  /* relógio de um fuso (data "AAAA-MM-DD" + hora "HH:MM") → instante exato */
  function instante(data, hora, fuso) {
    if (!data || !hora || !valido(fuso)) return null;
    const d = String(data).slice(0, 10).split("-").map(Number), h = String(hora).split(":").map(Number);
    if (d.length !== 3 || isNaN(d[0]) || isNaN(h[0])) return null;
    const chute = Date.UTC(d[0], d[1] - 1, d[2], h[0], h[1] || 0, 0);
    let t = chute - desvio(new Date(chute), fuso) * 60000;
    t = chute - desvio(new Date(t), fuso) * 60000;          // segunda volta: acerta perto da virada do horário de verão
    return new Date(t);
  }
  /* instante → relógio de um fuso */
  function relogio(inst, fuso) {
    const p = partes(inst, fuso);
    return { data: p.ano + "-" + z(p.mes) + "-" + z(p.dia), hora: z(p.h) + ":" + z(p.min), sem: p.sem };
  }
  function gmt(fuso, inst) {
    const m = desvio(inst || new Date(), fuso), a = Math.abs(m);
    return "GMT" + (m < 0 ? "-" : "+") + Math.floor(a / 60) + (a % 60 ? ":" + z(a % 60) : "");
  }
  function cidade(fuso) { return NOMES[fuso] || String(fuso || "").split("/").pop().replace(/_/g, " "); }
  function rotulo(fuso, inst) { return cidade(fuso) + " (" + gmt(fuso, inst) + ")"; }
  /* como falar do fuso para uma pessoa: "horário de Brasília" para quase todo o Brasil; nos outros, a cidade e o desvio */
  function apelido(fuso, inst) {
    return BRASIL.indexOf(fuso) > -1 && desvio(inst || new Date(), fuso) === -180 ? "horário de Brasília" : "horário de " + cidade(fuso) + " (" + gmt(fuso, inst) + ")";
  }
  /* os dois lugares marcam a mesma hora naquele instante? */
  function mesmaHora(a, b, inst) { return a === b || desvio(inst || new Date(), a) === desvio(inst || new Date(), b); }

  /* textos prontos, em português, no fuso pedido */
  function texto(inst, fuso, estilo) {
    const op = estilo === "curto" ? { weekday: "short", day: "2-digit", month: "2-digit" } : estilo === "dia" ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "long", day: "numeric", month: "long", year: "numeric" };
    const t = new Intl.DateTimeFormat("pt-BR", Object.assign({ timeZone: fuso }, op)).format(inst).replace(/\.,/, ",");
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function hora(inst, fuso) { return relogio(inst, fuso).hora; }
  /* "terça-feira, 5 de janeiro, às 19:00" */
  function quando(inst, fuso) { return texto(inst, fuso, "dia") + ", às " + hora(inst, fuso); }
  /* quanto falta: "em 3 dias", "amanhã", "hoje, em 2 h", "em 20 min", "agora" */
  function falta(inst, fuso, agora) {
    agora = agora || new Date();
    const min = Math.round((inst.getTime() - agora.getTime()) / 60000);
    if (min <= 0) return "agora";
    if (min < 60) return "em " + min + " min";
    const hoje = relogio(agora, fuso).data, dia = relogio(inst, fuso).data;
    const dias = Math.round((Date.UTC.apply(null, dia.split("-").map(function (x, i) { return i === 1 ? x - 1 : +x; })) - Date.UTC.apply(null, hoje.split("-").map(function (x, i) { return i === 1 ? x - 1 : +x; }))) / 864e5);
    const hm = Math.floor(min / 60) + " h" + (min % 60 ? " " + (min % 60) + " min" : "");
    if (dias === 0) return "hoje, em " + hm;
    if (dias === 1) return min < 180 ? "em " + hm : "amanhã";
    return "em " + dias + " dias";
  }

  /* uma série de datas no relógio de quem atende: em que datas a hora do cliente muda (horário de verão de um dos dois) */
  function mudancas(datas, horaAtende, fusoAtende, fusoCliente) {
    const out = []; let anterior = null;
    (datas || []).forEach(function (d) {
      const i = instante(d, horaAtende, fusoAtende); if (!i) return;
      const h = hora(i, fusoCliente);
      if (h !== anterior) { out.push({ data: d, hora: h, inicio: i }); anterior = h; }
    });
    return out;
  }

  /* lista para escolher o fuso: Brasil primeiro, depois os de fora; "extra" entra se não estiver na lista */
  function lista(extra) {
    const agora = new Date(), vistos = {}, out = [];
    const por = function (f, grupo) { if (!valido(f) || vistos[f]) return; vistos[f] = 1; out.push({ fuso: f, grupo: grupo, rotulo: rotulo(f, agora) }); };
    BRASIL.forEach(function (f) { por(f, "Brasil"); });
    FORA.forEach(function (f) { por(f, "Outros países"); });
    (Array.isArray(extra) ? extra : [extra]).forEach(function (f) { por(f, "Outros países"); });
    return out;
  }
  function opcoes(escolhido, extra, vazio) {
    const l = lista([escolhido].concat(extra || [])); let h = vazio ? '<option value="">' + vazio + "</option>" : "", grupo = "";
    l.forEach(function (o) {
      if (o.grupo !== grupo) { h += (grupo ? "</optgroup>" : "") + '<optgroup label="' + o.grupo + '">'; grupo = o.grupo; }
      h += '<option value="' + o.fuso + '"' + (o.fuso === escolhido ? " selected" : "") + ">" + o.rotulo + "</option>";
    });
    return h + (grupo ? "</optgroup>" : "");
  }

  /* agenda: endereço que abre o evento já preenchido na Agenda Google, e o arquivo .ics para as outras agendas */
  const utc = function (d) { return d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + "T" + z(d.getUTCHours()) + z(d.getUTCMinutes()) + z(d.getUTCSeconds()) + "Z"; };
  function google(o) {
    const fim = new Date(o.inicio.getTime() + (o.minutos || 50) * 60000);
    let u = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(o.titulo || "Sessão") + "&dates=" + utc(o.inicio) + "/" + utc(fim);
    if (o.detalhes) u += "&details=" + encodeURIComponent(o.detalhes);
    if (o.local) u += "&location=" + encodeURIComponent(o.local);
    if (o.convidado) u += "&add=" + encodeURIComponent(o.convidado);
    if (o.fuso && valido(o.fuso)) u += "&ctz=" + encodeURIComponent(o.fuso);
    if (o.repetir && o.repetir.vezes > 1) u += "&recur=" + encodeURIComponent("RRULE:FREQ=WEEKLY;" + (o.repetir.intervalo > 1 ? "INTERVAL=" + o.repetir.intervalo + ";" : "") + "COUNT=" + o.repetir.vezes);
    return u;
  }
  function ics(o) {
    const fim = new Date(o.inicio.getTime() + (o.minutos || 50) * 60000);
    const t = function (s) { return String(s || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1"); };
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ressignificar//Sessao//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
      "UID:" + t(o.id || utc(o.inicio)) + "@ressignificar", "DTSTAMP:" + utc(o.agora || new Date()), "DTSTART:" + utc(o.inicio), "DTEND:" + utc(fim),
      "SUMMARY:" + t(o.titulo || "Sessão"), o.detalhes ? "DESCRIPTION:" + t(o.detalhes) : "", o.local ? "LOCATION:" + t(o.local) : "",
      "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", "DESCRIPTION:" + t(o.titulo || "Sessão"), "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n") + "\r\n";
  }

  const Fuso = { PADRAO: PADRAO, valido: valido, local: local, desvio: desvio, instante: instante, relogio: relogio, gmt: gmt, cidade: cidade, rotulo: rotulo, apelido: apelido, mesmaHora: mesmaHora,
    texto: texto, hora: hora, quando: quando, falta: falta, mudancas: mudancas, lista: lista, opcoes: opcoes, google: google, ics: ics };
  if (typeof module !== "undefined" && module.exports) module.exports = Fuso; else raiz.Fuso = Fuso;
})(typeof window !== "undefined" ? window : globalThis);
