// Regras da escala da casa. A partir de 31/12/2026 (Vitória) os dois se alternam dia sim, dia não.
export const INICIO = "2026-12-31";
const DIA = 86400000;
const ms = d => Date.parse(d + "T00:00:00Z");
export const somar = (d, n) => new Date(ms(d) + n * DIA).toISOString().slice(0, 10);
export const semana = d => new Date(ms(d)).getUTCDay();
export const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const daVez = d => ((ms(d) - ms(INICIO)) / DIA) % 2 === 0 ? "Vitória" : "Maurício";

// Registro diário: não é tarefa, não conta na porcentagem e não vira "não feito".
export const REGISTRO = { id: "ignorante", nome: "Maurício foi ignorante hoje", de: "Vitória" };

export function tarefas(d) {
  if (d < INICIO) return [];
  const vez = daVez(d);
  const lista = [
    { id: "louca", nome: "Louça", nota: "Inclui limpar pia e fogão", de: vez },
    { id: "bagunca", nome: "Bagunça", de: vez },
    { id: "varrer", nome: "Varrer", de: vez },
  ];
  if (semana(d) === 1) lista.push(
    { id: "cama", nome: "Lavar roupa de cama", nota: "Lavar, estender e forrar. Se não secar, pegar outro", de: vez },
    { id: "roupa", nome: "Lavar roupa normal", nota: "Todas as roupas", de: vez },
  );
  if (semana(d) === 1) lista.push({ id: "massagem", nome: "Massagem na Vitória", de: "Maurício" });
  if (semana(d) === 5) lista.push({ id: "massagem", nome: "Massagem no Maurício", de: "Vitória" });
  // Tarefa única.
  if (d === "2026-12-31") lista.push({ id: "cesto", nome: "Esvaziar o cesto de roupa", nota: "Guardar a sandália e o sapato no guarda-roupa", de: "Vitória" });
  // Uma vez por mês, no primeiro sábado.
  if (semana(d) === 6 && +d.slice(8) <= 7) lista.push({ id: "banheiro", nome: "Lavar o banheiro", nota: "Uma vez por mês", de: "Maurício" });
  lista.push(
    { id: "cafe", nome: "Café", de: "Vitória" },
    { id: "almoco", nome: "Almoço", de: "Vitória" },
    { id: "jantar", nome: "Jantar", de: "Vitória" },
    { id: "garrafa_mauricio", nome: "Garrafa de água", nota: "Encher a cada copo d'água", de: "Maurício" },
    { id: "garrafa_vitoria", nome: "Garrafa de água", nota: "Encher a cada copo d'água", de: "Vitória" },
  );
  return lista;
}
