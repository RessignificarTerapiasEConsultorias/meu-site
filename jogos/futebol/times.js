/* Times: [nome, desenho da camisa, cores da camisa, calção]. Desenhos: lisa, vertical, horizontal, faixa (diagonal), peito.
   São só nomes e cores; não usamos escudos. */
window.TIMES = Object.fromEntries([
  ["nautico", "Náutico", "vertical", ["#D8182B", "#ffffff"], "#ffffff"],
  ["sport", "Sport", "horizontal", ["#C8102E", "#151515"], "#151515"],
  ["santacruz", "Santa Cruz", "horizontal", ["#D8182B", "#ffffff", "#151515"], "#151515"],
  ["botafogo", "Botafogo", "vertical", ["#151515", "#ffffff"], "#151515"],
  ["flamengo", "Flamengo", "horizontal", ["#C3151C", "#151515"], "#ffffff"],
  ["fluminense", "Fluminense", "vertical", ["#7A1631", "#ffffff", "#0B6B45"], "#ffffff"],
  ["vasco", "Vasco", "faixa", ["#151515", "#ffffff"], "#151515"],
  ["corinthians", "Corinthians", "lisa", ["#ffffff"], "#151515"],
  ["palmeiras", "Palmeiras", "lisa", ["#0B6B3A"], "#ffffff"],
  ["saopaulo", "São Paulo", "peito", ["#ffffff", "#E1172B", "#151515"], "#ffffff"],
  ["santos", "Santos", "lisa", ["#ffffff"], "#ffffff"],
  ["gremio", "Grêmio", "vertical", ["#1E9BDC", "#151515", "#ffffff"], "#151515"],
  ["inter", "Internacional", "lisa", ["#D8182B"], "#ffffff"],
  ["atleticomg", "Atlético-MG", "vertical", ["#151515", "#ffffff"], "#151515"],
  ["cruzeiro", "Cruzeiro", "lisa", ["#1746B5"], "#ffffff"],
  ["bahia", "Bahia", "peito", ["#ffffff", "#1560BD", "#E1172B"], "#1560BD"],
  ["vitoria", "Vitória", "horizontal", ["#D8182B", "#151515"], "#ffffff"],
  ["fortaleza", "Fortaleza", "horizontal", ["#1450B4", "#E1172B", "#ffffff"], "#1450B4"],
  ["ceara", "Ceará", "vertical", ["#151515", "#ffffff"], "#151515"],
  ["athleticopr", "Athletico-PR", "vertical", ["#C8102E", "#151515"], "#151515"],
  ["coritiba", "Coritiba", "peito", ["#ffffff", "#0B6B3A", "#0B6B3A"], "#151515"]
].map(([id, nome, tipo, cores, calcao]) => [id, { nome, tipo, cores, calcao }]));
