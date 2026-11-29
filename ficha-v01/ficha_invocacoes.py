# -*- coding: utf-8 -*-
"""A aba INVOCAÇÕES: as entidades do personagem, cada uma com a ficha dela, e o conjunto. É a limpeza 29.

Não existe planilha viva desta aba. O desenho foi fechado com o Mizuki por estudo, em cinco rodadas, em 06/10/2026
(mockup/invocacao-estudo.html), e a aba nasce inteira aqui, como a FICHA AMALDIÇOADA. As decisões dele:
  · a ficha DEITADA, com a foto à esquerda, os números no meio e a mesa à direita ("algo mais de lado"), "visualmente
    atrativo, semelhante as outras paginas", com foto, nome, caixas e menus;
  · várias fichas numa grade ("A+B ... umas 2-3 colunas ... umas 5-6 linhas ... o jogador decide aonde vai preencher"):
    ele fechou em 2 colunas de 6, cada coluna com o grupo de colunas dela e cada fileira com o grupo de linhas;
  · o conjunto à esquerda, com a lista de todas ("mantem o conjunto ali na esquerda com a lista grande de invocações");
  · valor automático com Buff/Debuff ("que nem no sistema da ficha principal");
  · Liberação Máxima, Técnica Máxima e Expansão num grupo que nasce fechado, sem automação para liberar;
  · a foto larga ("aumentar a largura da imagem ... pra caber algo legal").

A GRADE. O estudo foi desenhado numa grade de colunas finas, como os outros. A aba não: com 2 colunas de 6 fichas ela
teria 120 mil células, e a troca de tema é feita célula a célula. Como a FICHA AMALDIÇOADA, cada coluna tem a largura
do que guarda: a ficha são três blocos de cinco colunas de 96 px (a foto, os números, a mesa), que são também as três
cartas de habilidade de cada fileira, com 480 px cada, a largura das cartas de lá. O Buff/Debuff fica embaixo do número,
e não ao lado, para todo valor caber numa coluna.

AS CONTAS moram numa aba oculta própria, a DADOS_INVOC: as tabelas do livro, uma linha de conta por ficha e uma por
carta de habilidade. A aba só mostra o resultado. Nenhuma fórmula usa LET nem LAMBDA (a regressão recalcula no
LibreOffice).

DE ONDE SAI CADA NÚMERO. A progressão da entidade, os pontos e o PE por Classe, as Formas, o alcance, os talentos, os
tipos, as aquisições, os trunfos e o que o Evocador muda saem do ficha-v01/invocacao-do-livro.json, que o
extrair_invocacao.py lê dos capítulos 16 e 17 do manual.txt. As Melhorias, as condições, as Restrições e os pares
proibidos são os da FICHA AMALDIÇOADA (catalogo-projeto-m.json e decisoes-ficha.json), lidos por ficha_amaldicoada.regras().

O QUE ESTA ABA NÃO FAZ: as Intervenções de Vínculo (são ações; a aba guarda os pontos), a lista de ritual e a
fabricação. O módulo expansao_domada.py acrescenta a conferência de requisitos
estruturados e do orçamento de especiais/domínio depois do layout final.
Técnica própria e histórico de aquisição dos degraus ainda exigem revisão da mesa.
"""
import json, math, os, re

import indice_ficha as ix
import ficha_pessoal as fp
import ficha_amaldicoada as fa
from leitura_buff import buff as leitura_buff  # 10/11/2026: Buff/Debuff decimal contra o dono

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOME = "INVOCAÇÕES"
IV = f"'{NOME}'!"
DADOS_IV = "DADOS_INVOC"
DI = f"{DADOS_IV}!"
APOIO = "as entidades, a montagem e a mesa"

# ---------------------------------------------------------------------------------------------
# A grade. A, B e C como na FICHA; o conjunto em três colunas; cada coluna de fichas com a lombada do nome, três blocos
# de cinco colunas e uma de respiro entre eles.
# ---------------------------------------------------------------------------------------------
# Quantas fichas a aba traz. O Mizuki fechou 2 × 6; a primeira etapa da construção monta uma só, para ele medir o
# construir() antes de a grade inteira entrar.
N_COLUNAS, N_FILEIRAS = 2, 6
PX_FINA, PX_CONJ, PX_BLOCO = 28, 107, 96
N_CONJ, N_BLOCO = 3, 5
C_CONJ = 4                                   # D, E e F; a G é o respiro
PASSO_COL = 1 + 3 * (N_BLOCO + 1)            # a lombada, e três blocos com o respiro depois de cada um
C = ix._col
L = ix._letras
_a1, _abs, _faixa, _A, _se = fa._a1, fa._abs, fa._faixa, fa._A, fa._se


def lombada(k):
    return C_CONJ + N_CONJ + 1 + PASSO_COL * k


def blocos(k):
    """a primeira coluna de cada um dos três blocos da coluna de fichas k"""
    return [lombada(k) + 1 + (N_BLOCO + 1) * j for j in range(3)]


def pontos_distribuidos(entrada):
    """Conta um dígito do menu mesmo quando a colagem o preserva como texto."""
    return f'=IF(ISTEXT({entrada}),IF(REGEXMATCH({entrada},"^[0-6]$"),VALUE({entrada}),0),N({entrada}))'


def ajuste_textual(entrada):
    """Buff/Debuff da entidade: a mesma leitura da ficha do jogador (leitura_buff).

    Inteiro vale ele mesmo; decimal, digitado ou colado, arredonda contra o dono
    (10/11/2026); outro texto vale zero.
    """
    return "=" + leitura_buff(entrada)


COLS = lombada(N_COLUNAS - 1) + PASSO_COL - 1          # a última é o respiro da direita
PX_COLUNAS = [PX_FINA] * 3 + [PX_CONJ] * N_CONJ + [PX_FINA] + ([PX_FINA] + ([PX_BLOCO] * N_BLOCO + [PX_FINA]) * 3) * N_COLUNAS
assert len(PX_COLUNAS) == COLS

# as linhas de uma ficha, contadas da faixa do nome
L0 = 9                                       # a primeira fileira de fichas, e o conjunto
N_ATR, N_PER, N_FAM, N_TAL, N_TALX, N_LIB = 5, 7, 5, 8, 3, 3
# 08/10/2026 (B41): a Integridade da entidade com alma. O corpo não autônomo não tem alma (Invocações em campo)
COM_ALMA, SEM_ALMA = "Com alma", "Sem alma"
# o que a caixa do estágio diz: inteira, os quatro estágios (Estágios de Integridade) e a entidade sem alma
ESTAGIOS = ("Alma inteira", "Estágio 1 · desvantagem em perícias", "Estágio 2 · metade do deslocamento, +1 PE por Classe",
            "Estágio 3 · desvantagem em ataques e TRs, Classe máxima à metade", "Estágio 4 · Inconsciente e Derrotada",
            "Sem alma · imune a dano de Alma")
EM_USO = ("MÃO 1", "MÃO 2", "VESTE")         # o equipamento em uso, um lugar por linha
N_GUARDA = 6                                 # as linhas de item guardado
N_BAS, N_ESP, N_EXT = 2, 8, 3
N_MEL, N_RES = 4, 2
# a carta de habilidade
F_TIT, F_NOME, F_ROT, F_TXT, F_TXT_FIM, F_N1, F_N2, F_N3, F_ALC, F_MEL, F_RES, F_CONTA, F_AMP, F_AV = 0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 14, 16, 17, 19
ALT = 21
ALT_TRUNFO = 8
# 07/10/2026: a foto ficou mais alta que larga (480 por 546 px), pedido do Mizuki, e a ficha desceu três linhas
# 26/11/2026 (etapa 4 da versão rápida): a lista inteira de perícias entra embaixo da definição, e o resto desce 11 linhas
O = {"per": 46, "hab": 57, "h": 59, "tal": 81, "mais": 91, "m": 93, "trilha": 159, "x": 161, "talx": 183, "trunfos": 188,
     "lib": 190, "tm": 199, "fim": 206}
N_PER_LIN = 8                                # perícias por bloco na lista: três blocos lado a lado
# a ação do cartão de preencher, num menu (o nome da peça é livre, então a ficha não deduz mais a ação dela)
ACOES_DA_ENTIDADE = ("Atuação básica", "Padrão", "Bônus", "Reação", "Ação Completa", "Padrão · em dois turnos",
                     "Ação Completa · em dois turnos")
PASSO_LIN = O["fim"] + 3
ABRE_BAS, ABRE_ESP = (1, 11), (1, 4, 8, 12, 16, 20, 24, 28)
# as dez cartas na ordem em que o nível abre: a primeira fileira é o que uma entidade de nível baixo tem
ORDEM = [("bas", 0), ("esp", 0), ("esp", 1), ("bas", 1), ("esp", 2), ("esp", 3), ("esp", 4), ("esp", 5), ("esp", 6), ("esp", 7)]
LIN = L0 + PASSO_LIN * N_FILEIRAS - 3 + fa.RESPIRO
N_ROL = N_COLUNAS * N_FILEIRAS

TINTA, FUNDO, PAINEL, ALTO, PAPEL, ACENTO = fa.TINTA, fa.FUNDO, fa.PAINEL, fa.ALTO, fa.PAPEL, fa.ACENTO
OSSO, TEXTO, FRACO = fa.OSSO, fa.TEXTO, fa.FRACO
_CAIXA = fa._CAIXA
ESTILOS = dict(fa.ESTILOS)
ESTILOS.update({
    "numero":   [["Oswald", 14.0, OSSO, False, False], ACENTO, _CAIXA, ["center", "center", False, 0], None],
    "lombada":  [["Oswald", 9.0, OSSO, False, False], TINTA, None, ["center", "top", False, 90], None],
    "lomb_num": [["Oswald", 9.0, OSSO, False, False], ACENTO, None, ["center", "center", False, 0], None],
    # a caixa da foto: a mesma da CARTEIRA (ver moldura_foto.py), para a imagem inserida na célula
    "foto":     [["Yuji Syuku", 22.0, "FF756588", False, False], PAPEL, _CAIXA, ["center", "center", True, 0], None],
    # o que o jogador digita em número: os pontos de atributo, e o Buff/Debuff embaixo de cada valor calculado
    "pontos":   [["Roboto", 10.0, OSSO, False, False], PAINEL, _CAIXA, ["center", "center", False, 0], '0" pt"'],
    "bd":       [["Roboto", 9.0, FRACO, False, False], PAINEL, _CAIXA, ["center", "center", False, 0], '"B/D "+0;"B/D "-0;"B/D "0'],
    "digita":   [["Oswald", 16.0, OSSO, False, False], PAINEL, _CAIXA, ["center", "center", False, 0], None],
    "rol":      [["Roboto", 9.0, OSSO, False, False], PAINEL, _CAIXA, ["left", "center", False, 0], None],
    "barra":    fp.ESTILOS["barra"],
})
T_ERRO, T_AVISO = fa.T_ERRO, fa.T_AVISO
INESCAPAVEL = "Inescapável"          # a peça que o Acerto da Expansão da domada paga (preço Médio), pelo livro final
VERMELHO, BRANCO, AMBAR = fa.VERMELHO, fa.BRANCO, fa.AMBAR
NA_REGRA, DENTRO, SEM_NOME = fa.NA_REGRA, fa.DENTRO, fa.SEM_NOME
FORMA_INICIAL = fa.FORMA_INICIAL
TEXTO_FOTO = "FOTO\n式神"

ATRS = [("Força", "FOR"), ("Destreza", "DES"), ("Constituição", "CON"), ("Inteligência", "INT"), ("Essência", "ESS")]
TESTES = [("Físico", None), ("Vigor", 2), ("Intelecto", 3), ("Espírito", 4)]
DOMADA, SH_CRIACAO, CORPO_CRIACAO = "Maldição domada", "Shikigami de criação", "Corpo amaldiçoado de criação"
COM_CARGA, SEM_CARGA = "Com carga", "Sem carga"
RESOLVE = ["Ataque", "TR Físico", "TR Vigor", "TR Intelecto", "TR Espírito"]
PRINCIPAL, PARCERIA, MULTIPLAS = "Invocação Principal", "Parceria", "Múltiplas Invocações"
PROPRIO = "Talento Próprio"
# as peças que a conta cita pelo nome, além das que a FICHA AMALDIÇOADA já confere contra o catálogo
PECAS_CITADAS = ("Precisão",)


def sinal(x):
    return f'IF({x}>=0,"+","−")&ABS({x})'


