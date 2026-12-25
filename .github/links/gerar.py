"""Gera sozinho (GitHub Actions, a cada 30 min, ou na mão) as páginas dos links com o nome do teste: site/<terapeuta>/<teste>/?c=CÓDIGO
Cada pasta tem a prévia do WhatsApp (título, descrição e imagem do teste com a foto da terapeuta) e leva para
/teste/?t=<terapeuta>&<parâmetro do teste>=CÓDIGO. A raiz /<terapeuta>/ leva para a página dela.
Também grava o 404.html do site, que faz o mesmo caminho para terapeuta ou teste novo (sem a prévia, até rodar este gerador de novo).
Só para os testes que cada terapeuta tem (travas_paginas.dados.testes, lido pela função pública travas_paginas_links).
Teste que saiu da página perde a pasta; teste ou terapeuta novos ganham a pasta e a imagem da prévia.
uso (na raiz do site): python3 -I .github/links/gerar.py   ->  grava .github/links/plano.json com as imagens a gerar (node .github/links/og.js)"""
import hashlib, html, json, os, re, shutil, sys, urllib.request

SITE = "https://ressignificarterapiaseconsultorias.com"
TESTES = {
    "travas": dict(pasta="teste-de-travas", param="c", nome="Teste de Travas Mentais", selo="Teste de Travas Mentais", h1="O que está <em>travando</em> você?",
                   sub="Descubra, em poucos minutos, quais das 10 travas mentais estão mais ativas em você hoje.", chips=["Cerca de 7 minutos", "Pelo celular", "Resultado em números"]),
    "tracos": dict(pasta="tracos-de-carater", param="ct", nome="Teste de Traços de Caráter", selo="Teste de Traços de Caráter", h1="Os seus <em>traços</em> de caráter",
                   sub="Entenda os traços que moldam o jeito como você sente, reage e se relaciona. Individual ou casal.", chips=["Individual ou casal", "Pelo celular", "Mapa dos traços"]),
    "mpcc": dict(pasta="mpcc", param="mp", nome="MPCC · Mapa de Perfil Comportamental e Competências", selo="MPCC · Perfil e competências", h1="O seu <em>perfil</em> em 8 dimensões",
                 sub="Um mapa das suas competências comportamentais, com radar e relatório completo.", chips=["8 dimensões", "Pelo celular", "Relatório em PDF"]),
    "disc": dict(pasta="disc", param="dc", nome="Análise Comportamental DISC", selo="Análise Comportamental DISC", h1="O seu perfil <em>DISC</em>",
                 sub="Como você age no trabalho: Dominância, Influência, Estabilidade e Conformidade.", chips=["8 a 12 minutos", "Pelo celular", "Relatório completo"]),
    "ansiedade": dict(pasta="teste-de-ansiedade", param="an", nome="Teste de Ansiedade", selo="Teste de Ansiedade · Acompanhamento", h1="Como está a sua <em>ansiedade</em>?",
                      sub="Um retrato em 6 áreas, com escala validada, e o acompanhamento da sua evolução.", chips=["Cerca de 7 minutos", "Pelo celular", "Evolução a cada 15 dias"]),
    "vida": dict(pasta="mapa-da-vida", param="vi", nome="Mapa da Vida", selo="Mapa da Vida · Check-up", h1="Como está <em>cada área</em> da sua vida?",
                 sub="Um check-up rápido das 12 áreas da sua vida, numa roda que mostra por onde começar.", chips=["Cerca de 5 minutos", "Pelo celular", "Roda das 12 áreas"]),
    "procrastinacao": dict(pasta="mapa-da-procrastinacao", param="pc", nome="Mapa da Procrastinação", selo="Mapa da Procrastinação", h1="O que está por trás da sua <em>procrastinação</em>?",
                           sub="Um mapa em 9 áreas do que faz você adiar, com o seu perfil predominante.", chips=["Cerca de 8 minutos", "Pelo celular", "9 áreas e o seu perfil"]),
    "profissional": dict(pasta="mapa-profissional", param="pf", nome="Mapa Profissional", selo="Mapa Profissional", h1="O que combina com você <em>no trabalho</em>?",
                         sub="Os seus interesses, o seu jeito de decidir e de trabalhar, as suas forças e a sua energia.", chips=["Cerca de 10 minutos", "Pelo celular", "Interesses e energia"]),
    "autoestima": dict(pasta="mapa-da-autoestima", param="ae", nome="Mapa da Autoestima", selo="Mapa da Autoestima", h1="Como está a sua relação <em>com você</em>?",
                       sub="Um mapa em 6 áreas da sua autoestima, com as 2 que mais pesam hoje.", chips=["Cerca de 6 minutos", "Pelo celular", "6 áreas"]),
    "dinheiro": dict(pasta="mapa-do-dinheiro", param="mf", nome="Mapa do Dinheiro", selo="Mapa do Dinheiro", h1="Como está a sua relação com o <em>dinheiro</em>?",
                     sub="Um mapa em 6 áreas da sua relação com o dinheiro, com o primeiro passo.", chips=["Cerca de 6 minutos", "Pelo celular", "6 áreas"]),
    "familia": dict(pasta="travas-em-familia", param="c", extra="f=1", nome="Raízes em Família", selo="Para pais, mães e responsáveis", h1="Raízes em <em>Família</em>",
                    sub="Descubra o que você carrega da sua história e como isso aparece na vida do seu filho.", chips=["Cerca de 8 minutos", "Pelo celular", "Resultado na hora"]),
    "serena": dict(pasta="termometro-emocional-feminino", param="c", nome="Termômetro Emocional Feminino", selo="Termômetro Emocional Feminino", h1="Termômetro <em>Emocional Feminino</em>",
                   sub="Um retrato do seu equilíbrio emocional em 7 pilares, num mapa em teia.", chips=["7 pilares", "Pelo celular", "Mapa em teia"]),
    "esquemas": dict(pasta="esquemas-emocionais", param="c", nome="Mapeamento de Esquemas Emocionais", selo="Esquemas Emocionais", h1="Mapeamento de <em>Esquemas Emocionais</em>",
                     sub="Entenda os padrões emocionais que se repetem na sua vida, a partir do modelo de Young.", chips=["5 partes", "Pelo celular", "Resultado detalhado"]),
    "tdah": dict(pasta="perfil-cognitivo", param="c", nome="Mapeamento de Perfil Cognitivo/Comportamental", selo="Perfil Cognitivo/Comportamental", h1="Mapeamento de <em>Perfil Cognitivo</em>",
                 sub="Traços importantes do seu funcionamento no dia a dia: atenção, organização, impulsividade e regulação emocional.", chips=["15 a 20 minutos", "Pelo celular", "Não substitui laudo"]),
}
ALIAS = {"serena": ["mente-serena"], "esquemas": ["esquemas"], "tdah": ["tdah"]}          # nomes antigos das pastas: os links já enviados continuam funcionando
def pastas_do_teste(t, pg_og=None):
    """pasta principal (a terapeuta pode ter a sua em travas_paginas.dados.og.pastas) e as antigas, que viram atalhos"""
    padrao = TESTES[t]["pasta"]
    prin = ((pg_og or {}).get("pastas") or {}).get(t) or padrao
    outras = [x for x in [padrao] + ALIAS.get(t, []) if x != prin]
    return prin, outras
