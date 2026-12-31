/* Feriados nacionais, pontos facultativos e datas comemorativas do Brasil, para qualquer ano.
   DatasBR.do("2027-01-01") -> [{ nome, tipo: "feriado" | "facultativo" | "data" }], o feriado sempre primeiro.
   Conferido em 31/12/2026 com o calendário de 2027 (feriados e datas comemorativas). */
window.DatasBR = (function () {
  "use strict";
  const FERIADO = { "01-01": "Confraternização Universal", "04-21": "Tiradentes", "05-01": "Dia do Trabalho", "09-07": "Independência do Brasil", "10-12": "Nossa Senhora Aparecida", "11-02": "Finados", "11-15": "Proclamação da República", "11-20": "Consciência Negra", "12-25": "Natal" };
  const DATA = { "01-06": "Dia de Reis", "01-24": "Dia dos Aposentados", "01-30": "Dia da Saudade", "03-08": "Dia da Mulher", "03-15": "Dia do Consumidor", "03-20": "Dia da Felicidade", "03-22": "Dia da Água", "04-02": "Dia da Conscientização do Autismo", "04-07": "Dia Mundial da Saúde", "04-23": "Dia do Livro",
    "05-15": "Dia da Família", "05-20": "Dia do Pedagogo", "05-22": "Dia do Abraço", "06-05": "Dia do Meio Ambiente", "06-12": "Dia dos Namorados", "06-24": "São João", "06-29": "São Pedro", "07-15": "Dia do Homem", "07-20": "Dia do Amigo", "07-26": "Dia dos Avós", "08-11": "Dia do Estudante e do Advogado", "08-22": "Dia do Folclore", "08-27": "Dia do Psicólogo",
    "09-01": "Começa o Setembro Amarelo", "09-09": "Dia do Administrador", "09-10": "Dia de Prevenção ao Suicídio", "09-15": "Dia do Cliente", "09-22": "Dia do Contador", "09-30": "Dia da Secretária", "10-01": "Dia do Idoso", "10-05": "Dia do Empreendedor", "10-10": "Dia da Saúde Mental", "10-12": "Dia das Crianças", "10-13": "Dia do Terapeuta Ocupacional", "10-15": "Dia do Professor", "10-18": "Dia do Médico", "10-28": "Dia do Servidor Público", "10-31": "Halloween",
    "11-19": "Dia da Bandeira", "12-24": "Véspera de Natal", "12-31": "Véspera de Ano-Novo" };
  const z = function (n) { return String(n).padStart(2, "0"); }, iso = function (d) { return z(d.getUTCMonth() + 1) + "-" + z(d.getUTCDate()); };
  function pascoa(a) {   /* calendário gregoriano */
    const c = a % 19, s = Math.floor(a / 100), r = a % 100, h = (19 * c + s - Math.floor(s / 4) - Math.floor((s - Math.floor((s + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (s % 4) + 2 * Math.floor(r / 4) - h - r % 4) % 7, m = Math.floor((c + 11 * h + 22 * l) / 451), t = h + l - 7 * m + 114;
    return new Date(Date.UTC(a, Math.floor(t / 31) - 1, t % 31 + 1));
  }
  const anos = {};
  function ano(a) {
    if (anos[a]) return anos[a];
    const m = {}, por = function (k, nome, tipo) { (m[k] = m[k] || []).push({ nome: nome, tipo: tipo }); };
    const p = pascoa(a), dep = function (n) { const d = new Date(p); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
    const semana = function (mes, dia, n, mais) { const d = new Date(Date.UTC(a, mes - 1, 1)); d.setUTCDate(1 + (dia - d.getUTCDay() + 7) % 7 + (n - 1) * 7 + (mais || 0)); return iso(d); };
    Object.keys(FERIADO).forEach(function (k) { por(k, FERIADO[k], "feriado"); }); por(dep(-2), "Sexta-feira Santa", "feriado");
    por(dep(-48), "Segunda de Carnaval", "facultativo"); por(dep(-47), "Carnaval", "facultativo"); por(dep(-46), "Quarta-feira de Cinzas", "facultativo"); por(dep(60), "Corpus Christi", "facultativo");
    por(dep(0), "Páscoa", "data"); por(semana(5, 0, 2), "Dia das Mães", "data"); por(semana(8, 0, 2), "Dia dos Pais", "data"); por(semana(11, 4, 4, 1), "Black Friday", "data");
    Object.keys(DATA).forEach(function (k) { por(k, DATA[k], "data"); });
    return (anos[a] = m);
  }
  return { do: function (d) { return ano(+d.slice(0, 4))[d.slice(5)] || []; }, tipo: { feriado: "Feriado nacional", facultativo: "Ponto facultativo", data: "Data comemorativa" } };
})();
