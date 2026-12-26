/* Craques da loja. Cada linha: [código, nome, de onde é, grupo ("clube" ou "selecao"), setor (G goleiro, D defesa, M meio, A ataque),
   velocidade, chute, passe, drible, defesa, pele (0 clara a 5 escura), corte de cabelo, cor do cabelo, barba, altura, faixa na cabeça]
   Cortes e cores estão em boneco.js. O preço sai das habilidades (veja precoDe em loja.js). O código nunca muda: é ele que fica guardado na compra. */
export const CRAQUES = [
  ["c01", "Rafa Trovão", "Recife", "clube", "A", 84, 80, 66, 82, 34, 3, 2, 0, 0, 1],
  ["c02", "Duda Canhão", "Recife", "clube", "M", 70, 84, 78, 70, 55, 1, 1, 1, 1, 1.02],
  ["c03", "Paredão Lima", "Recife", "clube", "G", 58, 40, 62, 38, 84, 2, 1, 0, 1, 1.08],
  ["c04", "Zé Muralha", "Rio", "clube", "D", 68, 48, 64, 52, 86, 4, 0, 0, 0, 1.06],
  ["c05", "Tico Foguete", "Rio", "clube", "A", 93, 76, 62, 84, 30, 5, 4, 0, 0, .96],
  ["c06", "Maestro Nino", "São Paulo", "clube", "M", 66, 72, 92, 80, 58, 2, 3, 1, 2, .98],
  ["c07", "Biro Tanque", "São Paulo", "clube", "D", 72, 55, 68, 56, 82, 3, 7, 0, 1, 1.05],
  ["c08", "Léo Pintura", "Minas", "clube", "A", 80, 88, 70, 86, 36, 1, 7, 2, 0, 1],
  ["c09", "Guga Mão de Ferro", "Sul", "clube", "G", 60, 42, 66, 40, 90, 0, 1, 3, 2, 1.1],
  ["c10", "Juca Motorzinho", "Sul", "clube", "M", 82, 66, 80, 74, 70, 2, 1, 0, 0, .95],
  ["s01", "Dom Camisa 10", "Brasil", "selecao", "A", 88, 91, 88, 97, 35, 2, 2, 0, 0, .97, 1],
  ["s02", "Capitão Portela", "Portugal", "selecao", "A", 86, 97, 78, 86, 40, 1, 7, 0, 0, 1.06],
  ["s03", "El Mago", "Argentina", "selecao", "A", 82, 93, 95, 98, 32, 0, 1, 1, 1, .93],
  ["s04", "Raio Azul", "França", "selecao", "A", 99, 92, 80, 93, 38, 4, 1, 0, 0, 1],
  ["s05", "Gigante do Norte", "Noruega", "selecao", "A", 90, 96, 66, 78, 45, 0, 3, 4, 0, 1.1],
  ["s06", "Muro Vermelho", "Holanda", "selecao", "D", 80, 60, 74, 66, 95, 4, 5, 0, 1, 1.09]
].map(([id, nome, origem, grupo, setor, vel, chu, pas, dri, def, pele, cabelo, cor, barba, alto, faixa]) => ({ id, nome, origem, grupo, setor, atr: { vel, chu, pas, dri, def }, visual: { pele, cabelo, cor, barba, alto, faixa: !!faixa } }));