def montar_mapas(todas):
    """todas: {pasta: chave do teste}. Gera o redirecionador das páginas fixas e o mapa do 404 com TODAS as pastas (atuais e antigas)"""
    global REDIRECIONA, CHAVES_JS
    mapa = {pasta: {"p": TESTES[k]["param"], **({"f": 1} if TESTES[k].get("extra") else {})} for pasta, k in todas.items()}
    REDIRECIONA = ("var M=" + json.dumps(mapa, separators=(",", ":")) + ";var p=location.pathname.split('/').filter(Boolean);var q=new URLSearchParams(location.search);"
                   "var c=q.get('c')||q.get('codigo')||'';var d=new URLSearchParams();d.set('t',(p[0]||'').toLowerCase());var m=M[(p[1]||'').toLowerCase()];"
                   "if(c&&m){d.set(m.p,c);if(m.f)d.set('f','1');}q.forEach(function(v,k){if(k!=='c'&&k!=='codigo'&&k!=='t')d.set(k,v);});"
                   "location.replace('/teste/?'+d.toString()+location.hash);")
    CHAVES_JS = json.dumps(todas, separators=(",", ":"))


montar_mapas({T["pasta"]: k for k, T in TESTES.items()})
e = html.escape


def pagina(titulo, desc, img, url):
    # sem o Pixel do Meta de propósito: o endereço de um teste emocional já diz algo sobre a saúde de quem abriu (dado sensível, LGPD)
    return f'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(titulo)}</title>
