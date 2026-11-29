"""A ANALISE enxuta · 28/11/2026 (1.1 do pente final, ok dele: "Tirar").

Na versão rápida, 11.202 das 18.499 chaves da ANALISE saem sempre em branco, sem célula: os cartões `r53.*` (o cartão
virou de preencher), as Melhorias, Formas e Restrições custom e os avisos delas, e base / mestre viu / definição /
requisitos do tipo e do talento de entidade. Pesavam só como texto: três células por linha (chave, célula, parte), no
CSV que o bot baixa e em cada leitura da aba.

Aqui essas linhas ficam vazias por inteiro, no mesmo lugar. Nenhuma linha anda: os pedaços do Apps Script
(CriacaoAnalise, PecasAnalise, EntidadesAnalise...), os planos das oficiais que citam linha da ANALISE e o A1:B8 que a
PR 143 do bot lê ficam como estavam. A primeira linha esvaziada ganha a marca `formato.enxuta` = Sim, e o bot
(RPG---BOT, `ficha_leitor.completar_enxuta`) repõe as chaves vazias ao ler. Sem o bot novo, a ficha enxuta é lida como
exportação incompleta: primeiro o deploy do bot, depois a ficha.

A lista é a mesma do bot (`ficha_esquema.OMITIVEIS`). Uma linha em branco fora dela fica onde está, com a chave.
"""
import re

from openpyxl.utils.cell import coordinate_from_string

ABA = "ANALISE"
MARCA = "formato.enxuta"
OMITIVEIS = re.compile(
    r'r53\.(?:entidade|feitico|classe0|liberacao|maxima)\..+'
    r'|custom\.(?:melhoria|forma|restricao)\.\d+\.[a-z_0-9]+'
    r'|aviso\.custom\.(?:forma|melhoria|restricao|talento_entidade|tipo_entidade)\.\d+'
    r'|custom\.talento_entidade\.\d+\.(?:base|mestre_viu|requisitos)'
    r'|custom\.tipo_entidade\.\d+\.(?:base|definicao|mestre_viu)')


def _vazio(v):
    return v is None or v == ""


def aplica(layout):
    """Esvazia as linhas omitíveis da ANALISE no `layout` e põe a marca na primeira. Devolve o resumo."""
    aba = next(a for a in layout["abas"] if a["nome"] == ABA)
    linhas = {}
    for cel in aba["celulas"]:
        col, row = coordinate_from_string(cel[0])
        linhas.setdefault(row, {})[col] = cel
    if any(c[1] == MARCA for l in linhas.values() for c in [l.get("A")] if c):
        raise SystemExit("analise_enxuta: a ANALISE já tem a marca formato.enxuta")
    tirar = sorted(r for r, l in linhas.items() if r > 1 and "A" in l and OMITIVEIS.fullmatch(str(l["A"][1]))
                   and _vazio(l.get("B", [None, None])[1]) and _vazio(l.get("C", [None, None])[1]))
    # uma chave omitível com valor ou célula é engano da geração: a ficha não pode esconder conta
    cheias = [l["A"][1] for r, l in linhas.items() if r > 1 and "A" in l and OMITIVEIS.fullmatch(str(l["A"][1]))
              and r not in set(tirar)]
    if cheias:
        raise SystemExit(f"analise_enxuta: {len(cheias)} chave(s) omitível(is) com valor ou célula, ex.: {cheias[:3]}")
    if not tirar:
        raise SystemExit("analise_enxuta: nenhuma linha em branco para tirar; a versão rápida mudou?")
    # a última linha precisa continuar com chave: o Apps Script cria analise.estado em getLastRow() + 1, e a PR 143 do
    # bot lê as 40 últimas linhas da grade (revisão do 1.1, 28/11/2026)
    if max(tirar) == max(r for r, l in linhas.items() if "A" in l):
        raise SystemExit("analise_enxuta: a última linha da ANALISE ficaria vazia")
    fora = {id(linhas[r][c]) for r in tirar for c in linhas[r]}
    estilo = linhas[tirar[0]]["A"][2]
    aba["celulas"] = [c for c in aba["celulas"] if id(c) not in fora]
    r0 = tirar[0]
    aba["celulas"] += [[f"A{r0}", MARCA, estilo], [f"B{r0}", "Sim", estilo], [f"D{r0}", "cabeçalho", estilo]]
    return {"vazias": len(tirar), "marca": r0, "linhas": aba["linhas"]}