def regras():
    """tudo o que a aba lê: o invocacao-do-livro.json, e as peças da FICHA AMALDIÇOADA"""
    LIV = json.load(open(os.path.join(RAIZ, "ficha-v01", "invocacao-do-livro.json"), encoding="utf-8"))
    CAT = json.load(open(os.path.join(RAIZ, "catalogo-projeto-m.json"), encoding="utf-8"))
    TEC = json.load(open(os.path.join(RAIZ, "ficha-v01", "tecnica-do-livro.json"), encoding="utf-8"))
    RA = fa.regras(CAT, TEC)
    nomes_pecas = list({p["nome"] for p in RA["pecas"]}|{p.get("base",p["nome"]) for p in RA["pecas"]})
    falta = [n for n in PECAS_CITADAS + tuple(LIV["reduzidas"]) if n not in nomes_pecas]
    falta += [f["nome"] for f in LIV["formas"] if f["nome"] not in CAT["formas"]] + [n for n in CAT["formas"] if n not in [f["nome"] for f in LIV["formas"]]]
    falta += [t for t in (DOMADA, SH_CRIACAO, CORPO_CRIACAO) if t not in [x["nome"] for x in LIV["tipos"]]]
    falta += [t for t in (PRINCIPAL, PARCERIA, MULTIPLAS) if t not in LIV["trilhas"] or CAT["trilhas"].get(t) != "Evocador"]
    if falta or LIV["familias"] != RA["familias"]:
        raise SystemExit(f"ficha_invocacoes: o livro e o catalogo nao batem em {falta or 'Familias'}: a conta da aba cita esses nomes")
    if len(LIV["progressao"]) != 7 or LIV["marcos"] != CAT["progressao"]["marcos"] or len(LIV["tecnica_maxima"]) != 3:
        raise SystemExit("ficha_invocacoes: a progressao da entidade nao tem mais sete Classes, ou os marcos mudaram")
    # o preço de cada peça por Classe: Leve, Média e Pesada, e as três com o desconto da Família Livre, que na entidade
    # é metade da Classe PARA BAIXO, com desconto mínimo de 1 e preço mínimo de 1 (no Fundamento é para cima)
    classes = []
    for c in LIV["classes"]:
        k = c["classe"]
        cheio = [fa.preco(p, k) for p in (1, 2, 3)]
        classes.append({"classe": k, "precos": cheio + [max(1, p - max(1, k // 2)) for p in cheio], "limite": c["melhorias"],
                        "pontos": c["pontos"]})
    lim = {int(c): int(m) for faixa, m, _ in TEC["melhorias_por_classe"] for c in range(int(faixa[0]), int(faixa[-1]) + 1)}
    if any(lim[c["classe"]] != c["limite"] for c in classes):
        raise SystemExit("ficha_invocacoes: o limite de Melhorias da entidade deixou de ser o do Fundamento")
    do_fund = {f["nome"]: f for f in RA["formas"]}
    formas = []
    for f in LIV["formas"]:
        g = do_fund[f["nome"]]
        if fa.PESO.get(f["custa"], 0) != g["peso"] or int(f["embutida"]) != g["embutida"]:
            raise SystemExit(f"ficha_invocacoes: a Forma {f['nome']} da entidade nao custa mais o que custa no Fundamento")
        formas.append({"nome": f["nome"], "exige": f["exige"] or "", "peso": g["peso"], "embutida": g["embutida"],
                       "devolve": g.get("devolve", ""), "tipo": g["tipo"],
                       "resolve": "Ataque" if g["resolve"] == "Acerto" else "TR" if g["tr"] else "—", "tr": g["tr"],
                       "grau1": g["grau1"], "grau2": g["grau2"], "alvos": g["alvos"],
                       "na_zero": int(f["nome"] not in ("Cura", "Onda"))})
    # o alcance de cada Forma em cada faixa de Classe da entidade (0, 1 a 5, 6 e 7), degrau a degrau, pelas escadas do
    # Fundamento, partindo das bases do capítulo 17
    esc = TEC["escadas"]
    def a_base(forma, escada, faixa):
        t = LIV["area"].get(forma) if escada in ("raio", "comprimento", "linha") else LIV["alcance"].get(forma)
        if t is None or t[faixa].startswith("Indispon"):
            return None
        if escada=="linha":return t[faixa]
        m = re.match(r"(\d+(?:,\d+)?)", t[faixa])
        return m.group(1) + " m" if m else None
    alcance = []
    for f in formas:
        for faixa, nome_da_faixa in enumerate(("classe 0", "classes 1 a 5", "classe 6", "classe 7")):
            partes = []
            for parte in fa.ALCANCE[f["nome"]]:
                if parte is None:
                    partes.append([""] * fa.GRAUS_NA_TABELA)
                    continue
                antes, escada, _, depois = parte
                depois = depois.replace("em você", "nela")
                if escada is None:
                    partes.append([antes + depois] * fa.GRAUS_NA_TABELA)
                    continue
                b = a_base(f["nome"], escada, faixa)
                partes.append(["—" if b is None else antes + fa.sobe(esc[escada], b, g) + depois for g in range(fa.GRAUS_NA_TABELA)])
            alcance.append([f"{f['nome']} · {nome_da_faixa}"] + [fa._ini(x) for x in partes[0]] + partes[1])
    # os talentos: o texto inteiro é o do Catálogo (o tecnica-do-livro.json), e o Próprio entra uma vez por Categoria
    faz = {p["nome"]: p["faz"] for p in TEC["passivas"]}
    talentos = []
    for t in LIV["talentos"]:
        if t["nome"] not in faz:
            raise SystemExit(f"ficha_invocacoes: o talento {t['nome']} da entidade nao esta nos Talentos do livro")
        if t["nome"] == PROPRIO:
            talentos += [{"nome": f"{PROPRIO} (CE {k})", "ce": k, "faz": "Escreva nas Anotações o benefício, o gatilho, o alcance, os usos, "
                          "o custo e se ele pode ser desligado, fechados com o mestre."} for k in t["ce"]]
        else:
            talentos.append({"nome": t["nome"], "ce": t["ce"], "faz": faz[t["nome"]]})
    teto = {n: x["ce"] for x in LIV["teto_de_ce"] for n in x["niveis"]}
    abre_tal = [1] + LIV["marcos"]
    if sorted(teto) != abre_tal or len(abre_tal) != N_TAL:
        raise SystemExit("ficha_invocacoes: os niveis em que a entidade ganha talento nao sao mais o 1 e os marcos")
    return {"LIV": LIV, "classes": classes, "formas": formas, "alcance": alcance, "pecas": RA["pecas"], "restricoes": RA["restricoes"],
            "pares": RA["pares"], "familias": RA["familias"], "notas_familia": RA["notas_familia"], "talentos": talentos,
            "abre_tal": abre_tal, "teto_tal": [teto[n] for n in abre_tal],
            "pericias": [[n, v["atributo"]] for n, v in CAT["pericias"].items()],
            "reduzidas": LIV["reduzidas"], "oficios": list(CAT["oficios"])}


# ---------------------------------------------------------------------------------------------
# Onde cada caixa mora. Uma função só, lida pela aba, pelas contas da DADOS_INVOC, pela regressão e pelo desenhador.
# ---------------------------------------------------------------------------------------------
def lugares():
    """[(número da ficha, fileira, coluna de fichas)], coluna por coluna: a 1 é a de cima da primeira coluna"""
    return [(k * N_FILEIRAS + j + 1, j, k) for k in range(N_COLUNAS) for j in range(N_FILEIRAS)]


def linha_da_fileira(j):
    return L0 + PASSO_LIN * j


def celulas_da_ficha(r, k):
    """os endereços das caixas de uma ficha: as de digitar, as de menu e as que a planilha calcula"""
    sp = lombada(k)
    a, b, c = ([x + i for i in range(N_BLOCO)] for x in blocos(k))
    g = {"lombada_num": _a1(sp, r), "lombada": _a1(sp, r + 2), "numero": _a1(a[0], r), "titulo": _a1(a[1], r),
         # --- quem ela é
         "nome": _a1(a[0], r + 4), "foto": _a1(a[0], r + 6), "tipo": _a1(a[0], r + 34), "aquis": _a1(a[0], r + 38),
         # 14/10/2026 (B46): o ofício compatível, ao lado do tipo
         "oficio": _a1(a[3], r + 34),
         "nivel_fixo": _a1(a[2], r + 38), "talisma": _a1(a[3], r + 38),
         "fam_rot": _a1(b[0], r + 37), "fam": [_a1(b[i], r + 39) for i in range(N_FAM)],
         # --- os números
         "status": [_a1(b[i], r + 4) for i in range(5)], "pontos_rot": _a1(b[0], r + 7),
         "total": [_a1(b[i], r + 9) for i in range(N_ATR)], "pts": [_a1(b[i], r + 11) for i in range(N_ATR)],
         "buff": [_a1(b[i], r + 12) for i in range(N_ATR)],
         "stat": [_a1(b[i], r + 15) for i in range(5)], "bstat": [_a1(b[i], r + 17) for i in range(5)],
         "tr": [_a1(b[i], r + 20) for i in range(4)], "btr": [_a1(b[i], r + 22) for i in range(4)], "trT": _a1(b[4], r + 20),
         "acerto": _a1(b[0], r + 25), "fis": _a1(b[3], r + 25),
         "per_rot": _a1(b[0], r + 28), "per": [_a1(b[0], r + 29 + i) for i in range(N_PER)],
         "perb": [_a1(b[3], r + 29 + i) for i in range(N_PER)],
         # 26/11/2026 (etapa 4): a lista inteira, embaixo da definição. "per" e "perb" ficam só como endereço (a ANALISE
         # ainda exporta as sete chaves antigas; as caixas ficam vazias)
         "per_tit": _a1(a[0], r + O["per"]), "per_bd": _a1(c[3], r + O["per"]),
         "per_lista": [{"nome": _a1(x[0], r + O["per"] + 2 + i % N_PER_LIN), "atr": _a1(x[2], r + O["per"] + 2 + i % N_PER_LIN),
                        "treinada": _a1(x[3], r + O["per"] + 2 + i % N_PER_LIN), "total": _a1(x[4], r + O["per"] + 2 + i % N_PER_LIN)}
                       for i, x in ((i, (a, b, c)[i // N_PER_LIN]) for i in range(3 * N_PER_LIN))],
         # --- a mesa
         "vida": _a1(c[0], r + 4), "vida_max": _a1(c[1], r + 4), "temp": _a1(c[2], r + 4), "delta": _a1(c[3], r + 4),
         "reserva_rot": _a1(c[4], r + 3), "reserva": _a1(c[4], r + 4), "barra": _a1(c[0], r + 6),
         "alma": _a1(c[0], r + 9), "integ": _a1(c[1], r + 9), "integ_max": _a1(c[2], r + 9), "estagio": _a1(c[3], r + 9),
         "cond": _a1(c[0], r + 13), "notas": _a1(c[0], r + 18), "equip_rot": _a1(c[0], r + 23),
         "eq": [_a1(c[1], r + 24 + i) for i in range(len(EM_USO))], "eq_vol": [_a1(c[4], r + 24 + i) for i in range(len(EM_USO))],
         "guarda_rot": _a1(c[0], r + 27), "guarda": [_a1(c[0], r + 28 + i) for i in range(N_GUARDA)],
         "guarda_vol": [_a1(c[4], r + 28 + i) for i in range(N_GUARDA)],
         "corpo": _a1(c[0], r + 36),
         # --- embaixo
         "def": _a1(a[0], r + 43), "hab": _a1(a[0], r + O["hab"]),
         "tal_rot": _a1(a[0], r + O["tal"]), "tal_nv": [_a1(a[0], r + O["tal"] + 1 + i) for i in range(N_TAL)],
         "tal": [_a1(a[1], r + O["tal"] + 1 + i) for i in range(N_TAL)], "tal_txt": [_a1(a[4], r + O["tal"] + 1 + i) for i in range(N_TAL)],
         "talx": [_a1(a[1], r + O["talx"] + 1 + i) for i in range(N_TALX)], "talx_txt": [_a1(a[4], r + O["talx"] + 1 + i) for i in range(N_TALX)],
         "cartas": {}, "lib": [], "blocos": (a, b, c), "r": r}
    # as cartas de habilidade: a primeira fileira, as três de "mais habilidades" e a do repertório da Trilha
    pos = [(r + O["h"], x) for x in blocos(k)] + [(r + O["m"] + (ALT + 1) * (i // 3), blocos(k)[i % 3]) for i in range(len(ORDEM) - 3)]
    for (tipo, n), p in zip(ORDEM, pos):
        g["cartas"][(tipo, n)] = p
    for n in range(N_EXT):
        g["cartas"][("ext", n)] = (r + O["x"], blocos(k)[n])
    for n in range(N_LIB):
        c0, r0 = blocos(k)[n], r + O["lib"]
        g["lib"].append({"r0": r0, "c0": c0, "classe": _a1(c0, r0 + 1), "nome": _a1(c0 + 1, r0 + 1), "pe": _a1(c0 + 4, r0 + 1),
                         "como": _a1(c0, r0 + 2), "pontos": _a1(c0, r0 + 6), "acao": _a1(c0, r0 + 7)})
    c0, r0 = blocos(k)[0], r + O["tm"]
    g["tm"] = {"r0": r0, "c0": c0, "nome": _a1(c0, r0 + 1), "pe": _a1(c0 + 4, r0 + 1), "como": _a1(c0, r0 + 2),
               "dados": _a1(c0, r0 + 6), "acao": _a1(c0, r0 + 7)}
    c0 = blocos(k)[1]
    g["exp"] = {"r0": r0, "c0": c0, "nome": _a1(c0, r0 + 1), "pe": _a1(c0 + 4, r0 + 1), "como": _a1(c0, r0 + 2),
                "degrau": _a1(c0, r0 + 6), "acerto": _a1(c0 + 2, r0 + 6), "pede": _a1(c0, r0 + 7)}
    return g


def celulas_da_carta(r0, c0):
    """os endereços das caixas de uma carta de habilidade. 26/11/2026 (etapa 4 da versão rápida): o cartão é de
    preencher, como o do personagem. O dano, a ação, o alcance, o nome de cada peça e o peso dela são do jogador; ao lado
    de cada Melhoria e de cada Restrição fica o menu do peso ("preco" e "dev"), e a linha do AMPLIAR virou as caixinhas
    Inescapável e Certeiro ("ines" e "cert") e o LIMITE ("ampliar", o mesmo endereço de antes)"""
    a, b, c, d, e = (c0 + k for k in range(5))
    return {"titulo": _a1(a, r0 + F_TIT), "classe": _a1(a, r0 + F_NOME), "nome": _a1(b, r0 + F_NOME), "estado": _a1(e, r0 + F_NOME),
            "como": _a1(a, r0 + F_TXT), "forma": _a1(a, r0 + F_N1), "dano": _a1(c, r0 + F_N1), "pe": _a1(e, r0 + F_N1),
            "tdano": _a1(a, r0 + F_N2), "rmenu": _a1(c, r0 + F_N2), "acao": _a1(a, r0 + F_N3), "resolve": _a1(c, r0 + F_N3),
            "alcance": _a1(a, r0 + F_ALC), "funcao": _a1(d, r0 + F_ALC),
            "mel": [_a1(b, r0 + F_MEL + i) for i in range(N_MEL)], "preco": [_a1(d, r0 + F_MEL + i) for i in range(N_MEL)],
            "res": [_a1(b, r0 + F_RES + i) for i in range(N_RES)], "dev": [_a1(d, r0 + F_RES + i) for i in range(N_RES)],
            "conta": _a1(b, r0 + F_CONTA), "ines": _a1(b, r0 + F_AMP), "cert": _a1(d, r0 + F_AMP),
            "ampliar": _a1(b, r0 + F_AMP + 1), "avisos": _a1(a, r0 + F_AV)}


def celulas_do_conjunto():
    d, e, f = C_CONJ, C_CONJ + 1, C_CONJ + 2
    r = L0
    return {"nivel": _a1(d, r + 4), "maestria": _a1(e, r + 4), "trilha": _a1(f, r + 4),
            "usa": _a1(d, r + 8), "ativas": _a1(e, r + 8), "corpos": _a1(f, r + 8),
            "rol_rot": _a1(d, r + 11), "rol": [_a1(d, r + 12 + i) for i in range(N_ROL)]}


# ---------------------------------------------------------------------------------------------
# A DADOS_INVOC: as tabelas, uma linha por ficha e uma por carta de habilidade.
# ---------------------------------------------------------------------------------------------
def trocas(layout, cor_da_barra=None):
    """a DADOS_INVOC inteira, e os endereços que a aba lê dela"""
    R = regras()
    LIV = R["LIV"]
    idx = ix.indice(layout)
    falta = [k for k in ("nivel", "maestria", "trilha", "atr_Essência", "atr_Inteligência", "nome") if not idx.get(k)]
    if falta:
        raise SystemExit(f"o indice da DADOS nao publica {falta}: a aba INVOCAÇÕES le essas caixas da FICHA")
    dados = ix._aba(layout, "DADOS")
    dcel = {r[0]: r for r in dados["celulas"]}
    cab = next(r[0] for r in dados["celulas"] if r[1] == "marcos")
    lin_cab = ix._lc(cab)[0]
    e_txt = next(r[2] for r in dados["celulas"] if ix._lc(r[0]) == (lin_cab + 1, 1))
    e_num = dcel[f"{cab[:-len(str(lin_cab))]}{lin_cab + 1}"][2]
    D = fa._Dados(dcel[cab][2], e_txt, e_num)
    F_ = lambda k: _A(idx[k], "FICHA!")
    CJ = celulas_do_conjunto()
    n_classes = len(R["classes"])

    # --- as tabelas do livro
    D.tabela("prog", ["nível da entidade", "classe máxima da entidade", "dados da básica", "pontos da especial"],
             [[p["de"], p["classe"], p["basica"], p["pontos"]] for p in LIV["progressao"]])
    PROG = D.faixa("prog")
    D.tabela("marcos", ["marco de atributo"], [[m] for m in LIV["marcos"]])
    MARCOS = D.faixa("marcos")
    D.tabela("classe", ["classe da especial", "leve", "média", "pesada", "leve livre", "média livre", "pesada livre",
                        "limite de melhorias", "pontos da classe"],
             [[c["classe"]] + c["precos"] + [c["limite"], c["pontos"]] for c in R["classes"]])
    PRECOS = _faixa(D.T["classe"][0] + 1, 2, D.T["classe"][0] + 6, 1 + n_classes)
    preco_da_classe = lambda c: _faixa(D.T["classe"][0] + 1, 1 + c, D.T["classe"][0] + 6, 1 + c)
    LIMITE, PONTOS = D.faixa("classe", so=7), D.faixa("classe", so=8)
    D.tabela("classe0", ["classe da escolha da trilha"], [[c] for c in range(0, n_classes + 1)])
    D.tabela("classe_lib", ["classe da liberação"], [[c] for c in range(3, n_classes + 1)])
    D.tabela("formas", ["forma", "a forma exige", "peso da forma", "restrição embutida", "tipo de dano da forma", "como resolve",
                        "resolve por teste", "degrau da primeira parte", "degrau da segunda parte", "mostra mais alvos", "existe na classe 0"],
             [[f["nome"], f["exige"], f["peso"], f["embutida"], f["tipo"], f["resolve"], f["tr"], f["grau1"], f["grau2"], f["alvos"],
               f["na_zero"]] for f in R["formas"]])
    forma_col = lambda k: D.faixa("formas", so=k)
    G_ = fa.GRAUS_NA_TABELA
    D.tabela("alcance", ["alcance de"] + [f"primeira parte +{g}" for g in range(G_)] + [f"segunda parte +{g}" for g in range(G_)], R["alcance"])
    ALC1 = _faixa(D.T["alcance"][0] + 1, 2, D.T["alcance"][0] + G_, D.T["alcance"][2])
    ALC2 = _faixa(D.T["alcance"][0] + 1 + G_, 2, D.T["alcance"][0] + 2 * G_, D.T["alcance"][2])
    # 07/10/2026 (D43 do livro): Condição, Prende e Cerca só entram na falha de um TR, mesmo numa habilidade de ataque
    D.tabela("pecas", ["peça", "família da peça", "peso da peça", "peça de controle", "efeito pela classe reduzida", "peça que pede TR"],
             [[p["nome"], p["familia"] or "", p["peso"], int(p["familia"] == "Controle"), int(p.get("base",p["nome"]) in R["reduzidas"]),
               p.get("pede_tr", 0)] for p in R["pecas"]])
    PECAS = D.faixa("pecas")
    if [p["peso"] for p in R["pecas"] if p["nome"] == INESCAPAVEL] != [2]:
        raise SystemExit(f"ficha_invocacoes: {INESCAPAVEL} deixou de ser uma Melhoria Media, e o Acerto da Expansao da domada usa o preco Medio dela")
    D.tabela("res", ["menu de restrição", "restrição", "o que devolve", "é de frequência", "menu de restrição leve"],
             [[r["rotulo"], r["nome"], r["devolve"], r["frequencia"], r["rotulo"] if r["devolve"] == 1 else ""] for r in R["restricoes"]])
    RES = D.faixa("res")
    D.tabela("talentos", ["talento", "categoria de efeito", "o que o talento faz", "menu de talento da trilha"],
             [[t["nome"], t["ce"], t["faz"], t["nome"] if t["ce"] == 1 else ""] for t in R["talentos"]])
    TALENTOS = D.faixa("talentos")
    D.tabela("tipos", ["tipo de entidade"], [[t["nome"]] for t in LIV["tipos"]])
    # o que a aquisição faz com o nível: 1 acompanha o seu, 0 conserva o de quando foi obtida, 2 acompanha o seu até o
    # último nível da Classe em que foi criada (a Criação: livro R44, e de novo no R68 depois da troca AQ01 do R66)
    D.tabela("aquis", ["aquisição", "acompanha o nível"],
             [[a["nome"], 2 if a.get("ate_o_fim_da_classe") else int(a["acompanha"])] for a in LIV["aquisicoes"]])
    AQUIS = D.faixa("aquis")
    D.tabela("familias", ["família"], [[f] for f in R["familias"]])
    D.tabela("atributos", ["atributo"], [[n] for n, _ in ATRS])
    ATRIBUTOS = D.faixa("atributos")
    D.tabela("testes", ["teste de resistência"], [[n] for n, _ in TESTES])
    D.tabela("fisico", ["físico usa"], [["Força"], ["Destreza"]])
    D.tabela("alma", ["a alma da entidade"], [[COM_ALMA], [SEM_ALMA]])
    D.tabela("pericias", ["perícia", "atributo da perícia"], R["pericias"])
    PERICIAS = D.faixa("pericias")
    D.tabela("carga", ["carga do talismã"], [[SEM_CARGA], [COM_CARGA]])
    # 14/10/2026 (B46, livro R44, item 188): o ofício compatível da entidade de criação, escolhido na criação
    D.tabela("oficio", ["ofício compatível"], [[o_] for o_ in R["oficios"]])
    D.tabela("danos", ["tipo de dano"], [[x] for x in LIV["tipos_de_dano"]])
    D.tabela("resolve", ["resolução"], [[x] for x in RESOLVE])
    D.tabela("pontos", ["pontos no atributo"], [[x] for x in range(0, 7)])
    D.tabela("maxima", ["nível da técnica máxima", "dados fixos", "pontos de montagem da máxima", "pe da máxima"],
             [[m["de"], m["dados"], m["pontos"], m["pe"]] for m in LIV["tecnica_maxima"]])
    MAXIMA = D.faixa("maxima")
    D.tabela("expansao", ["degrau da expansão", "aquisição do degrau", "requisito do degrau"],
             [[x["degrau"], x["custa"], x["pede"]] for x in LIV["expansao"]])
    EXPANSAO = D.faixa("expansao")
    SEM_BARREIRA = LIV["expansao"][-1]["degrau"]
    D.tabela("usa", ["a defesa usa"], [["Essência"], ["Inteligência"]])

    # --- as contas do conjunto: o que vem da FICHA e o que o conjunto escolhe
    H, ordem_das_contas = {}, []
    c_contas = D.prox

    def reserva(nome):
        H[nome] = _abs(c_contas + 1, 2 + len(ordem_das_contas))
        ordem_das_contas.append(nome)
    for nome in ("nível", "maestria", "trilha", "a defesa usa", "valor da defesa", "parcela da defesa", "teto de ativas",
                 "corpos mantidos", "fichas com nome", "famílias da trilha", "cor da barra"):
        reserva(nome)
    D.tabela("contas", ["contas do conjunto", "valor do conjunto"], [[None, None] for _ in ordem_das_contas])

    # --- uma linha por ficha
    LUG = lugares()
    fichas_c = [celulas_da_ficha(linha_da_fileira(j), k) for _, j, k in LUG]
    entradas = (["ficha", "nome", "tipo", "aquis", "nfixo", "talisma"] + [f"p{i}" for i in range(N_ATR)] + [f"u{i}" for i in range(N_ATR)] +
                ["acerto", "fis", "trT"] + [f"us{i}" for i in range(5)] + [f"ut{i}" for i in range(4)] +
                ["vida_c", "temp", "reserva", "evol", "alma", "integ_c"] + [f"f{i}" for i in range(N_FAM)] +
                [f"per{i}" for i in range(N_PER)] + [f"tal{i}" for i in range(N_TAL)] + [f"tx{i}" for i in range(N_TALX)] +
                [f"lc{i}" for i in range(N_LIB)] + ["exp"])
    contas = (["tem", "acomp", "n", "cl", "db"] + [f"t{i}" for i in range(N_ATR)] + ["gastos", "disp", "marc", "acima", "va", "atq", "cd",
               "def", "cri", "vida", "vida0", "atual", "imax", "integ0", "iatual", "d_imax", "d_est", "desl", "vf"] + [f"tr{i}" for i in range(4)] + ["nper", "tper", "esp", "nbas", "ntal", "ttal",
               "ent", "ret", "resmax", "carga", "nfam", "rep", "maxfam"] +
              # o que a aba mostra
              ["d_titulo", "d_lomb", "d_mae", "d_ent", "d_ret", "d_pontos", "d_atq", "d_cd", "d_desl"] + [f"d_tr{i}" for i in range(4)] +
              ["d_per"] + [f"d_pb{i}" for i in range(N_PER)] + ["d_res", "d_equip", "d_fam", "d_hab", "d_tal"] +
              [f"ce{i}" for i in range(N_TAL)] + [f"d_tt{i}" for i in range(N_TAL)] +
              [f"d_xt{i}" for i in range(N_TALX)] + [f"d_lp{i}" for i in range(N_LIB)] + [f"d_ld{i}" for i in range(N_LIB)] +
              ["d_mp", "d_md", "d_ep", "d_ea", "d_er", "d_rol"])
    nomes_f = entradas + contas
    cFi = D.prox
    colf = {k: cFi + i for i, k in enumerate(nomes_f)}
    FCOL = lambda k: _faixa(colf[k], 2, colf[k], 1 + len(LUG))          # a coluna inteira, para INDEX e COUNTIFS
    NIV, MAE, TRI = H["nível"], H["maestria"], H["trilha"]

    def linha_de_ficha(n, i, g):
        P = lambda k: f"${L(colf[k])}{n}"
        Rg = lambda a, b: f"${L(colf[a])}{n}:${L(colf[b])}{n}"
        da = lambda cel: f'={_A(cel, IV)}&""'
        # AQ02: não perder o tipo com N(). Zero é só o vazio; -1 é inválido.
        entrada_nivel = _A(g['nivel_fixo'], IV)
        vazio_nivel = f'OR(ISBLANK({entrada_nivel}),AND(ISTEXT({entrada_nivel}),{entrada_nivel}=""))'
        nivel_validado = (f'=IFERROR(IF({vazio_nivel},0,IF(ISNUMBER({entrada_nivel}),'
                          f'IF(AND({entrada_nivel}=INT({entrada_nivel}),{entrada_nivel}>=1,{entrada_nivel}<=30),'
                          f'{entrada_nivel},-1),IF(ISTEXT({entrada_nivel}),'
                          f'IF(REGEXMATCH({entrada_nivel},"^([1-9]|[12][0-9]|30)$"),VALUE({entrada_nivel}),-1),-1))),-1)')
        o = {"ficha": i, "nome": da(g["nome"]), "tipo": da(g["tipo"]), "aquis": da(g["aquis"]), "nfixo": nivel_validado,
             "talisma": da(g["talisma"]), "acerto": da(g["acerto"]), "fis": da(g["fis"]), "trT": da(g["trT"]),
             "vida_c": da(g["vida"]), "temp": f"=N({_A(g['temp'], IV)})",
             # o Volume do que ela empunha, veste e guarda: a soma das caixas de VOL. do equipamento
             "evol": f"=SUM({_A(g['eq_vol'][0], IV)}:{_A(g['eq_vol'][-1], IV)},{_A(g['guarda_vol'][0], IV)}:{_A(g['guarda_vol'][-1], IV)})",
             "reserva": da(g["reserva"]), "exp": da(g["exp"]["degrau"]), "alma": da(g["alma"]), "integ_c": da(g["integ"])}
        for k in range(N_ATR):
            o[f"p{k}"] = pontos_distribuidos(_A(g["pts"][k], IV))
            o[f"u{k}"] = ajuste_textual(_A(g['buff'][k], IV))
        for k in range(5):
            o[f"us{k}"] = ajuste_textual(_A(g['bstat'][k], IV))
        for k in range(4):
            o[f"ut{k}"] = ajuste_textual(_A(g['btr'][k], IV))
        for k in range(N_FAM):
            o[f"f{k}"] = da(g["fam"][k])
        # 26/11/2026 (etapa 4): as sete colunas das perícias escolhidas no menu ficam no lugar (nenhuma coluna da DADOS_INVOC
        # anda). A primeira lê o Buff/Debuff do limite; as outras ficam vazias
        o["per0"] = ajuste_textual(_A(g["per_bd"], IV))
        for k in range(1, N_PER):
            o[f"per{k}"] = ""
        for k in range(N_TAL):
            o[f"tal{k}"] = da(g["tal"][k])
        for k in range(N_TALX):
            o[f"tx{k}"] = da(g["talx"][k])
        for k in range(N_LIB):
            o[f"lc{k}"] = f"=MAX(3,MIN({n_classes},N({_A(g['lib'][k]['classe'], IV)})))"
        # --- daqui para baixo a fórmula é a mesma em toda linha: só as próprias colunas
        TT, PP, FF, PER, TAL = Rg("t0", f"t{N_ATR - 1}"), Rg("p0", f"p{N_ATR - 1}"), Rg("f0", f"f{N_FAM - 1}"), Rg("per0", f"per{N_PER - 1}"), Rg("tal0", f"tal{N_TAL - 1}")
        nn, cl, tem = P("n"), P("cl"), P("tem")
        o["tem"] = f'=IF({P("nome")}<>"",1,0)'
        o["acomp"] = f'=IFERROR(VLOOKUP({P("aquis")},{AQUIS},2,FALSE),1)'
        # A domada conserva o nível registrado, até o seu; o vazio mantém a prévia no nível do invocador.
        # 28/11/2026 (pente fino final, T45; R68, linhas 14387, 14530 e 15134): a criada acompanha o seu nível até o último
        # nível da Classe do nível registrado (criada no 6, Classe 2, vai até o 8); com o registro vazio, o seu nível.
        # Registro inválido (-1, AQ02) fica no cálculo provisório do nível 1, como na domada.
        fixo = f'MAX(1,MIN({NIV},IF({P("nfixo")}=0,{NIV},{P("nfixo")})))'
        fim_da_classe = "".join(f'IF({fixo}<={p_["ate"]},{p_["ate"]},' for p_ in LIV["progressao"]) + f'{LIV["progressao"][-1]["ate"]}' + ")" * len(LIV["progressao"])
        o["n"] = f'=IF({P("acomp")}=1,{NIV},IF(AND({P("acomp")}=2,{P("nfixo")}>=0),MIN({NIV},{fim_da_classe}),{fixo}))'
        o["cl"] = f"=VLOOKUP(MAX(1,{nn}),{PROG},2,TRUE)"
        o["db"] = f"=VLOOKUP(MAX(1,{nn}),{PROG},3,TRUE)"
        for k in range(N_ATR):
            o[f"t{k}"] = f'={P(f"p{k}")}+{P(f"u{k}")}'
        o["gastos"] = f"=SUM({PP})"
        o["marc"] = f'=COUNTIF({MARCOS},"<="&{nn})'
        o["disp"] = f'=9+{P("marc")}'
        o["acima"] = "=" + "+".join(f'MAX(0,{P(f"p{k}")}-3)' for k in range(N_ATR))
        o["va"] = f'=IFERROR(INDEX({TT},1,MATCH({P("acerto")},{ATRIBUTOS},0)),"")'
        o["atq"] = f'=IF({P("va")}="","",{P("va")}+{MAE}+{P("us0")})'
        o["cd"] = f'=IF({P("va")}="","",8+{P("va")}+{MAE}+{P("us1")})'
        o["def"] = f'=10+{P("t1")}+{H["parcela da defesa"]}+{P("us2")}'
        o["cri"] = f'=IF({P("tipo")}="{CORPO_CRIACAO}",1,0)'
        o["vida"] = f'=5+{P("t2")}+(3+{P("cri")}+{P("t2")})*({nn}-1)+{P("us3")}'
        # 07/10/2026: a vida atual nasce cheia. O Mizuki, depois de montar no Sheets: "seria bom ao preencher a vida máxima,
        # a vida atual preencher tbm, na criação da ficha, pq a vida atual fica com nada mesmo após criação da invocação".
        # A caixa nasce apontando para cá (a máxima, quando a ficha tem nome) e é livre: o jogador escreve por cima, e a
        # caixa de ± grava o número. Enquanto ninguém mexe, acompanha a máxima.
        o["vida0"] = f'=IF({P("tem")}=0,"",{P("vida")})'
        o["atual"] = f'=IF({P("vida_c")}="",{P("vida")},MAX(0,MIN(IFERROR(VALUE({P("vida_c")}),{P("vida")}),{P("vida")})))'
        # 08/10/2026 (B41): a Integridade da entidade. "Criaturas que não sejam personagens jogadores usam metade da vida
        # máxima, arredondada para baixo, com mínimo 1" (Dano na alma); "Uma entidade com alma que chega a zero de
        # Integridade cai sem ser destruída ... Os estágios de Integridade também valem para ela: o PE adicional e o teto
        # de Classe se aplicam às especiais que ela executa" (Queda e destruição); "Um corpo não autônomo não tem alma".
        # A caixa da atual nasce cheia, como a da vida, e é livre.
        com = f'AND({P("tem")}=1,{P("alma")}<>"{SEM_ALMA}")'
        o["imax"] = f'=IF({com},IF({P("vida")}>0,MAX(1,INT({P("vida")}/2)),0),"")'
        o["integ0"] = f'={P("imax")}'
        o["iatual"] = (f'=IF({P("imax")}="","",IF({P("integ_c")}="",{P("imax")},'
                       f'MAX(0,MIN(IFERROR(VALUE({P("integ_c")}),{P("imax")}),{P("imax")}))))')
        o["d_imax"] = f'=IF({P("tem")}=0,"",IF({P("imax")}="","—",{P("imax")}))'
        ia, im = P("iatual"), P("imax")
        o["d_est"] = (f'=IF({P("tem")}=0,"",IF({im}="","{ESTAGIOS[5]}",IF(N({im})<=0,"—",IF({ia}<=0,"{ESTAGIOS[4]}",IF({ia}<={im}/4,"{ESTAGIOS[3]}",'
                      f'IF({ia}<={im}/2,"{ESTAGIOS[2]}",IF({ia}<={im}*3/4,"{ESTAGIOS[1]}","{ESTAGIOS[0]}")))))))')
        o["desl"] = f'=9+{P("us4")}'
        o["vf"] = f'=IF({P("fis")}="Destreza",{P("t1")},{P("t0")})'
        for k, (nome_tr, atr) in enumerate(TESTES):
            base = P("vf") if atr is None else P(f"t{atr}")
            o[f"tr{k}"] = f'={base}+IF({P("trT")}="{nome_tr}",{MAE},0)+{P(f"ut{k}")}'
        # 26/11/2026 (etapa 4, pedido dele): a lista inteira com uma caixinha Treinada em cada perícia, como na ficha do
        # jogador. O limite é 4 + metade da Inteligência, para baixo, mais o Buff/Debuff do limite
        o["nper"] = f'=4+INT({P("p3")}/2)+{P("per0")}'
        marcadas = [_A(x["treinada"], IV) for x in g["per_lista"][:len(R["pericias"])]]
        o["tper"] = "=" + "+".join(f'IF({x}=TRUE,1,0)' for x in marcadas)
        o["esp"] = f"=INT((2+{nn}/2)/2)"
        o["nbas"] = f"=IF({nn}>={ABRE_BAS[1]},2,1)"
        o["ntal"] = f'=1+{P("marc")}'
        o["ttal"] = f'=COUNTIF({TAL},"?*")'
        o["ent"] = f'=IF(AND({P("tipo")}="{SH_CRIACAO}",{P("talisma")}="{COM_CARGA}"),MAX(1,CEILING({cl}/2,1)),{cl})'
        # o retorno da caída custa 2 × Classe. 11/10/2026 (livro final R43, item 23 da revisão de regras): saiu a regra em
        # que a carga do talismã abatia o que adiantou, com o exemplo dela ("os 2 adiantados e mais 6 no retorno"). A
        # carga vale para a entrada comum; "o caso não acontece: entrar gasta a carga, e o descanso longo recupera a
        # caída". O retorno mostra o preço cheio, com ou sem carga.
        o["ret"] = f'=2*{cl}'
        o["resmax"] = f'={nn}*(1+INT({P("p4")}/3))'
        o["carga"] = f'=5+{P("t0")}'
        o["nfam"] = f'=COUNTIF({FF},"?*")'
        o["rep"] = "=" + "+".join(f'IF({P(f"f{k}")}="",0,IF(COUNTIF({FF},{P(f"f{k}")})>1,1,0))' for k in range(N_FAM))
        o["maxfam"] = f"={H['famílias da trilha']}"
        # --- o que a aba mostra
        revisao_nivel = (f'IF(AND({P("acomp")}<>1,{P("nfixo")}=-1),'
                         '" · REVISAR: nível obtido inválido; cálculo provisório no nível 1","")')
        # 09/11/2026: "a entidade tem um Teste de Resistência treinado". Vazio, ou texto colado por cima do menu, tirava a
        # maestria de todos os TR em silêncio; o título passa a pedir a escolha, sem reescrever a caixa.
        tr_valido = "OR(" + ",".join(f'{P("trT")}="{nome_tr}"' for nome_tr, _ in TESTES) + ")"
        revisao_tr = f'IF({tr_valido},""," · REVISAR: escolha o TR treinado")'
        o["d_titulo"] = (f'=IF({tem}=0,"INVOCAÇÃO {i} · lugar vazio",{P("nome")}&" · "&{P("tipo")}&{revisao_nivel}&{revisao_tr}&" · nível "&{nn}&" · vida "&{P("atual")}&" de "&{P("vida")})')
        o["d_lomb"] = f'=IF({tem}=0,"VAZIA",UPPER({P("nome")}))'
        o["d_mae"] = f"={sinal(MAE)}"
        o["d_ent"] = f'={P("ent")}&" PE"'
        o["d_ret"] = f'={P("ret")}&" PE"'
        # 09/11/2026: o menu dos pontos só aceita 0–6, mas Colar especial › Só os valores grava qualquer número por
        # cima dele. Negativo e fração fechavam o orçamento sem aviso; agora acusam erro, sem reescrever a entrada.
        fora = "OR(" + ",".join(f'{P(f"p{k}")}<0,{P(f"p{k}")}>6,{P(f"p{k}")}<>INT({P(f"p{k}")})' for k in range(N_ATR)) + ")"
        o["d_pontos"] = (f'=IF(OR({P("gastos")}>{P("disp")},{P("acima")}>{P("marc")},{fora}),"{T_ERRO} ",IF(AND({tem}=1,{P("gastos")}<{P("disp")}),"{T_AVISO}",""))'
                         f'&"ATRIBUTOS · "&{P("gastos")}&" DE "&{P("disp")}&" PONTOS"&IF({P("acima")}>{P("marc")}," · ACIMA DE 3 SÓ COM MARCO","")'
                         f'&IF({fora}," · PONTO FORA DE 0 A 6","")')
        o["d_atq"] = f'=IF({P("atq")}="","",{sinal(P("atq"))})'
        o["d_cd"] = f'=IF({P("cd")}="","",{P("cd")})'
        # 10/10/2026 (B45): a entidade "segue as regras gerais de Carga": acima do limite e até o dobro, metade do
        # deslocamento; acima do dobro, não se desloca com a carga
        distancia = f'IF({P("evol")}>{P("carga")},{P("desl")}/2,{P("desl")})'
        metade = f'AND(ISNUMBER({ia}),N({im})>0,{ia}<={im}/2)'
        o["d_desl"] = (f'=SUBSTITUTE(IF({P("evol")}>2*{P("carga")},0,'
                       f'IF({metade},IF({ia}<=0,0,FLOOR(MAX(0,({distancia})/2),1.5)),{distancia}))'
                       '&" m",".",",")')
        for k in range(4):
            o[f"d_tr{k}"] = f'={sinal(P(f"tr{k}"))}'
        excesso_pericias = f'{P("tper")}>{P("nper")}'
        o["d_per"] = (f'=IF({excesso_pericias},"{T_ERRO} ","")'
                      f'&"PERÍCIAS TREINADAS · "&{P("tper")}&" DE "&{P("nper")}'
                      f'&IF({excesso_pericias}," · ACIMA DO LIMITE","")')
        for k in range(N_PER):
            o[f"d_pb{k}"] = ""
        o["d_res"] = f'=IF({P("tipo")}="{DOMADA}","RESERVA · MÁX. "&{P("resmax")},"RESERVA DE PE")'
        # 07/10/2026: o equipamento é um inventário pequeno, e a entidade não leva item por conta própria. O Mizuki: "carga, a
        # q a invocação carrega, ela em si n pode carregar itens, lembra? precisa de caracteristica"; e, do desenho: "n era
        # ideal só ser uma versão menor do inventario do jogador, aonde tem item equipado, item guardado (caso tenha
        # possibilidade)". O título soma o Volume das caixas e o compara com o limite de 5 + Força, que vale para tudo o
        # que ela veste, empunha ou leva (Invocações em campo). A caixa CARGA MÁXIMA saiu dos números.
        o["d_equip"] = (f'=IF({P("evol")}>2*{P("carga")},"{T_ERRO} ",IF({P("evol")}>{P("carga")},"{T_AVISO}",""))'
                        f'&"EQUIPAMENTO · "&{P("evol")}&" DE "&{P("carga")}&" DE VOLUME"'
                        f'&IF({P("evol")}>2*{P("carga")}," · PASSOU DO DOBRO",IF({P("evol")}>{P("carga")}," · ACIMA DO LIMITE",""))')
        o["d_fam"] = (f'=IF(OR({P("rep")}>0,{P("nfam")}>{P("maxfam")}),"{T_ERRO} ","")&"FAMÍLIAS · "&{P("nfam")}&" ABERTAS"'
                      f'&IF({P("rep")}>0," · REPETIDA","")&IF({P("nfam")}>{P("maxfam")}," · O LIMITE É "&{P("maxfam")},"")')
        o["d_hab"] = (f'="HABILIDADES · básica de "&{P("db")}&"d6 · "&{P("esp")}&IF({P("esp")}>1," espaços"," espaço")&" de especial até a Classe "&{cl}'
                      f'&" · "&{P("ntal")}&IF({P("ntal")}>1," talentos"," talento")')
        o["d_tal"] = f'=IF({P("ttal")}>{P("ntal")},"{T_ERRO} ","")&"TALENTOS · "&{P("ttal")}&" DE "&{P("ntal")}'
        for k in range(N_TAL):
            abre, teto, tk = R["abre_tal"][k], R["teto_tal"][k], P(f"tal{k}")
            o[f"ce{k}"] = f"=IFERROR(VLOOKUP({tk},{TALENTOS},2,FALSE),0)"
            o[f"d_tt{k}"] = (f'=IF({tk}="","",IF({abre}>{nn},"{T_ERRO} Este talento abre no nível {abre}",IF({P(f"ce{k}")}>{teto},'
                             f'"{T_ERRO} Categoria "&{P(f"ce{k}")}&": este ganho vai até a {teto} · ","")&IFERROR(VLOOKUP({tk},{TALENTOS},3,FALSE),"")))')
        for k in range(N_TALX):
            tk = P(f"tx{k}")
            o[f"d_xt{k}"] = f'=IF({tk}="","",IFERROR(VLOOKUP({tk},{TALENTOS},3,FALSE),""))'
        for k in range(N_LIB):
            ck = P(f"lc{k}")
            o[f"d_lp{k}"] = f'=CEILING(4.5*{ck},1)&" PE"'
            o[f"d_ld{k}"] = f'=INDEX({PONTOS},{ck})&" pontos + "&{ck}&"d8"'
        n_tm = LIV["tecnica_maxima"][0]["de"]
        o["d_mp"] = f'=IF({nn}<{n_tm},"—",VLOOKUP({nn},{MAXIMA},4,TRUE)&" PE")'
        o["d_md"] = f'=IF({nn}<{n_tm},"Abre no nível {n_tm}",VLOOKUP({nn},{MAXIMA},2,TRUE)&" fixos · "&VLOOKUP({nn},{MAXIMA},3,TRUE)&" pontos")'
        o["d_ep"] = f'=IF({P("exp")}="{SEM_BARREIRA}",7,6)*{cl}&" PE"'
        # 10/10/2026 (B45), o livro final: "Monte o Acerto de dano com os pontos de especial da maior Classe da domada,
        # menos o preço Médio de Inescapável, com o desconto da Família Livre dela. Cada ponto restante vira 1d8."
        # O código de preço é o da carta: 2 é o Médio, e três a mais se a Família da peça é uma das Livres da ficha
        fam_ines = f'IFERROR(VLOOKUP("{INESCAPAVEL}",{PECAS},2,FALSE),"")'
        o["d_ea"] = (f'="Acerto "&MAX(0,INDEX({PONTOS},{cl})-INDEX({PRECOS},{cl},2+3*IF(AND({fam_ines}<>"",'
                     f'OR({fam_ines}={P("f0")},{fam_ines}={P("f1")})),1,0)))&"d8"')
        o["d_er"] = f'=IFERROR(VLOOKUP({P("exp")},{EXPANSAO},3,FALSE),"Escolha o degrau")'
        o["d_rol"] = (f'={i}&" · "&IF({tem}=0,"vazia",{P("nome")}&{revisao_nivel}&" · nv "&{nn}&" · "&{P("atual")}&"/"&{P("vida")})')
        return [o[k] for k in nomes_f]

    D.tabela("fichas", [("conta de ficha" if k == "ficha" else k) for k in nomes_f], [[None] for _ in LUG])
    for i, ((num, _, _), g) in enumerate(zip(LUG, fichas_c)):
        for j, v in enumerate(linha_de_ficha(2 + i, num, g)):
            D.poe(cFi + j, 2 + i, v)
    FI = lambda k, i: _abs(colf[k], 2 + i, DI)

    # --- as contas do conjunto, agora que as fichas têm endereço
    formulas = {
        "nível": f"=MAX(1,N({F_('nivel')}))",
        "maestria": f"=N({F_('maestria')})",
        "trilha": f'={F_("trilha")}&""',
        "a defesa usa": f'={_A(CJ["usa"], IV)}&""',
        "valor da defesa": f'=IF({H["a defesa usa"]}="Inteligência",N({F_("atr_Inteligência")}),N({F_("atr_Essência")}))',
        "parcela da defesa": f"=INT({H['valor da defesa']}/2)",
        "teto de ativas": f'=IF({H["trilha"]}="{MULTIPLAS}",4,2)',
        "corpos mantidos": f"={H['valor da defesa']}+{H['teto de ativas']}",
        "fichas com nome": f"=SUM({FCOL('tem')})",
        "famílias da trilha": f'=IF({H["trilha"]}="{PRINCIPAL}",5,IF(OR({H["trilha"]}="{PARCERIA}",{H["trilha"]}="{MULTIPLAS}"),4,3))',
        "cor da barra": f"={cor_da_barra}" if cor_da_barra else f'="#{OSSO[2:]}"',
    }
    assert set(formulas) == set(ordem_das_contas)
    for i, k in enumerate(ordem_das_contas):
        D.poe(c_contas, 2 + i, k)
        D.poe(c_contas + 1, 2 + i, formulas[k])
    HI = {k: v.replace("$" + L(c_contas + 1) + "$", DI + "$" + L(c_contas + 1) + "$") for k, v in H.items()}

    # --- a lista do conjunto leva até cada ficha (07/10/2026). A ligação dentro da planilha pede o número da aba, que só
    # existe depois que ela nasce: é o acabamento do construir() que escreve cada uma (ligarSaltos_, no Codigo.gs), lendo
    # daqui a caixa da lista, o alvo e a célula do texto, como nos saltos da FICHA AMALDIÇOADA. O alvo é o número da
    # lombada da ficha, que fica à vista com a fileira e a coluna de fichas fechadas.
    # --- o que a FICHA AMALDIÇOADA lê daqui (08/10/2026, B41): quantas fichas com nome foram adquiridas por espaço
    # conhecido. Cada uma ocupa um espaço de feitiço, Manejo ou Kata, e o Orçamento de lá desconta. Ela acha a coluna
    # pelo cabeçalho, na linha 1, e o valor na linha 2
    por_espaco = LIV["aquisicoes"][0]["nome"]
    if por_espaco != "Espaço conhecido" or DADOS_IV != fa.DADOS_DA_INVOCACAO:
        raise SystemExit(f"ficha_invocacoes: a aquisicao por espaco devia ser a primeira do livro, e e {por_espaco!r}")
    D.tabela("para_fora", [fa.ESPACOS_POR_INVOCACAO], [[f'=COUNTIFS({FCOL("tem")},1,{FCOL("aquis")},"{por_espaco}")']])
    D.tabela("saltos", ["salto", "caixa do salto", "alvo do salto", "nome do salto"],
             [[f"Invocação {i + 1}", fp._endereco(celulas_do_conjunto()["rol"][i], IV), fp._endereco(fichas_c[i]["lombada_num"], IV),
               FI("d_rol", i)] for i in range(len(LUG))])

    # --- os menus de cada ficha: só as Famílias abertas dela aparecem
    menus = []
    c_p0, c_f0 = D.T["pecas"][0], D.T["formas"][0]
    for i in range(len(LUG)):
        FAMS = f"${L(colf['f0'])}${2 + i}:${L(colf[f'f{N_FAM - 1}'])}${2 + i}"
        aberta = lambda fam: f'OR({fam}="",COUNTIF({FAMS},{fam})>0)'
        c0 = D.prox
        D.tabela(f"menu{i}", [f"menu de melhoria da ficha {i + 1}", f"menu de melhoria leve da ficha {i + 1}"],
                 [[(lambda n: f'=IF({aberta(f"${L(c_p0 + 1)}{n}")},${L(c_p0)}{n},"")'),
                   (lambda n: f'=IF(AND(${L(c_p0 + 2)}{n}=1,{aberta(f"${L(c_p0 + 1)}{n}")}),${L(c_p0)}{n},"")')] for _ in R["pecas"]])
        D.tabela(f"menuf{i}", [f"menu de forma da ficha {i + 1}", f"menu de forma da classe 0 da ficha {i + 1}"],
                 [[(lambda n: f'=IF({aberta(f"${L(c_f0 + 1)}{n}")},${L(c_f0)}{n},"")'),
                   (lambda n: f'=IF(AND(${L(c_f0 + 10)}{n}=1,{aberta(f"${L(c_f0 + 1)}{n}")}),${L(c_f0)}{n},"")')] for _ in R["formas"]])
        menus.append({"mel": D.faixa(f"menu{i}", so=0, aba=DI), "leve": D.faixa(f"menu{i}", so=1, aba=DI),
                      "forma": D.faixa(f"menuf{i}", so=0, aba=DI), "forma0": D.faixa(f"menuf{i}", so=1, aba=DI)})

    # --- a conta de cada carta de habilidade: uma linha por carta
    nomes = (["lugar", "ficha", "tipo", "abre", "tit", "classe", "nome", "forma", "tdano", "rmenu"] + [f"m{i}" for i in range(1, N_MEL + 1)] +
             [f"r{i}" for i in range(1, N_RES + 1)] +
             ["tem", "nv", "mx", "db", "atk", "cdf", "lf"] + [f"f{i}" for i in range(1, N_MEL + 1)] + [f"w{i}" for i in range(1, N_MEL + 1)] +
             [f"k{i}" for i in range(N_MEL + 1)] + [f"x{i}" for i in range(N_MEL + 1)] + ["ct", "ptr", "rdz", "emb", "tp", "tr"] +
             [f"c{i}" for i in range(1, N_RES + 1)] + [f"b{i}" for i in range(1, N_RES + 1)] + [f"n{j}" for j in range(1, 7)] +
             ["dL", "dM", "nm", "nr", "g", "dv0", "dv", "usa", "perde", "pts", "s", "d", "dep"] +
             [f"d{c['classe']}" for c in R["classes"]] + [f"t{c['classe']}" for c in R["classes"]] +
             ["erros", "ne", "avisos", "na", "estado", "linha", "titulo", "pe", "acao", "rs", "resolve", "dano", "lg", "mr", "q1", "q2", "alcance",
              "conta", "ampliar"] + [f"pt{i}" for i in range(1, N_MEL + 1)] + [f"dt{i}" for i in range(1, N_RES + 1)])
    cC = D.prox
    col = {k: cC + i for i, k in enumerate(nomes)}
    TIPO = {"bas": 0, "esp": 1, "ext": 2}
    cartas = []                               # (ficha de 0, tipo, número, células, título)
    for i, g in enumerate(fichas_c):
        for (tipo, n), pos in g["cartas"].items():
            titulo = {"bas": f"BÁSICA {n + 1}", "esp": f"ESPECIAL {n + 1}", "ext": f"ESCOLHA DA TRILHA {n + 1}"}[tipo]
            abre = ABRE_BAS[n] if tipo == "bas" else ABRE_ESP[n] if tipo == "esp" else 0
            cartas.append((i, tipo, n, celulas_da_carta(*pos), titulo, abre))
    FAMT = _faixa(colf["f0"], 2, colf[f"f{N_FAM - 1}"], 1 + len(LUG))

    def devolucao_da_forma(forma, Cc):
        """A devolução própria da Forma (o Toque devolve Leve), como na conta do personagem (ficha_amaldicoada)."""
        leves = [f["nome"] for f in R["formas"] if f.get("devolve") == "Leve"]
        if any(f.get("devolve") not in ("", "Leve") for f in R["formas"]) or not leves:
            raise SystemExit("ficha_invocacoes: a devolução própria das Formas do catálogo mudou (o Toque devolve Leve)")
        quem = ",".join(f'{forma}="{x}"' for x in leves)
        return f"IF(OR({quem}),CEILING({Cc}/2,1),0)"

    def linha_de_carta(n, carta):
        """26/11/2026 (etapa 4 da versão rápida): a conta leve do cartão de preencher, no molde da do personagem (etapa 3).
        O jogador escreve o nome de cada peça e escolhe o peso dela num menu; a ficha tira o preço (ou a devolução) da
        tabela de preços DAS INVOCAÇÕES pela Classe, soma, e mostra a conta, o limite e os avisos. O dano, a ação e o
        alcance são do jogador. As colunas são as mesmas da conta montada (nenhuma coluna da DADOS_INVOC anda); as que a
        conta leve não usa ficam vazias."""
        i, tipo, num, cel, titulo, abre = carta
        P = lambda k: f"${L(col[k])}{n}"
        Rg = lambda a, b: f"${L(col[a])}{n}:${L(col[b])}{n}"
        M, RR, CC = Rg("m1", f"m{N_MEL}"), Rg("r1", f"r{N_RES}"), Rg("c1", f"c{N_RES}")
        Cc, forma, lf, fi = P("classe"), P("forma"), P("lf"), P("ficha")
        da_forma = lambda k: f"IF({lf}=0,0,INDEX({forma_col(k)},{lf}))"
        da_ficha = lambda k: f"INDEX({FCOL(k)},{fi})"
        FAMS = f"INDEX({FAMT},{fi},0)"
        cx = lambda k: _A(cel[k], IV)
        o = {"lugar": f"Ficha {i + 1} · {titulo.capitalize()}", "ficha": i + 1, "tipo": TIPO[tipo], "abre": abre, "tit": titulo,
             "classe": 0 if tipo == "bas" else f"=MAX({0 if tipo == 'ext' else 1},MIN({n_classes},N({cx('classe')})))",
             "nome": f'={cx("nome")}&""', "forma": f'={cx("forma")}&""', "tdano": f'={cx("tdano")}&""',
             "rmenu": f'={cx("rmenu")}&""'}
        for k in range(N_MEL):
            o[f"m{k + 1}"] = f'={_A(cel["mel"][k], IV)}&""'
        for k in range(N_RES):
            o[f"r{k + 1}"] = f'={_A(cel["res"][k], IV)}&""'
        vazias = ([f"f{k}" for k in range(1, N_MEL + 1)] + [f"w{k}" for k in range(1, N_MEL + 1)] +
                  [f"x{k}" for k in range(1, N_MEL + 1)] + [f"b{k}" for k in range(1, N_RES + 1)] + [f"n{j}" for j in range(1, 7)] +
                  ["rdz", "dL", "dM", "dep", "q2"] + [f"d{c['classe']}" for c in R["classes"]] + [f"t{c['classe']}" for c in R["classes"]] +
                  [f"pt{k}" for k in range(1, N_MEL + 1)] + [f"dt{k}" for k in range(1, N_RES + 1)])
        o.update({k: "" for k in vazias})
        # --- daqui para baixo
        o["tem"] = f'=IF({P("nome")}<>"",1,0)'
        o["nv"], o["mx"], o["db"] = "=" + da_ficha("n"), "=" + da_ficha("cl"), "=" + da_ficha("db")
        o["atk"], o["cdf"] = "=" + da_ficha("atq"), "=" + da_ficha("cd")
        o["lf"] = f"=IFERROR(MATCH({forma},{forma_col(0)},0),0)"
        # a Forma: o código de preço dela (não recebe o desconto da Família Livre), e a Família que ela pede
        o["k0"] = f"=IF({Cc}=0,0,{da_forma(2)})"
        o["x0"] = f'=IF({lf}=0,0,IF(INDEX({forma_col(1)},{lf})="",0,IF(COUNTIF({FAMS},INDEX({forma_col(1)},{lf}))=0,1,0)))'
        # o peso de cada Melhoria, num menu: o preço sai da tabela das invocações (Leve, Média, Pesada e as três Livres)
        for k in range(1, N_MEL + 1):
            peso = _A(cel["preco"][k - 1], IV)
            o[f"k{k}"] = (f"=IF({Cc}=0,0," + "".join(f'IF({peso}="{p}",INDEX({PRECOS},MAX(1,{Cc}),{j}),' for j, p in enumerate(fa.PESOS_MELHORIA, 1))
                          + "0" + ")" * len(fa.PESOS_MELHORIA) + ")")
        # e o de cada Restrição: a Leve devolve metade da Classe, para cima; a Média, a Classe
        for k in range(1, N_RES + 1):
            peso = _A(cel["dev"][k - 1], IV)
            o[f"c{k}"] = f'=IF({Cc}=0,0,IF({peso}="Leve",CEILING({Cc}/2,1),IF({peso}="Média",{Cc},0)))'
        o["emb"], o["tr"] = "=" + da_forma(3), "=" + da_forma(6)
        # 28/11/2026 (1.2 do pente final): a função do menu (0 dano, 1 cura, 2 PV temporário), com a base do livro, como
        # no cartão do personagem (ficha_amaldicoada.FUNCOES). A básica (Classe 0) não paga base
        fun = f'{cx("funcao")}&""'
        o["tp"] = f'=IF({fun}="{fa.FUNCOES[1]}",1,IF({fun}="{fa.FUNCOES[2]}",2,0))'
        tp = P("tp")
        # 28/11/2026 (revisão do 1.2): Guarda, Impulso ou Firmeza numa Forma de Área (coletivo) pagam a Média mesmo no
        # Dano (livro, cap. das entidades: "Impulso coletivo de Classe 1. Base Média 1 + Aura 1 + Impulso 1 − Gesto 1")
        area = f'{da_forma(1)}="Área"'
        beneficio = f'(COUNTIF({M},"Guarda*")+COUNTIF({M},"Impulso*")+COUNTIF({M},"Firmeza*"))>0'
        base = (f'IF({Cc}=0,0,IF(OR({tp}=1,AND({area},OR({tp}=2,{beneficio}))),INDEX({PRECOS},MAX(1,{Cc}),2),'
                f'IF({tp}=2,INDEX({PRECOS},MAX(1,{Cc}),1),0)))')
        fora = f'AND({fun}<>"",{tp}=0,{fun}<>"{fa.FUNCOES[0]}")'
        o["lg"] = f'=IF({cx("ines")}=TRUE,1,0)'                 # a caixinha Inescapável
        o["mr"] = f'=IF({cx("cert")}=TRUE,1,0)'                 # a caixinha Certeiro
        o["nm"] = f'=COUNTIF({M},"?*")'
        o["nr"] = f'=COUNTIF({RR},"?*")+{P("emb")}'
        # as peças escritas sem peso viram aviso. 28/11/2026 (bug 6 do pente final): o peso fora da lista também ("Media"
        # sem acento, "Gigante"): o menu aceita o texto, e a Melhoria saía de graça, sem aviso. Confere o peso contra a
        # lista, e não o custo 0, porque a básica (Classe 0) custa 0 com o peso certo
        na_lista = lambda x, pesos: "OR(" + ",".join(f'{x}="{p}"' for p in pesos) + ")"
        o["ct"] = "=" + "+".join(f'IF(AND({P(f"m{k}")}<>"",NOT({na_lista(_A(cel["preco"][k - 1], IV), fa.PESOS_MELHORIA)})),1,0)'
                                 for k in range(1, N_MEL + 1))
        o["ptr"] = "=" + "+".join(f'IF(AND({P(f"r{k}")}<>"",NOT({na_lista(_A(cel["dev"][k - 1], IV), ("Leve", "Média"))})),1,0)'
                                  for k in range(1, N_RES + 1))
        soma_m = f"SUM({Rg('k1', f'k{N_MEL}')})"
        o["g"] = f"=IF({Cc}=0,0,IF({P('k0')}=0,0,INDEX({PRECOS},MAX(1,{Cc}),{P('k0')}))+{soma_m})"
        # a Restrição embutida da Forma devolve a Classe, como uma Média.
        # 27/11/2026 (pente fino, ok dele): o Toque devolve a Leve da Classe, fora das vagas (livro, cap. das entidades:
        # "Especial de Classe 1. Toque + Precisão [...] A conta é 2 − 1 + 1 = 2d8"). A básica (Classe 0) fica sem ela.
        dtq = devolucao_da_forma(forma, Cc)
        o["dv0"] = f"=IF({Cc}=0,0,SUM({CC})+{P('emb')}*{Cc}+{dtq})"
        o["dv"] = f"=MIN(2*{Cc},{P('dv0')})"
        # 10/10/2026 (B45): "Restrição paga Melhorias, nunca a Forma"
        o["usa"] = f"=MIN({P('dv')},{soma_m})"
        o["perde"] = f"={P('dv')}-{P('usa')}"
        o["pts"] = f"=IF({Cc}=0,0,INDEX({PONTOS},MAX(1,{Cc})))"
        o["s"] = f"={P('pts')}-{P('g')}-{base}+{P('usa')}"
        # na básica o dano são os dados do nível, e a Melhoria Leve tira um; a Restrição Leve devolve o dado
        o["d"] = f"=IF({Cc}=0,MAX(0,{P('db')}-IF(AND({P('nm')}>0,COUNTIF({RR},\"?*\")=0),1,0)),MAX(0,{P('s')}))"
        NV, MAXC = P("nv"), P("mx")
        ines, cert = P("lg"), P("mr")
        lim = f"INDEX({LIMITE},MAX(1,{Cc}))"
        nao_leve = lambda cels: "+".join(f'IF(AND({_A(x, IV)}<>"",LEFT({_A(x, IV)},4)<>"Leve"),1,0)' for x in cels)
        erros = [
            _se(f'{P("abre")}>{NV}', f'"Este lugar abre no nível "&{P("abre")}'),
            _se(f"{Cc}>{MAXC}", f'"Classe "&{Cc}&": o nível "&{NV}&" libera até a "&{MAXC}'),
            _se(f'{P("x0")}=1', f'"A Forma "&{forma}&" pede "&INDEX({forma_col(1)},{lf})&" aberta"'),
            # 28/11/2026 (revisão da rodada 3, achado 3): cura e vida temporária exigem Amparo (R68, "Funções e Formas da
            # entidade"). Na básica o erro de Classe 0 já basta
            _se(f'AND({Cc}>0,{tp}>0,COUNTIF({FAMS},"Amparo")=0)', f'IF({tp}=1,"A Cura","O PV temporário")&" pede Amparo aberta"'),
            _se(f'AND({Cc}=0,{lf}>0,{da_forma(10)}=0)', f'{forma}&" não existe na Classe 0"'),
            _se(f'AND({Cc}>0,{P("nm")}>{lim})', f'{P("nm")}&" Melhorias: a Classe "&{Cc}&" aceita "&{lim}'),
            _se(f'AND({Cc}=0,{P("nm")}>1)', '"A básica aceita uma Melhoria"'),
            # livro, "Básica benéfica": cura e benefícios coletivos não existem na Classe 0, e os dados não viram PV
            _se(f'AND({Cc}=0,{P("tem")}=1,{tp}>0)', '"A básica não cura nem dá PV temporário"'),
            _se(f'AND({Cc}=0,{nao_leve(cel["preco"])}>0)', '"A básica só aceita Melhoria Leve"'),
            _se(f'AND({Cc}>0,{P("nr")}>{N_RES})', f'{P("nr")}&" Restrições"&IF({P("emb")}=1,", contando a que a Forma "&{forma}&" já traz","")&": o limite é {N_RES}"'),
            _se(f'AND({Cc}=0,COUNTIF({RR},"?*")>1)', '"A básica aceita uma Restrição Leve"'),
            _se(f'AND({Cc}=0,{nao_leve(cel["dev"])}>0)', '"A básica só aceita Restrição Leve"'),
            _se(f'AND({Cc}>0,{P("s")}<0)', f'IF({P("s")}<-1,"Orçamento estourado: faltam "&(-{P("s")})&" pontos","Orçamento estourado: falta 1 ponto")'),
            _se(f'AND({ines}=1,{cert}=1)', '"Inescapável e Certeiro: marque só um"'),
            _se(f'AND({ines}=1,OR({P("nm")}>1,{P("nr")}>0))', '"Inescapável não aceita outra peça"'),
        ]
        conta_txt = lambda x: f'IF({x}="",0,(LEN({x})-LEN(SUBSTITUTE({x}," · ","")))/3+1)'
        o["erros"] = f'=IF({P("tem")}=0,"",TEXTJOIN(" · ",TRUE,{",".join(erros)}))'
        o["ne"] = "=" + conta_txt(P("erros"))
        avisos = [
            _se(f'{P("dv0")}>2*{Cc}', f'"A devolução parou no teto de "&2*{Cc}'),
            # a devolução do Toque que sobra se perde sem aviso: um Toque sem Melhoria é montagem comum, não engano
            _se(f'{P("perde")}>{dtq}', f'"Devolução perdida: "&({P("perde")}-{dtq})&IF({P("perde")}-{dtq}>1," pontos"," ponto")&" sem Melhoria para pagar"'),
            _se(f'{P("ct")}>0', f'{P("ct")}&IF({P("ct")}>1," Melhorias sem peso"," Melhoria sem peso")'),
            _se(f'{P("ptr")}>0', f'{P("ptr")}&IF({P("ptr")}>1," Restrições sem peso"," Restrição sem peso")'),
            _se(fora, f'"Função "&{fun}&" fora da lista: vale Dano"'),
        ]
        o["avisos"] = f'=IF({P("tem")}=0,"",TEXTJOIN(" · ",TRUE,{",".join(avisos)}))'
        o["na"] = "=" + conta_txt(P("avisos"))
        o["estado"] = (f'=IF({P("tem")}=0,IF({P("nm")}+COUNTIF({RR},"?*")>0,"{SEM_NOME}",""),IF({P("ne")}>0,"{T_ERRO} "&{P("ne")}&IF({P("ne")}>1," erros"," erro"),'
                       f'IF({P("na")}>0,"{T_AVISO}"&{P("na")}&IF({P("na")}>1," avisos"," aviso"),"{NA_REGRA}")))')
        o["linha"] = (f'=IF({P("tem")}=0,"",IF({P("ne")}+{P("na")}=0,"{DENTRO}",{P("erros")}&IF(AND({P("ne")}>0,{P("na")}>0)," · ","")&{P("avisos")}))')
        o["titulo"] = f'=IF({P("abre")}>{NV},{P("tit")}&" · ABRE NO NÍVEL "&{P("abre")},{P("tit")})'
        o["pe"] = f'=IF({P("tem")}=0,"",IF({Cc}=0,"Sem PE",3*{Cc}&" PE"))'
        o["acao"] = f'=IF({P("tem")}=0,"",{cx("acao")}&"")'
        # a resolução: a do menu, ou a que a Forma traz; as caixinhas mudam o resultado
        o["rs"] = f'=IF({P("rmenu")}<>"",{P("rmenu")},IF({lf}=0,"",INDEX({forma_col(5)},{lf})))'
        rs = P("rs")
        o["resolve"] = (f'=IF(OR({P("tem")}=0,{lf}=0),"",IF({ines}=1,"Automático",IF({rs}="Ataque",IF({P("atk")}="","Ataque","Ataque "&{sinal(P("atk"))}),'
                        f'IF(LEFT({rs},2)="TR",{rs}&IF({P("cdf")}="",""," · CD "&{P("cdf")})&IF({cert}=1," · metade",""),"Sem rolagem"))))')
        o["dano"] = f'=IF({P("tem")}=0,"",{cx("dano")}&"")'
        # o alcance base da Forma na faixa da Classe, sem degrau subido: aparece na CONTA, e vale quando o jogador deixa
        # o alcance do cartão em branco
        na_tabela = f"({lf}-1)*4+IF({Cc}=0,1,IF({Cc}<=5,2,IF({Cc}=6,3,4)))"
        o["q1"] = f'=IF({lf}=0,"",INDEX({ALC1},{na_tabela},1)&INDEX({ALC2},{na_tabela},1))'
        o["alcance"] = f'=IF({P("tem")}=0,"",IF({cx("alcance")}&""="",{P("q1")},{cx("alcance")}&""))'
        o["conta"] = (f'=IF({P("tem")}=0,"",IF({Cc}=0,{P("db")}&"d6"&IF({P("nm")}>0," − 1 = "&{P("d")}&"d6"," da básica do nível "&{NV}),'
                      f'{P("pts")}&" − "&{P("g")}&IF({base}>0," − "&{base}&" de base","")&IF({P("usa")}>0," + "&{P("usa")},"")&" = "'
                      f'&IF({tp}=2,3*{P("d")}&" PV temporários",{P("d")}&"d8"&IF({tp}=1," de cura"," · teto "&4*{Cc}&"d8")))'
                      f'&IF({P("q1")}<>""," · alcance base "&{P("q1")},""))')
        o["ampliar"] = (f'=IF({P("tem")}=0,"",IF({Cc}=0,"Básica: uma Melhoria Leve e uma Restrição Leve",'
                        f'"Melhorias: "&{P("nm")}&" de "&{lim}&" · Restrições: "&{P("nr")}&" de {N_RES}"&IF({P("emb")}=1," (a Forma já traz uma)","")))')
        falta = [k for k in nomes if k not in o]
        if falta:
            raise SystemExit(f"ficha_invocacoes: a conta leve do cartão esqueceu as colunas {falta}")
        return [o[k] for k in nomes]

    D.tabela("cartas", [("conta de habilidade" if k == "lugar" else k) for k in nomes], [[None] for _ in cartas])
    for i, carta in enumerate(cartas):
        for j, v in enumerate(linha_de_carta(2 + i, carta)):
            D.poe(cC + j, 2 + i, v)
    CARTA = lambda k, i: _abs(col[k], 2 + i, DI)

    aba_dados = {
        "nome": DADOS_IV, "estado": "hidden", "linhas": D.linhas, "colunas": D.prox - 2,
        "colunas_larg": [[1, D.prox - 2, dados["colunas_larg"][0][2]]], "linhas_alt": [],
        "altura_padrao": dados.get("altura_padrao"), "grade": dados["grade"],
        "celulas": [[k, v[0], v[1]] for k, v in D.cel.items()],
        "mescladas": [], "menus": [], "condicional": [], "imagens": [],
        "abaixo": True,
    }
    return {"aba_dados": aba_dados, "R": R, "D": D, "H": HI, "FI": FI, "CARTA": CARTA, "fichas_c": fichas_c, "cartas": cartas,
            "menus": menus, "CJ": CJ, "LUG": LUG, "colf": colf, "col": col, "nomes_f": nomes_f, "nomes_c": nomes}


# ---------------------------------------------------------------------------------------------
# A aba.
# ---------------------------------------------------------------------------------------------
NOTAS = {
    "nome": "O nome da invocação. A ficha só calcula quem tem nome.",
    "foto": "Clique na caixa e use Inserir › Imagem › Inserir imagem na célula.",
    "tipo": "O tipo combina origem e corpo. O shikigami de técnica é a referência; o corpo de criação ganha 4 + Constituição de vida "
            "por nível; o shikigami de criação mora num talismã; a domada conserva o nível em que foi domada.",
    "oficio": "Só a entidade de criação (o shikigami de talismã e o corpo de criação): o ofício escolhido na criação dela, que "
              "serve ao teste de criação, ao reparo e ao socorro. Entalhador, Forja, Alfaiate e Caligrafia são exemplos. "
              "Para usar outro, cadastre um Ofício em CONFIGURAÇÃO e depois escolha no menu. "
              "O reparo, num descanso curto, recupera metade da vida máxima; com o corpo "
              "uma Classe acima de quem repara, um terço (teste Difícil); duas ou mais acima, um quarto.",
    # 28/11/2026 (pente fino final, T45): a criada volta a acompanhar o seu nível até o último nível da Classe dela (R68)
    "aquis": "Como ela foi obtida. Espaço conhecido e lista de ritual acompanham o seu nível. A domada fica no nível em que foi "
             "domada. A criada acompanha o seu nível até o último nível da Classe dela; passar disso pede reconstruí-la. "
             "Escreva ao lado o nível em que ela foi obtida ou fabricada.",
    "nivel_fixo": "Só para a domada e a criada: registre o nível em que foi obtida ou fabricada, até o seu. "
                  "A domada conserva esse nível. A criada é da Classe desse nível e sobe com você até o último nível dela "
                  "(criada no 6, Classe 2, vai até o 8); se ela foi feita numa Classe menor, escreva um nível dessa Classe. "
                  "Em branco, a ficha usa o seu nível. "
                  "Use um inteiro de 1 a 30. Texto contendo só os dígitos desse nível é interpretado como número. "
                  "Entrada inválida fica preservada, exige revisão e usa cálculo provisório no nível 1.",
    "talisma": "Só o shikigami de criação: a carga deixada no talismã no descanso longo adianta parte da próxima entrada. O "
               "talismã ocupa 0,5 de Volume.",
    "nivel": "O nível dela. Com espaço conhecido ou lista de ritual é o seu; a domada conserva o nível obtido, e a criada "
             "acompanha o seu até o último nível da Classe dela. Nunca passa do seu. Para domada e criada, preencha o nível "
             "obtido ao lado da aquisição. "
             "Entrada inválida mostra REVISAR no título e na lista; as contas no nível 1 são provisórias, não aprovam a entidade.",
    "classe": "A maior Classe que o nível dela permite: sobe nos níveis 5, 9, 13, 17, 21 e 26.",
    "maestria": "Sempre a sua, mesmo numa domada de nível menor. Vem da FICHA.",
    "entrada": "Manifestar custa a maior Classe dela em PE, e a sua Ação Bônus. Com o talismã carregado, metade, para cima. "
               "Recolher não custa PE.",
    "retorno": "Trazer de volta quem caiu sem ser destruída: o dobro da entrada normal, ou 2 × a maior Classe dela em PE, e a sua "
               "Ação Bônus. A carga do talismã não abate este preço. Ela volta com metade da vida máxima, no mínimo 1.",
    "pontos": "9 pontos, cada atributo entre 0 e 3, e mais 1 ponto nos níveis 6, 10, 14, 18, 22, 26 e 30. O teto é 6.",
    "atributo": "O número grande é o total. Embaixo dele, os pontos que você distribuiu, e embaixo o Buff/Debuff.",
    "bd": "Buff/Debuff: o que você digitar aqui soma, ou tira, do número de cima. Decimal arredonda contra você (1,5 vale 1; −1,5 vale −2) e deixa o número âmbar.",
    "ataque": "Atributo de acerto + a sua maestria.",
    "cd": "8 + atributo de acerto + a sua maestria.",
    "defesa": "10 + Destreza dela + metade da sua Essência ou Inteligência, a que o conjunto escolheu. Com traje ou revestimento, a "
              "proteção entra no lugar dessa metade: acerte a diferença no Buff/Debuff.",
    "vida": "5 + Constituição + (3 + Constituição) × (nível − 1). No corpo amaldiçoado de criação, 4 no lugar do 3.",
    # 09/10/2026, o Mizuki, dos outros modos de deslocamento: "n precisa, só colocar uma nota"
    "desl": "O deslocamento terrestre-base é de 9 m. A ficha só conta o terrestre: se a entidade voa, escala ou nada, escreva "
            "o modo e a distância em CORPO, SENTIDOS E COMUNICAÇÃO.",
    "tr": "O atributo do teste, mais a sua maestria no treinado. O Físico usa Força ou Destreza, a que você escolher embaixo.",
    "acerto": "Escolhido na montagem. Vale para o ataque e para a CD. Com arma empunhada, o ataque usa o atributo da arma e tem "
              "desvantagem, porque a entidade não tem treino em armas.",
    "pericias": "Quantas perícias ela tem treinadas, e o limite: 4 + metade da Inteligência, para baixo, mais o Buff/Debuff do "
                "limite. A lista com as caixinhas fica embaixo da DEFINIÇÃO.",
    "per_bd": "Buff/Debuff do limite de perícias: o que você digitar aqui soma, ou tira, do limite (4 + metade da Inteligência).",
    "per_treinada": "Marque as perícias em que ela tem treino. O total é o atributo dela, mais a sua maestria quando marcada.",
    "dano_carta": "Escreva o dano da habilidade (ex.: 3d8 Cortante). A CONTA embaixo mostra quantos dados os pontos pagam.",
    "acao_carta": "A ação que você gasta para ela usar a habilidade. A básica é a atuação básica dela.",
    "alcance_carta": "Escreva o alcance e a área. Em branco, vale o alcance base da Forma, que aparece na CONTA.",
    "funcao": "A função da habilidade: Dano, Cura ou PV temporário. Em branco, vale Dano. A Cura paga uma base Média da "
              "Classe; o PV temporário paga Leve, ou Média se a Forma for de Área (coletivo). Guarda, Impulso ou Firmeza "
              "numa Forma de Área também pagam a Média, mesmo no Dano. A básica (Classe 0) não cura nem dá PV "
              "temporário. Cura e PV temporário pedem Amparo aberta na ficha. A base não tem desconto de Família e a "
              "devolução não paga ela.",
    "preco": "O peso da Melhoria: Leve, Média ou Pesada (com · Livre quando ela é de uma Família Livre). A ficha tira o "
             "preço da tabela das invocações pela Classe. O nome da Melhoria é livre.",
    "devolve": "O peso da Restrição: a Leve devolve metade da Classe (para cima), a Média devolve a Classe. A devolução só "
               "paga Melhorias, nunca a Forma.",
    "marcas": "Inescapável: a habilidade acerta sozinha (Automático). Certeiro: o TR passa a valer metade no sucesso. "
              "Marque só uma, e só se a peça estiver nas Melhorias.",
    "delta": "Escreva −9 ou +5 e aperte Enter: a ficha aplica na vida atual e limpa a caixa. A perda gasta a vida temporária "
             "primeiro, e a vida não passa da máxima."
             " Enquanto o número está aqui, a caixa fica âmbar: ainda não foi aplicado. Se continuar depois de um minuto, ele se perdeu (o Google às vezes descarta edições rápidas em sequência): confira o atual e digite de novo.",
    "vida_atual": "Nasce cheia, igual à máxima, e a acompanha até você escrever aqui ou usar a caixa de ±. Em branco, a vida "
                  "conta como cheia. Curar não funciona a zero: use o retorno ou o descanso longo.",
    "alma": "O corpo amaldiçoado não autônomo não tem alma: é imune ao dano de Alma e não tem Integridade. O autônomo, com alma, "
            "precisa constar da definição.",
    "integ": "Nasce cheia e acompanha a máxima até você escrever aqui. Cada ponto de dano de Alma tira 1 de vida e 1 de "
             "Integridade. A zero ela cai, como a zero de vida, e volta com pelo menos 1.",
    "integ_max": "Metade da vida máxima, para baixo, com mínimo 1 se a vida máxima for positiva.",
    "estagio": "Pelo que falta da Integridade: um quarto, desvantagem em perícias; metade, deslocamento pela metade e +1 PE por "
               "Classe nas especiais; três quartos, desvantagem em ataques e TRs e a Classe das especiais pela metade; toda, ela cai.",
    "reserva": "Só a maldição domada com técnica própria: nível × (1 + um terço da Essência dela). Escreva quanto ainda resta. O "
               "descanso curto recupera um quarto.",
    "equip": "O que ela empunha e veste, com o Volume de cada coisa ao lado. O limite é de 5 + Força, e vale para tudo o que ela "
             "veste, empunha ou leva. Acima do limite e até o dobro, metade do deslocamento e desvantagem em TR Físico; acima do "
             "dobro, ela não se desloca. Arma empunhada: ataque pelo atributo da arma, com desvantagem, e o dano da arma.",
    "guarda": "A entidade só leva o que as mãos seguram e o que veste. Guardar itens ou levar passageiros pede uma característica "
              "própria, que ocupa um dos talentos dela; o que ela guarda conta no mesmo limite de Volume.",
    "corpo": "Tamanho, membros, sentidos, como entende ordens e como avisa o que achou. O que ela não tem aqui, ela não faz.",
    "familias": "Três Famílias abertas, uma delas Livre. As Trilhas do Evocador abrem mais uma (Parceria e Múltiplas Invocações) ou "
                "duas, com uma segunda Livre (a principal da Invocação Principal). As outras ficam Fechadas e somem dos menus.",
    "definicao": "Uma ou duas frases: o que ela é e o que faz na equipe. Tudo o que a ficha concede precisa caber aqui.",
    "talentos": "Um talento no nível 1 e outro nos níveis 6, 10, 14, 18, 22, 26 e 30. Os do nível 1 e 6 vão até a Categoria de "
                "Efeito 1, o do 10 até a 2, e os outros até a 3.",
    "nome_carta": "Dê um nome à habilidade: a ficha só calcula a carta de quem tem nome.",
    "classe_carta": "A Classe da especial. Ela define os pontos, o PE (3 × Classe) e quantas Melhorias cabem. A básica é sempre "
                    "Classe 0 e não custa PE.",
    "tdano": "Cada ataque tem o seu tipo de dano. A aparência de energia pura usa Força.",
    "rmenu": "Registre em COMO É a resolução por ataque ou Teste de Resistência, o TR e os detalhes de cada efeito. A Forma define a entrega; a função é escolhida separadamente.",
    "melhorias": "As Classes 1 e 2 aceitam 2 Melhorias, a 3 e a 4 aceitam 3, e da 5 em diante 4. A Forma não conta. Escreva o "
                 "nome e escolha o peso ao lado; a da Família Livre sai mais barata. A básica aceita uma Melhoria Leve, que "
                 "custa um dado.",
    "restricoes": "Até duas Restrições. Toque e Aura não trazem Corpo a Corpo embutido. Toque tem devolução própria nas Classes 1 a 7, fora das vagas, quando não é exclusivamente pessoal; Aura paga Leve. Toque e Aura não aceitam Queima-Roupa. As devoluções só recuperam gasto real nas Melhorias, nunca a base ou a Forma. Na básica, uma Restrição Leve válida recupera no máximo o dado retirado pela Melhoria.",
    "ampliar": "A mesma especial usada numa Classe maior, até a maior que o nível dela liberou. A conta inteira é refeita.",
    "trilha": "Só o Evocador: as escolhas a mais da Invocação Principal (níveis 8, 16 e 24 da invocação) e do Repertório do Conjunto "
              "(nível 27). Cada escolha é uma básica (Classe 0), uma especial ou um talento de Categoria 1.",
    "trunfos": "Trunfos exigem maldição domada com técnica própria e os níveis de aquisição do livro. Confira os avisos dos cartões; a descrição registra as permissões específicas.",
    "lib": "A domada conhece uma no nível 10, duas no 20 e três no 30. Classe 3 ou maior, e não ocupa espaço de especial. "
           "Custa 3 × Classe × 1,5 PE, para cima.",
    "tm": "A faixa usa o nível dela, que não sobe com o seu. A Forma e a base da função saem dos dados-base; os pontos "
          "pagam só as Melhorias, sem comprar dados. A correção pela R67 não gasta a revisão.",
    "exp": "O refino, a maestria e a especialização são os seus. Posição, vida e Teste de Resistência de Vigor são os dela. O Acerto "
           "de dano é montado como o do jogador: os pontos de especial da maior Classe dela, menos o preço Médio do Inescapável "
           "(com o desconto da Família Livre), 1d8 por ponto.",
    "c_usa": "Escolhido ao obter a primeira entidade. Vale para a Defesa de todas e para o limite de corpos mantidos.",
    "c_ativas": "Quantas entidades podem estar ativas ao mesmo tempo. O limite geral é de duas; a Trilha Múltiplas Invocações "
                "leva a quatro durante o combate.",
    "c_corpos": "Quantos corpos amaldiçoados você mantém, ativos e inativos: o atributo da Defesa mais as entidades ativas.",
    "c_rol": "Todas as fichas da aba, com o nível e a vida de cada uma. Clique numa linha e siga a ligação para ir até a ficha.",
}


class _Folha(fa._Folha):
    def estilo(self, nome):
        if nome not in self._e:
            novo = json.loads(json.dumps(ESTILOS[nome]))
            chave = json.dumps(novo, ensure_ascii=False, sort_keys=True)
            for i, e in enumerate(self.layout["estilos"]):
                if json.dumps(e, ensure_ascii=False, sort_keys=True) == chave:
                    self._e[nome] = i
                    break
            else:
                self.layout["estilos"].append(novo)
                self._e[nome] = len(self.layout["estilos"]) - 1
        return self._e[nome]


def _carta(f, tr, r0, c0, i, n_ficha, tipo, com_nota):
    """a carta de uma habilidade: o título, a descrição (que fecha), os números de mesa e a montagem (que fecha)"""
    D, M = tr["D"], tr["menus"][n_ficha]
    a, b, c, d, e = (c0 + k for k in range(5))
    v = lambda k: f"={tr['CARTA'](k, i)}"
    nota = (lambda k: NOTAS[k]) if com_nota else (lambda k: None)
    cel = celulas_da_carta(r0, c0)
    assert f.add("rot", a, r0 + F_TIT, e, r0 + F_TIT, v("titulo")) == cel["titulo"]
    assert f.add("classe_carta", a, r0 + F_NOME, a, r0 + F_NOME, 0 if tipo == "bas" else 1, nota("classe_carta")) == cel["classe"]
    assert f.add("nome", b, r0 + F_NOME, d, r0 + F_NOME, None, nota("nome_carta")) == cel["nome"]
    assert f.add("estado", e, r0 + F_NOME, e, r0 + F_NOME, v("estado")) == cel["estado"]
    f.add("rot", a, r0 + F_ROT, e, r0 + F_ROT, "COMO É")
    assert f.add("txt", a, r0 + F_TXT, e, r0 + F_TXT_FIM) == cel["como"]
    assert f.add("cel", a, r0 + F_N1, b, r0 + F_N1, FORMA_INICIAL) == cel["forma"]
    # 26/11/2026 (etapa 4 da versão rápida): o cartão é de preencher, como o do personagem. Dano, ação, alcance, as
    # Melhorias com o peso e as Restrições com o peso são do jogador; o PE, o como resolve, a conta e os avisos são da ficha
    assert f.add("cel", c, r0 + F_N1, d, r0 + F_N1, None, nota("dano_carta")) == cel["dano"]
    assert f.add("dano", e, r0 + F_N1, e, r0 + F_N1, v("pe")) == cel["pe"]
    assert f.add("cel", a, r0 + F_N2, b, r0 + F_N2, None, nota("tdano")) == cel["tdano"]
    assert f.add("cel", c, r0 + F_N2, e, r0 + F_N2, None, nota("rmenu")) == cel["rmenu"]
    assert f.add("cel", a, r0 + F_N3, b, r0 + F_N3, ACOES_DA_ENTIDADE[0 if tipo == "bas" else 1], nota("acao_carta")) == cel["acao"]
    assert f.add("cel", c, r0 + F_N3, e, r0 + F_N3, v("resolve")) == cel["resolve"]
    # 28/11/2026 (1.2): o alcance fica em três colunas, e a função (Dano, Cura, PV temporário) ocupa as outras duas
    assert f.add("cel", a, r0 + F_ALC, c, r0 + F_ALC, None, nota("alcance_carta")) == cel["alcance"]
    assert f.add("cel", d, r0 + F_ALC, e, r0 + F_ALC, None, nota("funcao")) == cel["funcao"]
    f.add("rot", a, r0 + F_MEL, a, r0 + F_MEL + N_MEL - 1, "MELHORIAS", nota("melhorias"))
    for k in range(N_MEL):
        assert f.add("cel_esq", b, r0 + F_MEL + k, c, r0 + F_MEL + k) == cel["mel"][k]
        assert f.add("cel", d, r0 + F_MEL + k, e, r0 + F_MEL + k, None, nota("preco") if k == 0 else None) == cel["preco"][k]
    f.add("rot", a, r0 + F_RES, a, r0 + F_RES + N_RES - 1, "RESTRIÇÕES", nota("restricoes"))
    for k in range(N_RES):
        assert f.add("cel_esq", b, r0 + F_RES + k, c, r0 + F_RES + k) == cel["res"][k]
        assert f.add("cel", d, r0 + F_RES + k, e, r0 + F_RES + k, None, nota("devolve") if k == 0 else None) == cel["dev"][k]
    f.add("rot", a, r0 + F_CONTA, a, r0 + F_CONTA, "CONTA")
    assert f.add("conta", b, r0 + F_CONTA, e, r0 + F_CONTA, v("conta")) == cel["conta"]
    f.add("rot", a, r0 + F_AMP, a, r0 + F_AMP, "MARCAS", nota("marcas"))
    assert f.add("cel", b, r0 + F_AMP, b, r0 + F_AMP, False) == cel["ines"]
    f.add("peq", c, r0 + F_AMP, c, r0 + F_AMP, "Inescapável")
    assert f.add("cel", d, r0 + F_AMP, d, r0 + F_AMP, False) == cel["cert"]
    f.add("peq", e, r0 + F_AMP, e, r0 + F_AMP, "Certeiro")
    f.add("rot", a, r0 + F_AMP + 1, a, r0 + F_AMP + 1, "LIMITE")
    assert f.add("conta", b, r0 + F_AMP + 1, e, r0 + F_AMP + 1, v("ampliar")) == cel["ampliar"]
    assert f.add("conta", a, r0 + F_AV, e, r0 + ALT - 1, v("linha")) == cel["avisos"]
    if tipo != "bas":
        f.menu(cel["classe"], D.faixa("classe0" if tipo == "ext" else "classe", so=0, aba=DI))
    f.menu(cel["forma"], M["forma0"] if tipo == "bas" else M["forma"])
    f.menu(cel["tdano"], D.faixa("danos", aba=DI))
    f.menu(cel["rmenu"], D.faixa("resolve", aba=DI))
    f.menu(cel["acao"], '"' + ",".join(ACOES_DA_ENTIDADE) + '"')
    f.menu(cel["funcao"], '"' + ",".join(fa.FUNCOES) + '"')
    for k in range(N_MEL):
        f.menu(cel["preco"][k], '"' + ",".join(fa.PESOS_MELHORIA) + '"')
    for k in range(N_RES):
        f.menu(cel["dev"][k], '"' + ",".join(fa.PESOS_RESTRICAO) + '"')


def aba(layout, tr):
    """a aba inteira, pronta para entrar em layout['abas']. Lê o cabeçalho e a lombada da FICHA do `layout`, que por
    isso tem de vir depois das correções de borda."""
    import cabecalho as cab
    R, H, D, FI, CJ = tr["R"], tr["H"], tr["D"], tr["FI"], tr["CJ"]
    LIV = R["LIV"]
    ficha = ix._aba(layout, "FICHA")
    fcel = {r[0]: r for r in ficha["celulas"]}
    f = _Folha(layout)
    B1 = blocos(0)                                   # os blocos da primeira coluna de fichas: o cabeçalho se alinha neles

    # --- o cabeçalho (linhas 1 a 7) e a lombada (colunas A e B), no molde da FICHA, como na FICHA AMALDIÇOADA
    vazio = cab._estilo(layout, "vazio")
    for lin in range(1, 8):
        for col in range(1, COLS + 1):
            fonte = "A" if col == 1 else "B" if col == 2 else "C" if col == 3 else "AU" if col == COLS else "AD"
            molde = fcel.get(f"{fonte}{lin}")
            if lin > cab.ULTIMA_LINHA and col > 2:
                continue
            if lin <= cab.ULTIMA_LINHA - 1 and col > 3:
                estilo = vazio
            elif molde is None:
                continue
            else:
                estilo = molde[2]
            f.cel[_a1(col, lin)] = (None, estilo)
            f.dentro.add((lin, col))

    def no_cabecalho(estilo, c1, l1, c2, l2, valor):
        for l in range(l1, l2 + 1):
            for c in range(c1, c2 + 1):
                f.dentro.discard((l, c))
                f.cel.pop(_a1(c, l), None)
        f.add(cab._estilo(layout, estilo), c1, l1, c2, l2, valor)
    no_cabecalho("marca", C_CONJ, 2, C_CONJ, 4, cab.MARCA)
    no_cabecalho("titulo", C_CONJ + 1, 2, B1[0] + N_BLOCO - 1, 3, NOME)
    no_cabecalho("apoio", C_CONJ + 1, 4, B1[0] + N_BLOCO - 1, 4, f'=DADOS!$F$1&" · {APOIO}"')
    no_cabecalho("nome", B1[1], 2, B1[2] + N_BLOCO - 1, 3, f"=FICHA!{cab.C_NOME[0]}")
    no_cabecalho("quem", B1[1], 4, B1[2] + N_BLOCO - 1, 4, f"=FICHA!{cab.C_QUEM[0]}")
    pincel = [dict(im) for im in ficha["imagens"] if im["lin"] <= 7]
    if len(pincel) != 1:
        raise SystemExit(f"a FICHA devia ter uma imagem no cabecalho, e tem {len(pincel)}")
    ult = COLS - 2
    pincel[0]["larg"] = sum(PX_COLUNAS[pincel[0]["col"] - 1:ult])
    f.add("canvas", pincel[0]["col"], 6, ult, 6)
    alturas = [list(a) for a in ficha["linhas_alt"] if a[0] <= 7]
    lomb = {m.split(":")[0]: m for m in ficha["mescladas"] if ix._lc(m.split(":")[1])[1] <= 2}
    textos = {"FICHA DE REGISTRO": NOME}
    liso = [next(fcel[_a1(col, l)][2] for l in range(ficha["linhas"], 0, -1) if _a1(col, l) in fcel and fcel[_a1(col, l)][1] is None)
            for col in (1, 2)]
    for canto, m in lomb.items():
        (l1, c1), (l2, c2) = (ix._lc(x) for x in m.split(":"))
        if l2 > LIN:
            raise SystemExit(f"ficha_invocacoes: a lombada da FICHA ({m}) passa da última linha da aba ({LIN})")
        f.mesclas.append(m)
        f.cel[canto] = (textos.get(fcel[canto][1], fcel[canto][1]), fcel[canto][2])
        for l in range(l1, l2 + 1):
            for c in range(c1, c2 + 1):
                f.dentro.add((l, c))
    for lin in range(8, LIN + 1):
        for col in (1, 2):
            if (lin, col) not in f.dentro:
                f.cel[_a1(col, lin)] = (None, liso[col - 1])
                f.dentro.add((lin, col))

    def caixa(c1, c2, lin, rotulo, valor=None, estilo="val", nota=None, alt=2):
        """o rótulo numa linha e o valor nas de baixo"""
        f.add("rot", c1, lin, c2, lin, rotulo, nota)
        return f.add(estilo, c1, lin + 1, c2, lin + alt, valor)

    # --- o conjunto: três colunas, à esquerda, nas linhas da primeira fileira de fichas
    d, e, g_ = C_CONJ, C_CONJ + 1, C_CONJ + 2
    r = L0
    f.add("faixa", d, r, g_, r + 1, "O CONJUNTO")
    assert caixa(d, d, r + 3, "SEU NÍVEL", f"={H['nível']}", "num", "Vem da FICHA.") == CJ["nivel"]
    assert caixa(e, e, r + 3, "MAESTRIA", f"={sinal(H['maestria'])}", "num", NOTAS["maestria"]) == CJ["maestria"]
    assert caixa(g_, g_, r + 3, "TRILHA", f'=IF(OR({H["trilha"]}="",LEFT({H["trilha"]},7)="Escolha"),"—",{H["trilha"]})', "cel",
                 "Vem da FICHA. Só as Trilhas do Evocador mudam esta aba.") == CJ["trilha"]
    assert caixa(d, d, r + 7, "DEFESA USA", "Essência", "cel", NOTAS["c_usa"]) == CJ["usa"]
    f.menu(CJ["usa"], D.faixa("usa", aba=DI))
    assert caixa(e, e, r + 7, "ATIVAS, NO MÁXIMO", f"={H['teto de ativas']}", "num", NOTAS["c_ativas"]) == CJ["ativas"]
    assert caixa(g_, g_, r + 7, "CORPOS MANTIDOS", f"={H['corpos mantidos']}", "num", NOTAS["c_corpos"]) == CJ["corpos"]
    # 07/10/2026: saíram do conjunto a REAÇÃO COLETIVA, o DANO NO TURNO, os Pontos de Vínculo, o Aprimoramento de Vínculo
    # com a beneficiária e os três usos da rodada; e de cada ficha o MOVIMENTO que resta, a BÁSICA DO CICLO, o ESTADO e a
    # ORDEM PENDENTE. O retorno que o Mizuki trouxe: "n tem necessidade dessas caixas q basicamente vc muda durante o
    # turno ... vida, modificadores, energia e essas coisas tudo bem", e, da faixa do Vínculo, "pra q esse tbm". Com o
    # estado fora, o conjunto mostra o limite de ativas, e não mais a contagem. O deslocamento, com o Buff/Debuff
    # embaixo, já está nos números da ficha.
    assert f.add("rot", d, r + 11, g_, r + 11, f'="AS INVOCAÇÕES · "&{H["fichas com nome"]}&" DE {N_ROL}"', NOTAS["c_rol"]) == CJ["rol_rot"]
    for i in range(N_ROL):
        assert f.add("rol", d, r + 12 + i, g_, r + 12 + i, f"={FI('d_rol', i)}") == CJ["rol"][i]
    if r + 12 + N_ROL - 1 >= L0 + O["hab"]:
        raise SystemExit("ficha_invocacoes: a lista do conjunto desce até as habilidades da primeira fileira, que fecham em grupo")

    # --- as fichas
    for i, ((num, j, k), g) in enumerate(zip(tr["LUG"], tr["fichas_c"])):
        r, sp = g["r"], lombada(k)
        a, b, c = g["blocos"]
        A1, A5, B5, C5 = a[0], a[4], b[4], c[4]
        v = lambda nome: f"={FI(nome, i)}"
        nota = (lambda nome: NOTAS[nome]) if i == 0 else (lambda nome: None)
        # a lombada da ficha: o número e o nome em pé, que ficam à vista com a coluna de fichas fechada... e a faixa do nome
        assert f.add("lomb_num", sp, r, sp, r + 1, num) == g["lombada_num"]
        assert f.add("lombada", sp, r + 2, sp, r + O["fim"], v("d_lomb")) == g["lombada"]
        assert f.add("numero", A1, r, A1, r + 1, num) == g["numero"]
        assert f.add("faixa", a[1], r, C5, r + 1, v("d_titulo")) == g["titulo"]
        # --- à esquerda: quem ela é
        assert caixa(A1, A5, r + 3, "NOME", None, "val", nota("nome")) == g["nome"]
        # 07/10/2026: a foto mais alta que larga. O Mizuki: "ideal alongar a foto, ficar mt quadradinha achatada é dificil de
        # achar imagens, ser um pouco, n mt, mais alta que larga ajuda". São 26 linhas de 21 px por 480 de largura (480 por
        # 546). As Famílias saem de baixo dela e vão para baixo das perícias, e a ficha desce só três linhas.
        assert f.add("foto", A1, r + 6, A5, r + 31, TEXTO_FOTO, nota("foto")) == g["foto"]
        # 14/10/2026 (B46): o tipo divide a linha com o ofício compatível (livro R44, item 188)
        assert caixa(A1, a[2], r + 33, "TIPO", LIV["tipos"][0]["nome"], "cel", nota("tipo")) == g["tipo"]
        f.menu(g["tipo"], D.faixa("tipos", aba=DI))
        assert caixa(a[3], A5, r + 33, "OFÍCIO COMPATÍVEL", None, "cel", nota("oficio")) == g["oficio"]
        f.menu(g["oficio"], D.faixa("oficio", aba=DI))
        assert caixa(A1, a[1], r + 37, "AQUISIÇÃO", LIV["aquisicoes"][0]["nome"], "cel", nota("aquis")) == g["aquis"]
        f.menu(g["aquis"], D.faixa("aquis", so=0, aba=DI))
        assert caixa(a[2], a[2], r + 37, "OBTIDA NO NÍVEL", None, "cel", nota("nivel_fixo")) == g["nivel_fixo"]
        f.menu(g["nivel_fixo"], '"' + ",".join(str(n) for n in range(1, 31)) + '"')
        assert caixa(a[3], A5, r + 37, "TALISMÃ", SEM_CARGA, "cel", nota("talisma")) == g["talisma"]
        f.menu(g["talisma"], D.faixa("carga", aba=DI))
        # --- no meio: os números
        for n, (rot, val, est, nt) in enumerate((("NÍVEL", v("n"), "num", "nivel"), ("CLASSE", v("cl"), "num", "classe"),
                                                 ("MAESTRIA", v("d_mae"), "num", "maestria"), ("ENTRADA", v("d_ent"), "num", "entrada"),
                                                 ("RETORNO", v("d_ret"), "num", "retorno"))):
            assert caixa(b[n], b[n], r + 3, rot, val, est, nota(nt)) == g["status"][n]
        assert f.add("rot", b[0], r + 7, B5, r + 7, v("d_pontos"), nota("pontos")) == g["pontos_rot"]
        for n, (nome_atr, sigla) in enumerate(ATRS):
            f.add("rot", b[n], r + 8, b[n], r + 8, sigla, nota("atributo") if n == 0 else None)
            assert f.add("num", b[n], r + 9, b[n], r + 10, v(f"t{n}")) == g["total"][n]
            assert f.add("pontos", b[n], r + 11, b[n], r + 11, 0) == g["pts"][n]
            assert f.add("bd", b[n], r + 12, b[n], r + 12, 0, nota("bd") if n == 0 else None) == g["buff"][n]
        f.menu(f"{g['pts'][0]}:{g['pts'][-1]}", D.faixa("pontos", aba=DI))
        for n, (rot, campo, nt) in enumerate((("ATAQUE", "d_atq", "ataque"), ("CD", "d_cd", "cd"), ("DEFESA", "def", "defesa"),
                                              ("VIDA MÁXIMA", "vida", "vida"), ("DESLOCAMENTO", "d_desl", "desl"))):
            assert caixa(b[n], b[n], r + 14, rot, v(campo), "num", nota(nt)) == g["stat"][n]
            assert f.add("bd", b[n], r + 17, b[n], r + 17, 0) == g["bstat"][n]
        for n, (nome_tr, _) in enumerate(TESTES):
            assert caixa(b[n], b[n], r + 19, nome_tr.upper(), v(f"d_tr{n}"), "num", nota("tr") if n == 0 else None) == g["tr"][n]
            assert f.add("bd", b[n], r + 22, b[n], r + 22, 0) == g["btr"][n]
        # o TR treinado fica ao lado dos quatro testes, no lugar que era da CARGA MÁXIMA
        assert caixa(B5, B5, r + 19, "TR TREINADO", None, "cel") == g["trT"]
        f.menu(g["trT"], D.faixa("testes", aba=DI))
        assert caixa(b[0], b[2], r + 24, "ATRIBUTO DE ACERTO", None, "cel", nota("acerto")) == g["acerto"]
        f.menu(g["acerto"], D.faixa("atributos", aba=DI))
        assert caixa(b[3], B5, r + 24, "FÍSICO USA", "Força", "cel") == g["fis"]
        f.menu(g["fis"], D.faixa("fisico", aba=DI))
        # 26/11/2026 (etapa 4): os sete menus de perícia saíram; a lista inteira, com a caixinha Treinada, fica embaixo da
        # definição. Aqui fica só o contador (a nota dele diz onde está a lista)
        assert f.add("rot", b[0], r + 28, B5, r + 28, v("d_per"), nota("pericias")) == g["per_rot"]
        # as Famílias, embaixo das perícias (até 07/10/2026 ficavam embaixo da foto, que cresceu)
        assert f.add("rot", b[0], r + 37, B5, r + 37, v("d_fam"), nota("familias")) == g["fam_rot"]
        for n, rot in enumerate(("LIVRE", "LIVRE · TRILHA", "ABERTA", "ABERTA", "ABERTA · TRILHA")):
            f.add("rot", b[n], r + 38, b[n], r + 38, rot)
            assert f.add("cel", b[n], r + 39, b[n], r + 40) == g["fam"][n]
        f.menu(f"{g['fam'][0]}:{_a1(b[N_FAM - 1], r + 39)}", D.faixa("familias", aba=DI))
        # --- à direita: a mesa. 07/10/2026, o retorno que o Mizuki trouxe de quem leu a aba: saiu a TAREFA ("pq o player
        # iria escrever algo q ele fala pro mestre na mesa assim?") e saiu o que muda de turno em turno ("n tem
        # necessidade dessas caixas q basicamente vc muda durante o turno"; "Básica do ciclo n faz sentido ter, estado,
        # ordem, n faz sentido"). A vida fica como na FICHA do jogador: "ideal o vida máxima ficar lado a lado com vida
        # atual, vida temporaria e ter um redutor automatico, semelhante a ficha de player". A caixa de ± é do onEdit
        # (redutorDaInvocacao_, no Codigo.gs), que lê os endereços de `redutores`, no ABAS.
        assert caixa(c[0], c[0], r + 3, "VIDA ATUAL", f"={FI('vida0', i)}", "digita", nota("vida_atual")) == g["vida"]
        assert caixa(c[1], c[1], r + 3, "VIDA MÁXIMA", f"={FI('vida', i)}", "num", nota("vida")) == g["vida_max"]
        assert caixa(c[2], c[2], r + 3, "TEMPORÁRIA", None, "digita") == g["temp"]
        assert caixa(c[3], c[3], r + 3, "± PERDA / GANHO", None, "digita", nota("delta")) == g["delta"]
        assert f.add("rot", C5, r + 3, C5, r + 3, v("d_res"), nota("reserva")) == g["reserva_rot"]
        assert f.add("digita", C5, r + 4, C5, r + 5) == g["reserva"]
        assert f.add("barra", c[0], r + 6, C5, r + 6,
                     f'=IFERROR(SPARKLINE({FI("atual", i)},{{"charttype","bar";"max",MAX(1,{FI("vida", i)});"color1",{H["cor da barra"]}}}),"")') == g["barra"]
        # 08/10/2026 (B41): a Integridade, embaixo da barra de vida (a forma A do estudo). As condições e as anotações
        # cederam duas linhas cada uma, e a ficha não cresceu
        assert caixa(c[0], c[0], r + 8, "ALMA", COM_ALMA, "cel", nota("alma")) == g["alma"]
        f.menu(g["alma"], D.faixa("alma", aba=DI))
        assert caixa(c[1], c[1], r + 8, "INTEGRIDADE ATUAL", f"={FI('integ0', i)}", "digita", nota("integ")) == g["integ"]
        assert caixa(c[2], c[2], r + 8, "INTEGRIDADE MÁXIMA", v("d_imax"), "num", nota("integ_max")) == g["integ_max"]
        assert caixa(c[3], C5, r + 8, "ESTÁGIO", v("d_est"), "cel", nota("estagio")) == g["estagio"]
        assert caixa(c[0], C5, r + 12, "CONDIÇÕES E USOS GASTOS", None, "txt", None, alt=3) == g["cond"]
        assert caixa(c[0], C5, r + 17, "ANOTAÇÕES", None, "txt", None, alt=4) == g["notas"]
        # o equipamento: a forma C do estudo de 07/10/2026 ("pode ser a C, é mais simples, ai faz uma listinha maior de
        # itens guardados"). Um lugar por linha para o que está em uso, e a lista do que ela guarda. A lista vai numa
        # coluna só: as colunas do bloco têm 96 px (são as das cartas), e duas colunas iguais com o Volume não fecham.
        assert f.add("rot", c[0], r + 23, c[3], r + 23, v("d_equip"), nota("equip")) == g["equip_rot"]
        f.add("rot", C5, r + 23, C5, r + 23, "VOL.")
        for n, rot in enumerate(EM_USO):
            lin = r + 24 + n
            f.add("rot", c[0], lin, c[0], lin, rot)
            assert f.add("cel_esq", c[1], lin, c[3], lin) == g["eq"][n]
            assert f.add("cel", C5, lin, C5, lin) == g["eq_vol"][n]
        assert f.add("rot", c[0], r + 27, c[3], r + 27, "GUARDADO · SÓ COM A CARACTERÍSTICA DE TRANSPORTE", nota("guarda")) == g["guarda_rot"]
        f.add("rot", C5, r + 27, C5, r + 27, "VOL.")
        for n in range(N_GUARDA):
            lin = r + 28 + n
            assert f.add("cel_esq", c[0], lin, c[3], lin) == g["guarda"][n]
            assert f.add("cel", C5, lin, C5, lin) == g["guarda_vol"][n]
        assert caixa(c[0], C5, r + 35, "CORPO, SENTIDOS E COMUNICAÇÃO", None, "txt", nota("corpo"), alt=5) == g["corpo"]
        # --- embaixo: a definição, e as habilidades
        assert caixa(A1, C5, r + 42, "DEFINIÇÃO", None, "txt", nota("definicao")) == g["def"]
        # 26/11/2026 (etapa 4, pedido dele): a lista inteira de perícias, como na ficha do jogador. Cada linha tem o
        # atributo, a caixinha Treinada e o total (o atributo dela, mais a sua maestria quando treinada). No canto, o
        # contador e o Buff/Debuff do limite
        rp = r + O["per"]
        assert f.add("rot", A1, rp, c[1], rp, v("d_per"), nota("pericias")) == g["per_tit"]
        f.add("rot", c[2], rp, c[2], rp, "B/D LIMITE", nota("per_bd"))
        assert f.add("bd", c[3], rp, C5, rp, 0, nota("per_bd")) == g["per_bd"]
        for x in (a, b, c):
            for k, rot in ((0, "PERÍCIA"), (2, "ATR."), (3, "TREINADA"), (4, "TOTAL")):
                f.add("rot", x[k], rp + 1, x[1] if k == 0 else x[k], rp + 1, rot)
        siglas = dict(ATRS)
        for n, ((nome_per, atr), cx_) in enumerate(zip(R["pericias"], g["per_lista"])):
            k_atr = [nome for nome, _ in ATRS].index(atr)
            col_n = ix._lc(cx_["nome"])[1]
            assert f.add("cel_esq", col_n, ix._lc(cx_["nome"])[0], col_n + 1, ix._lc(cx_["nome"])[0], nome_per) == cx_["nome"]
            assert f.add("peq", *([ix._lc(cx_["atr"])[1], ix._lc(cx_["atr"])[0]] * 2), siglas[atr]) == cx_["atr"]
            assert f.add("cel", *([ix._lc(cx_["treinada"])[1], ix._lc(cx_["treinada"])[0]] * 2), False,
                         nota("per_treinada") if n == 0 else None) == cx_["treinada"]
            total = f'({FI(f"t{k_atr}", i)}+IF({_A(cx_["treinada"], IV)}=TRUE,{H["maestria"]},0))'
            assert f.add("cel", *([ix._lc(cx_["total"])[1], ix._lc(cx_["total"])[0]] * 2), f"={sinal(total)}") == cx_["total"]
        assert f.add("lote", A1, r + O["hab"], C5, r + O["hab"], v("d_hab")) == g["hab"]
        com_nota = i == 0
        for n_c, carta in enumerate(tr["cartas"]):
            if carta[0] != i:
                continue
            _, tipo, n, _, _, _ = carta
            r0, c0 = g["cartas"][(tipo, n)]
            _carta(f, tr, r0, c0, n_c, i, tipo, com_nota and (tipo, n) in (("bas", 0), ("ext", 0)))
        assert f.add("rot", A1, r + O["tal"], C5, r + O["tal"], v("d_tal"), nota("talentos")) == g["tal_rot"]
        for n in range(N_TAL):
            lin = r + O["tal"] + 1 + n
            # 07/10/2026: o rótulo é sempre o nível e a Categoria. Antes, o talento que o nível ainda não abriu mostrava
            # "ABRE NO 6" no lugar; o retorno que o Mizuki trouxe: "tira esse abre no e coloca só o nível, que nem o
            # primeiro, fica mais bonitinho". Quem escolher um talento antes da hora continua vendo o aviso ao lado.
            assert f.add("rot", A1, lin, A1, lin, f"NV {R['abre_tal'][n]} · CE {R['teto_tal'][n]}") == g["tal_nv"][n]
            assert f.add("cel_esq", a[1], lin, a[3], lin) == g["tal"][n]
            assert f.add("peq_esq", A5, lin, C5, lin, v(f"d_tt{n}")) == g["tal_txt"][n]
        f.menu(f"{g['tal'][0]}:{g['tal'][-1]}", D.faixa("talentos", so=0, aba=DI))
        f.add("lote", A1, r + O["mais"], C5, r + O["mais"], "MAIS HABILIDADES · a segunda básica no nível 11, e as especiais 3 a 8, do nível 8 ao 28")
        f.add("lote", A1, r + O["trilha"], C5, r + O["trilha"],
              "REPERTÓRIO DA TRILHA · só o Evocador: as escolhas a mais da Invocação Principal e do Repertório do Conjunto", nota("trilha"))
        f.add("rot", A1, r + O["talx"], C5, r + O["talx"], "TALENTOS DA TRILHA · CATEGORIA 1")
        for n in range(N_TALX):
            lin = r + O["talx"] + 1 + n
            f.add("rot", A1, lin, A1, lin, "TRILHA · CE 1")
            assert f.add("cel_esq", a[1], lin, a[3], lin) == g["talx"][n]
            assert f.add("peq_esq", A5, lin, C5, lin, v(f"d_xt{n}")) == g["talx_txt"][n]
        f.menu(f"{g['talx'][0]}:{g['talx'][-1]}", D.faixa("talentos", so=3, aba=DI))
        f.add("lote", A1, r + O["trunfos"], C5, r + O["trunfos"],
              "TRUNFOS · Liberação Máxima, Técnica Máxima e Expansão de Domínio, para quem tem técnica própria", nota("trunfos"))
        for n, lb in enumerate(g["lib"]):
            r0, c0 = lb["r0"], lb["c0"]
            f.add("rot", c0, r0, c0 + 4, r0, f"LIBERAÇÃO MÁXIMA {n + 1}", NOTAS["lib"] if i == 0 and n == 0 else None)
            assert f.add("classe_carta", c0, r0 + 1, c0, r0 + 1, 3) == lb["classe"]
            f.menu(lb["classe"], D.faixa("classe_lib", aba=DI))
            assert f.add("nome", c0 + 1, r0 + 1, c0 + 3, r0 + 1) == lb["nome"]
            assert f.add("estado", c0 + 4, r0 + 1, c0 + 4, r0 + 1, v(f"d_lp{n}")) == lb["pe"]
            assert f.add("txt", c0, r0 + 2, c0 + 4, r0 + 5) == lb["como"]
            assert f.add("dano", c0, r0 + 6, c0 + 4, r0 + 6, v(f"d_ld{n}")) == lb["pontos"]
            assert f.add("cel", c0, r0 + 7, c0 + 4, r0 + 7, "Sua Ação Completa + a básica dela") == lb["acao"]
        tm, ex = g["tm"], g["exp"]
        r0, c0 = tm["r0"], tm["c0"]
        f.add("rot", c0, r0, c0 + 4, r0, "TÉCNICA MÁXIMA", nota("tm"))
        assert f.add("nome", c0, r0 + 1, c0 + 3, r0 + 1) == tm["nome"]
        assert f.add("estado", c0 + 4, r0 + 1, c0 + 4, r0 + 1, v("d_mp")) == tm["pe"]
        assert f.add("txt", c0, r0 + 2, c0 + 4, r0 + 5) == tm["como"]
        assert f.add("dano", c0, r0 + 6, c0 + 4, r0 + 6, v("d_md")) == tm["dados"]
        assert f.add("cel", c0, r0 + 7, c0 + 4, r0 + 7, "Sua Ação Completa + a básica dela") == tm["acao"]
        c0 = ex["c0"]
        f.add("rot", c0, r0, c0 + 4, r0, "EXPANSÃO DE DOMÍNIO", nota("exp"))
        assert f.add("nome", c0, r0 + 1, c0 + 3, r0 + 1) == ex["nome"]
        assert f.add("estado", c0 + 4, r0 + 1, c0 + 4, r0 + 1, v("d_ep")) == ex["pe"]
        assert f.add("txt", c0, r0 + 2, c0 + 4, r0 + 5) == ex["como"]
        assert f.add("cel", c0, r0 + 6, c0 + 1, r0 + 6) == ex["degrau"]
        f.menu(ex["degrau"], D.faixa("expansao", so=0, aba=DI))
        assert f.add("dano", c0 + 2, r0 + 6, c0 + 4, r0 + 6, v("d_ea")) == ex["acerto"]
        assert f.add("peq", c0, r0 + 7, c0 + 4, r0 + 7, v("d_er")) == ex["pede"]

    # --- a conta de cada caixa calculada mora na DADOS_INVOC, e a caixa só aponta para ela, como na FICHA AMALDIÇOADA: é o
    # que deixa o onEdit devolver a conta a quem escrever por cima. A barra fica de fora (o desenho dela não se aponta).
    com_conta = [(coord, v) for coord, (v, _) in f.cel.items()
                 if isinstance(v, str) and v.startswith("=") and not fa.REFERENCIA_PURA.fullmatch(v) and "SPARKLINE" not in v
                 and ix._lc(coord)[0] >= L0]
    c_mostra = D.tabela("mostra", ["caixa calculada", "o que a caixa mostra"], [[coord, v] for coord, v in com_conta])
    for i, (coord, _) in enumerate(com_conta):
        f.cel[coord] = (f"={_abs(c_mostra + 1, 2 + i, DI)}", f.cel[coord][1])
    tr["aba_dados"].update({"linhas": D.linhas, "colunas": D.prox - 2, "celulas": [[k, v[0], v[1]] for k, v in D.cel.items()]})

    canvas = f.estilo("canvas")
    for lin in range(1, LIN + 1):
        for col in range(1, COLS + 1):
            if (lin, col) not in f.dentro:
                f.cel[_a1(col, lin)] = (None, canvas)

    # --- os grupos de linhas. As fichas da mesma fileira dividem as linhas, e os grupos são da fileira. A primeira
    # fileira divide as linhas com o conjunto, e por isso o grupo dela fecha só das habilidades para baixo.
    grupos = []
    for j in range(N_FILEIRAS):
        r = linha_da_fileira(j)
        grupos.append([r + O["hab"] + 1, r + O["fim"], False] if j == 0 else [r + 2, r + O["fim"], True])
        fileiras = [r + O["h"]] + [r + O["m"] + (ALT + 1) * n for n in range(3)] + [r + O["x"]]
        for n, r0 in enumerate(fileiras):
            grupos += [[r0 + F_ROT, r0 + F_TXT_FIM, not (j == 0 and n == 0)], [r0 + F_MEL, r0 + ALT - 1, True]]
        grupos.append([r + O["mais"] + 1, r + O["m"] + (ALT + 1) * 2 + ALT - 1, True])
        grupos.append([r + O["trilha"] + 1, r + O["talx"] + N_TALX, True])
        grupos.append([r + O["trunfos"] + 1, r + O["fim"], True])
    for a_ in grupos:
        for b_ in grupos:
            if a_ is not b_ and b_[0] == a_[1] + 1:
                raise SystemExit(f"ficha_invocacoes: os grupos {a_[:2]} e {b_[:2]} estao colados")
    # --- os grupos de colunas: o conjunto, e cada coluna de fichas (a lombada do nome fica de fora, à vista)
    grupos_col = [[C_CONJ, C_CONJ + N_CONJ, False]] + [[lombada(k) + 1, lombada(k) + PASSO_COL - 1, k > 0] for k in range(N_COLUNAS)]

    # --- as fileiras de cartas que são cópia da primeira: o script mescla a primeira e copia o formato para as outras.
    # A cópia vai coluna de fichas por coluna de fichas (`faixas`), porque a lombada de cada uma atravessa as fileiras
    # de cartas, e o Sheets não copia meia mesclagem.
    faixas = [[lombada(k) + 1, lombada(k) + PASSO_COL - 2] for k in range(N_COLUNAS)]
    das_cartas = (O["h"], O["m"], O["m"] + ALT + 1, O["x"])
    cheias = [linha_da_fileira(j) + x for j in range(N_FILEIRAS) for x in das_cartas]
    copia = [[cheias[0], cheias[0] + ALT - 1, cheias[1:], faixas[0][0], faixas[-1][1], faixas]]
    # --- e o resto de cada fileira de fichas (07/10/2026, a grade de 2 × 6): o que fica entre as fileiras de cartas é
    # igual da segunda fileira em diante, e a segunda é o molde das outras. A primeira não serve de molde, porque divide
    # as linhas com o conjunto. Só os números de cada ficha (a fórmula que aponta para a linha dela na DADOS_INVOC, o
    # menu das Famílias dela) vêm escritos em cada cópia.
    if N_FILEIRAS > 2:
        cortes = [-1] + [x for c in das_cartas for x in (c, c + ALT - 1)] + [O["fim"] + 1]
        trechos = [(cortes[i] + 1, cortes[i + 1] - 1) for i in range(0, len(cortes), 2)]
        for a_, b_ in trechos:
            if b_ - a_ >= 1:
                copia.append([linha_da_fileira(1) + a_, linha_da_fileira(1) + b_, [linha_da_fileira(j) + a_ for j in range(2, N_FILEIRAS)],
                              faixas[0][0], faixas[-1][1], faixas])

    corpo = f"{L(C_CONJ)}{L0}:{L(COLS)}{LIN}"
    condicional = [{"faixas": [corpo], "contem": T_ERRO, "fundo": VERMELHO, "fonte": BRANCO},
                   {"faixas": [corpo], "comeca": T_AVISO, "fonte": AMBAR},
                   {"faixas": [corpo], "contem": SEM_NOME, "fonte": AMBAR}]
    # 14/11/2026: o Buff/Debuff decimal arredonda contra o dono (CORRECAO-BUFF-DECIMAL), mas a caixa "B/D "+0
    # mostrava 1,5 como "B/D +2". A letra fica âmbar quando o número tem decimal, e a nota da primeira caixa explica.
    # A referência é relativa à primeira caixa: cada célula das 36 faixas se lê a si mesma.
    bd0 = tr["fichas_c"][0]["buff"][0]
    condicional.append({"faixas": [f"{g[k][0]}:{g[k][-1]}" for g in tr["fichas_c"] for k in ("buff", "bstat", "btr")],
                        "formula": f"=N({bd0})<>INT(N({bd0}))", "fonte": AMBAR})
    # 14/11/2026: a caixa de ± com número ainda não foi aplicada; se ficar assim, a edição se perdeu (a nota explica)
    d0 = tr["fichas_c"][0]["delta"]
    condicional.append({"faixas": [g["delta"] for g in tr["fichas_c"]], "formula": f'={d0}<>""', "fundo": AMBAR, "fonte": BRANCO})
    base = ficha["colunas_larg"][0][2]
    return {
        "nome": NOME, "estado": "visible", "linhas": LIN, "colunas": COLS,
        "colunas_larg": [[i + 1, i + 1, base if px == PX_FINA else (px + 1) / 8] for i, px in enumerate(PX_COLUNAS)],
        "linhas_alt": alturas, "altura_padrao": ficha.get("altura_padrao"), "grade": False,
        "celulas": [[k, v[0], v[1]] for k, v in f.cel.items()],
        "mescladas": f.mesclas,
        "menus": [{"onde": " ".join(onde), "tipo": "list", "formula": formula, "vazio_ok": True, "mostra_seta": True}
                  for formula, onde in f.menus.items()],
        "menus_estritos": [g["nivel_fixo"] for g in tr["fichas_c"]],
        "condicional": [], "imagens": pincel, "notas": f.notas,
        "grupos": {"linhas": grupos, "colunas": grupos_col},
        # 08/10/2026, do pente-fino no Sheets: "O link da segunda invocação chega ao cabeçalho, mas a ficha continua
        # recolhida". Para cada ficha, a célula em que o link da lista cai, a primeira linha do grupo da fileira dela e
        # a primeira coluna do grupo da coluna de fichas dela: o abrirFichaDaInvocacao_ do Codigo.gs abre os dois
        # quando a seleção chega nessa célula
        # No mesmo dia, do teste dele: "clicar no número grande '2' em I207 não abriu a invocação ... Clicar no pequeno
        # número lateral em H207 abriu". O número grande e o título da ficha, que ficam à vista com a fileira fechada,
        # abrem também. As doze primeiras entradas são as da lombada, na ordem das fichas (é onde o link cai).
        "abrir": [[tr["fichas_c"][i][onde],
                   linha_da_fileira(j) + (O["hab"] + 1 if j == 0 else 2), lombada(k) + 1]
                  for onde in ("lombada_num", "numero", "titulo") for i, (_, j, k) in enumerate(tr["LUG"])],
        "condicional_gs": condicional,
        "copias": copia,
        "validacao_em_matriz": True,
        # a caixa de ± de cada ficha, com a vida atual, a temporária e a máxima dela: o onEdit aplica e limpa
        "redutores": [[g["delta"], g["vida"], g["temp"], g["vida_max"]] for g in tr["fichas_c"]],
        # a caixa que nasce com conta e o jogador escreve por cima: o devolverConta_ do Codigo.gs não a devolve
        "livres": [g[k] for g in tr["fichas_c"] for k in ("vida", "integ")],
    }


def aplica(layout, tr):
    """põe a INVOCAÇÕES depois da FICHA AMALDIÇOADA e a DADOS_INVOC depois da DADOS_AM. Devolve a aba."""
    folha = aba(layout, tr)
    layout["abas"].insert(next(i for i, a in enumerate(layout["abas"]) if a["nome"] == fa.NOME) + 1, folha)
    layout["abas"].insert(next(i for i, a in enumerate(layout["abas"]) if a["nome"] == fa.DADOS_AM) + 1, tr["aba_dados"])
    return folha