<meta name="description" content="{e(desc)}">
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ressignificar Terapias &amp; Consultorias">
<meta property="og:title" content="{e(titulo)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{e(img)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{e(titulo)}">
<meta property="og:url" content="{e(url)}">
<meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#121317">
<style>html,body{{margin:0;height:100%;background:#121317;color:#F4ECDD;font-family:system-ui,sans-serif;display:grid;place-items:center;text-align:center}}a{{color:#E8CB7E}}</style>
<script>{REDIRECIONA}</script>
</head><body><p>Abrindo o mapa… <a href="/teste/?t={e(url.split('/')[3])}">toque aqui se não abrir</a>.</p></body></html>
'''


PAGINA_404 = '''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ressignificar Terapias &amp; Consultorias</title><meta name="robots" content="noindex">
<style>html,body{margin:0;min-height:100%;background:#121317;color:#F4ECDD;font-family:system-ui,sans-serif}main{max-width:520px;margin:0 auto;padding:22vh 20px;text-align:center}a{color:#E8CB7E}#n{display:none}</style>
<script>
/* link com o nome do teste (site/<terapeuta>/<teste>/?c=CÓDIGO) de terapeuta ou teste novo: confere a página e abre o teste */
(function(){var p=location.pathname.split('/').filter(Boolean);
if(p.length<1||p.length>2||!/^[a-z0-9-]{3,60}$/i.test(p[0])||(p[1]&&!/^[a-z0-9-]{2,40}$/i.test(p[1]))){document.documentElement.className='nao';return;}
fetch('https://gobjhepmnijoceirwgow.supabase.co/rest/v1/rpc/travas_pagina_publica',{method:'POST',headers:{'Content-Type':'application/json',apikey:'__CHAVE__',Authorization:'Bearer __CHAVE__'},body:JSON.stringify({p_slug:p[0].toLowerCase()})})
.then(function(r){return r.json();}).then(function(t){if(!(t&&t.ok)){document.documentElement.className='nao';return;}var K=__CHAVES__,ts=(t.dados&&t.dados.testes)||['travas'];if(p[1]&&ts.indexOf(K[p[1].toLowerCase()])<0){location.replace('/'+p[0].toLowerCase()+'/');return;}(function(){__REDIRECIONA__})();})
.catch(function(){document.documentElement.className='nao';});})();
</script><style>html.nao #n{display:block}html.nao #a{display:none}</style></head>
<body><main><p id="a">Abrindo…</p><div id="n"><h1 style="font-weight:500">Página não encontrada</h1><p>Confira o link que você recebeu ou <a href="/">volte para o início</a>.</p></div></main></body></html>
'''



MARCA = "<!-- gerado por .github/links/gerar.py -->"
RESERVADAS = {"areademembros", "cobranca", "grupo", "img", "midia", "produtos", "teste", "teste-de-travas", "familia", "politica-de-privacidade"}


def main():
    raiz = os.getcwd()
    aqui = os.path.join(raiz, ".github", "links")
    idx = open(os.path.join(raiz, "teste", "index.html"), encoding="utf-8").read()
    chave = re.search(r'MEMBROS_KEY = "([^"]+)"', idx).group(1)
    req = urllib.request.Request("https://gobjhepmnijoceirwgow.supabase.co/rest/v1/rpc/travas_paginas_links", data=b"{}", method="POST",
                                 headers={"apikey": chave, "Authorization": "Bearer " + chave, "Content-Type": "application/json"})
    paginas = json.load(urllib.request.urlopen(req, timeout=60))
    man_arq = os.path.join(aqui, "manifesto.json")
    manifesto = json.load(open(man_arq, encoding="utf-8")) if os.path.exists(man_arq) else {}
    novo_man, plano = {}, []
    todas = {T["pasta"]: k for k, T in TESTES.items()}
    for k in ALIAS:
        for a in ALIAS[k]:
            todas[a] = k
    for pg in paginas:
        for k, pst in (((pg.get("og") or {}) if isinstance(pg.get("og"), dict) else {}).get("pastas") or {}).items():
            if k in TESTES and re.match(r"^[a-z0-9-]{2,40}$", str(pst)):
                todas[pst] = k
        for k in ("travas",):
            todas.setdefault("teste-de-travas", "travas")
    montar_mapas(todas)
    pastas_teste = set(todas)
    for pg in paginas:
        slug, nome = pg["slug"], (pg.get("nome") or "").strip()
        testes = [t for t in pg.get("testes") or [] if t in TESTES]
        if not testes or not re.match(r"^[a-z0-9-]{3,60}$", slug):
            continue
        if slug in RESERVADAS:
            continue                                   # pasta do próprio site com o mesmo nome (não mexe)
        marca = pg.get("marca") or nome
        ov = pg.get("og") if isinstance(pg.get("og"), dict) else {}              # ajustes da terapeuta (travas_paginas.dados.og)
        manter, pastas_prin, versoes = set(), {}, {}
        for t in testes:
            T = TESTES[t]
            prin, outras = pastas_do_teste(t, ov)
            pastas_prin[t] = prin
            manter.update([prin] + outras)
            pasta = os.path.join(raiz, slug, prin)
            os.makedirs(pasta, exist_ok=True)
            url = f"{SITE}/{slug}/{prin}/"
            tx = (ov.get("textos") or {}).get(t) or {}
            titulo = f"{tx.get('titulo') or T['nome']} · {nome}"
            desc = tx.get("desc") or (T["sub"] + " Pelo celular, com " + nome.split()[0] + ".")
            item = dict(saida=os.path.join(slug, prin, "og.jpg"), foto=(ov.get("fotos") or {}).get(t) or ov.get("foto") or pg.get("foto") or "",
                        selo=tx.get("selo") or T["selo"], h1=tx.get("h1") or T["h1"], sub=tx.get("sub") or T["sub"], chips=tx.get("chips") or T["chips"], marca=marca.upper(),
                        **({"tema": "claro"} if ((ov.get("temas") or {}).get(t) or ov.get("tema")) == "claro" else {}))
            h = hashlib.sha1(json.dumps(item, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
            versoes[t] = h[:8]                                                   # ?v= muda quando a imagem muda: o WhatsApp não fica com a prévia antiga
            conteudo = pagina(titulo, desc, url + "og.jpg?v=" + h[:8], url).replace("<!doctype html>", "<!doctype html>\n" + MARCA, 1)
            open(os.path.join(pasta, "index.html"), "w", encoding="utf-8").write(conteudo)
            for antiga in outras:                                                # nomes antigos: mesma prévia, para os links já enviados continuarem abrindo
                pa = os.path.join(raiz, slug, antiga); os.makedirs(pa, exist_ok=True)
                open(os.path.join(pa, "index.html"), "w", encoding="utf-8").write(conteudo)
                if os.path.exists(os.path.join(pa, "og.jpg")): os.remove(os.path.join(pa, "og.jpg"))
            novo_man[slug + "/" + prin] = h
            if manifesto.get(slug + "/" + prin) != h or not os.path.exists(os.path.join(pasta, "og.jpg")):
                plano.append(item)
        # testes que saíram da página: a pasta some
        for d in os.listdir(os.path.join(raiz, slug)):
            if d in pastas_teste and d not in manter:
                shutil.rmtree(os.path.join(raiz, slug, d))
        T0 = TESTES["travas" if "travas" in testes else testes[0]]
        url = f"{SITE}/{slug}/"
        desc = "Mapas de autoconhecimento pelo celular, com " + nome.split()[0] + ": " + ", ".join((((ov.get("textos") or {}).get(t) or {}).get("titulo") or TESTES[t]["nome"]) for t in testes) + "."
        open(os.path.join(raiz, slug, "index.html"), "w", encoding="utf-8").write(pagina(f"Mapas com {nome}", desc, f"{SITE}/{slug}/{pastas_prin['travas' if 'travas' in testes else testes[0]]}/og.jpg?v={versoes['travas' if 'travas' in testes else testes[0]]}", url).replace("<!doctype html>", "<!doctype html>\n" + MARCA, 1))
        novo_man[slug] = "pagina"
    open(os.path.join(raiz, "404.html"), "w", encoding="utf-8").write(PAGINA_404.replace("__CHAVE__", chave).replace("__CHAVES__", CHAVES_JS).replace("__REDIRECIONA__", REDIRECIONA))
    json.dump(novo_man, open(man_arq, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump(plano, open(os.path.join(aqui, "plano.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("páginas:", len([k for k in novo_man if "/" in k]), "· imagens a gerar:", len(plano))


if __name__ == "__main__":
    main()
