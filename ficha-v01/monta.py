# -*- coding: utf-8 -*-
"""Monta a Ficha (PROJETO M) 0.1 em .xlsx, a partir do layout.json.

    python3 ficha-v01/extrair.py    # o desenho do .xlsx do Mizuki -> layout.json
    python3 ficha-v01/monta.py      # layout.json -> ficha-projeto-m-0.1.xlsx
    python3 comparar-ficha-01.py    # prova que os dois batem

Por que o desenho mora num JSON e nao em codigo: esta ficha nasceu editada a
mao no Google Sheets -- 8 mil celulas, 317 mesclagens, 105 estilos. Escrever
isso como chamada de funcao seria transcrever um dump com sintaxe de Python, e
qualquer edicao futura dela vai continuar acontecendo no Sheets, nao aqui. O
JSON e o desenho; este arquivo e a maquina que o toca.

Onde a ficha vive e o Google Sheets, e isso decide duas coisas:
  · o IFS das 16 celulas fica CRU. No Excel ele daria #NAME?, e esta aceito.
  · o SPARKLINE das 3 celulas continua. Ele nao existe no Excel.
"""
import json, os, sys
from openpyxl.worksheet.formula import ArrayFormula
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import Rule
from openpyxl.styles.differential import DifferentialStyle
from openpyxl.drawing.image import Image as Img
from openpyxl.comments import Comment
import mesclagens
from integridade_celula import atribuir

AQUI = os.path.dirname(os.path.abspath(__file__))
LAYOUT = json.load(open(os.path.join(AQUI, "layout.json"), encoding="utf-8"))

# 08/10/2026 (B41): as linhas que abrem no meio da FICHA, embaixo das barras, para o estado do personagem. Vem antes de
# TUDO: daqui para a frente a exportacao e uma planilha que ja tinha essas linhas, e as limpezas acham as caixas pelo
# rotulo e pelo indice. Ver linhas_novas.py; quem preenche as linhas e o estado_do_personagem.py, la embaixo.
import linhas_novas
_LN = linhas_novas.insere(LAYOUT)
print(f"as linhas novas da FICHA: {_LN['n']} linha(s) abertas depois da {_LN['depois']}; o que estava abaixo desceu")
import estado_do_personagem
_EP = estado_do_personagem.trocas(LAYOUT, _LN)
print(f"o estado do personagem embaixo das barras: {estado_do_personagem.aplica(LAYOUT, _EP)} celula(s) nas linhas novas")

# v0.239 do sistema, decisao do Mizuki: a aba DADOS sai do catalogo, e nao da exportacao. O
# layout.json continua copia fiel da planilha viva; o conteudo da DADOS e escrito por cima
# dele aqui. Ver dados_catalogo.py.
# 17/09/2026, a segunda rodada: o desenho que a mesa pediu -- as caixinhas de Buff/Debuff, o Refino/Corpo/Leque,
# a foto maior, os textos da CARTEIRA e a margem da direita. Vem antes de tudo, porque o indice sai dos
# rotulos que ela deixa. Ver ficha_layout.py.
import ficha_layout
_FL = ficha_layout.trocas(LAYOUT)
print(f"o desenho da mesa: {ficha_layout.aplica(LAYOUT, _FL)} mudanca(s) na exportacao")
if "--exportar-analise" not in sys.argv and "--exportar-r53" not in sys.argv:
    ficha_layout.desenha_arte(_FL)

# 01/10/2026: o cabecalho da FICHA no molde do estudo da Ficha Pessoal -- a marca, o titulo e a linha de apoio a
# esquerda, o nome e o Caminho a direita. Vem antes do indice porque o nome muda de celula. Ver cabecalho.py.
import cabecalho
_CAB = cabecalho.trocas(LAYOUT)
print(f"o cabecalho no molde do estudo: {cabecalho.aplica(LAYOUT, _CAB)} mudanca(s) na exportacao")

# 17/09/2026: o indice da DADOS passa a guardar o endereco em formula, derivado dos rotulos da FICHA.
# Ele vem antes de tudo porque as limpezas de baixo leem por ele. Ver indice_ficha.py.
import indice_ficha
print(f"o indice da DADOS em formula: {indice_ficha.aplica(LAYOUT, indice_ficha.trocas(LAYOUT))} "
      f"celula(s) diferentes da exportacao")

import dados_catalogo
_DADOS_CAT = dados_catalogo.valores()
for _a in LAYOUT["abas"]:
    if _a["nome"] == "DADOS":
        print(f"a DADOS sai do catalogo v{_DADOS_CAT['B1']}: "
              f"{dados_catalogo.aplica(_a, _DADOS_CAT)} celula(s) diferentes da exportacao")
print(f"a vida e o PE da FICHA leem a faixa {dados_catalogo.faixa_dos_caminhos(json.load(open(os.path.join(dados_catalogo.RAIZ, 'decisoes-ficha.json'), encoding='utf-8')))}: "
      f"{dados_catalogo.troca_na_ficha(LAYOUT)} formula(s)")

# v0.240 do sistema, o B14: o Teste de Resistencia treinado soma a maestria, e nao 2. O termo sai do
# catalogo, e a celula dele sai do indice da DADOS. Ver tr_treinado.py.
import tr_treinado
_TR = tr_treinado.trocas(LAYOUT)
print(f"o TR treinado soma o termo do catalogo: {tr_treinado.aplica(LAYOUT, _TR)} formula(s) "
      f"diferentes da exportacao")

# v0.246 do sistema, o B3 na opcao A: o EQUIPAMENTO vira menu de uniforme e escudo, a tabela sai do
# catalogo para a DADOS, e o REFINO ESCOLHIDO entra ao lado do BLOQUEAR. Ver defesa_equipamento.py.
import defesa_equipamento
_DE = defesa_equipamento.trocas(LAYOUT)
print(f"a Defesa com uniforme, escudo e refino escolhido: {defesa_equipamento.aplica(LAYOUT, _DE)} "
      f"celula(s) diferentes da exportacao")

# 17/09/2026: a ficha automatica -- os X de Y, os marcos, o atributo que soma o Corpo, e as Passivas do
# Leque em coluna propria. Ver ficha_automatica.py.
import ficha_automatica
_FA = ficha_automatica.trocas(LAYOUT)
print(f"a ficha automatica: {ficha_automatica.aplica(LAYOUT, _FA)} mudanca(s) na exportacao")

# 01/10/2026: a FICHA PESSOAL -- o que ela muda na FICHA (o EQUIPAMENTO e o XP viram espelho, o
# DESLOCAMENTO cai pela metade com a punicao) e as tabelas dela na DADOS. A aba em si entra mais abaixo,
# depois das correcoes de borda, porque ela copia o cabecalho e a lombada da FICHA. Ver ficha_pessoal.py.
import ficha_pessoal
_FP = ficha_pessoal.trocas(LAYOUT)
print(f"a Ficha Pessoal, na FICHA e na DADOS: {ficha_pessoal.aplica(LAYOUT, _FP)} mudanca(s) na exportacao")

# o cabecalho escreveu o endereco do Caminho, da Trilha e do nivel antes de as limpezas de cima rodarem: se alguma
# delas mexer nas linhas da FICHA, a formula dele aponta para o lugar antigo, e a montagem para aqui.
_quem = next(r[1] for a in LAYOUT["abas"] if a["nome"] == "FICHA" for r in a["celulas"] if r[0] == cabecalho.C_QUEM[0])
if _quem != cabecalho.quem(LAYOUT):
    raise SystemExit(f"o cabecalho da FICHA le o Caminho no lugar antigo: {_quem} != {cabecalho.quem(LAYOUT)}")

# 19/09/2026: enganos de formatacao manual da planilha viva (a caixa ORIGEM com borda branca), corrigidos
# na saida. Ver correcoes_borda.py.
# 02/10/2026, limpeza 26: o menu rapido. A secao 8 da FICHA deixa de ser digitada e mostra o que esta na FICHA
# AMALDICOADA. Ele le as contas da aba (as trocas dela, que so entra no layout mais abaixo, depois das bordas) e vem
# antes das correcoes de borda, porque a FICHA cresce e a lombada tem de ir ate a ultima linha. Ver menu_rapido.py.
# 02/10/2026, limpeza 27: as Habilidades. A secao 7 deixa de ser "Anotacoes" e vira cartas, uma por degrau de Caminho e
# uma por entrega de Trilha, escritas pelo jogador. Ela cresce, e o menu rapido comeca onde ela termina. Ver habilidades.py.
import ficha_amaldicoada, menu_rapido, habilidades
_FAM = ficha_amaldicoada.trocas(LAYOUT)
_HB = habilidades.trocas(LAYOUT, _FAM)
_MR = menu_rapido.trocas(LAYOUT, _FAM, r0=_HB["fim"], guarda=frozenset(_HB["_estilos"]))
print(f"as habilidades na secao 7 da FICHA: {habilidades.aplica(LAYOUT, _HB)} mudanca(s), da linha {_HB['r7']} a {_HB['fim'] - 1}")
print(f"o menu rapido na secao 8 da FICHA: {menu_rapido.aplica(LAYOUT, _MR)} mudanca(s), da linha {_MR['r0']} a {_MR['fim']}, "
      f"{len(_MR['grupos'])} grupo(s)")
# 14/10/2026 (B46): o painel retrátil da Origem, à direita da FICHA: o que o jogador escolheu no dossiê da FICHA PESSOAL.
# Vem depois das Habilidades e do menu rápido, porque a caixa dele desce até a linha antes do primeiro grupo de linhas da
# FICHA. Ver painel_origem.py.
import painel_origem
_PO = painel_origem.trocas(LAYOUT, _FP)
print(f"o painel da Origem à direita da FICHA: {painel_origem.aplica(LAYOUT, _PO)} celula(s), a caixa {_PO['mescla']} "
      f"({_PO['tem']:.0f} px para o pior caso do livro, que pede {_PO['pede']})")
import correcoes_borda
print(f"as bordas corrigidas: {correcoes_borda.aplica(LAYOUT)} celula(s) diferentes da exportacao")

# 03/10/2026, limpeza 28: a moldura da foto da CARTEIRA sai de dentro da caixa, pedido do Mizuki, para o jogador inserir
# a foto NA celula, e nao solta por cima. As retas viram borda na regua e os dois cantos chanfrados, imagem pequena na
# celula do canto. Ver moldura_foto.py.
import moldura_foto
_MF = moldura_foto.trocas(LAYOUT)
print(f"a moldura da foto em volta da caixa: {moldura_foto.aplica(LAYOUT, _MF)} mudanca(s), a caixa {_MF['caixa']} livre")
if "--exportar-analise" not in sys.argv and "--exportar-r53" not in sys.argv:
    moldura_foto.desenha(_MF)

# 19/09/2026: o texto curto que abre frase ou titulo com a inicial minuscula, na INVOCACAO e no CATALOGO.
# Ver correcoes_texto.py.
import correcoes_texto
print(f"os textos com inicial maiuscula: {correcoes_texto.aplica(LAYOUT)} celula(s) diferentes da exportacao")

# ---------------------------------------------------------------------------------------------
# O NOME DO SISTEMA NA LOMBADA (07/10/2026). O Mizuki: "a ficha ta sem o nome, que é ciclo maldito e pode por a versão
# como 1.0, isso vale pra ficha toda". O cabeçalho de cada aba já lê o nome da DADOS!F1, que vem do arquivo de dados
# (_meta.sistema); o texto em pé na lateral da FICHA vinha escrito da exportação, "PROJETO M", e as abas novas o copiam
# de lá. Ele passa a dizer o nome que o arquivo de dados dá.
# ---------------------------------------------------------------------------------------------
LOMBADA_DE_ANTES = "PROJETO M"
_SISTEMA = json.load(open(os.path.join(dados_catalogo.RAIZ, "catalogo-projeto-m.json"), encoding="utf-8"))["_meta"]["sistema"].upper()
_n_lomb = 0
for _a in LAYOUT["abas"]:
    for _c in _a["celulas"]:
        if _c[1] == LOMBADA_DE_ANTES:
            _c[1] = _SISTEMA
            _n_lomb += 1
if not _n_lomb:
    raise SystemExit("monta: nao achei o texto da lombada para por o nome do sistema")
print(f"o nome do sistema na lombada ({_SISTEMA}): {_n_lomb} celula(s) diferentes da exportacao")

# ---------------------------------------------------------------------------------------------
# A VERSAO NO NUMERO DA CARTEIRA (07/10/2026, o B33). O numero era "Nº M-" + a versao sem o ponto + o nome, do tempo
# em que a versao era 0.258 e saia "M-0258". Com a versao em 1.0 saia "M-10". O Mizuki: "atualiza la pra 1.0". O numero
# Desde 25/10/2026 usa a versão pública estável, independente da revisão interna do livro: "Nº M-1.0-KAOR".
# ---------------------------------------------------------------------------------------------
from versao_publica import VERSAO_PUBLICA
VERSAO_SEM_PONTO, VERSAO_COMO_E = 'SUBSTITUTE(DADOS!$B$1,".","")', f'"{VERSAO_PUBLICA}"'
_n_num = 0
for _a in LAYOUT["abas"]:
    for _c in _a["celulas"]:
        if isinstance(_c[1], str) and VERSAO_SEM_PONTO in _c[1]:
            _c[1] = _c[1].replace(VERSAO_SEM_PONTO, VERSAO_COMO_E)
            _n_num += 1
if _n_num != 1:
    raise SystemExit(f"monta: o numero da CARTEIRA devia ser uma celula so, e achei {_n_num}")
print("a versao no numero da CARTEIRA: 1 formula diferente da exportacao")

# 27/10/2026: o NIVEL da FICHA (AH11) vira menu estrito de 1 a 30. Escrever o nivel acerta o XP (r53LivreNivel_ do
# atalho), e o Mizuki pediu "meios de seguranca pra caso o jogador coloque valor invalido": texto, quebrado, zero ou
# acima do topo da curva o Sheets recusa antes do script. Apagar continua valendo.
_FICHA = next(a for a in LAYOUT["abas"] if a["nome"] == "FICHA")
if any("AH11" in m["onde"].split() for m in _FICHA["menus"]):
    raise SystemExit("monta: o NIVEL da FICHA ja tem menu na exportacao")
_FICHA["menus"].append({"onde": "AH11", "tipo": "list", "formula": '"' + ",".join(str(n) for n in range(1, 31)) + '"',
                        "vazio_ok": True, "mostra_seta": True})
_FICHA.setdefault("menus_estritos", []).append("AH11")

# 17/09/2026: o GLOSSARIO, entre a DADOS e a INVOCACAO -- o que cada atributo, pericia, oficio e
# termo da ficha quer dizer. Nao tem planilha viva por tras, ao contrario das outras seis: nasce
# inteiro aqui, reaproveitando os estilos que o CATALOGO ja usa. Ver glossario.py.
import glossario
_pos_gloss = next(i for i, a in enumerate(LAYOUT["abas"]) if a["nome"] == "INVOCAÇÃO")
_ABA_GLOSS = glossario.aba(LAYOUT)
LAYOUT["abas"].insert(_pos_gloss, _ABA_GLOSS)
print(f"o glossario: {_ABA_GLOSS['linhas']} linha(s), {len(_ABA_GLOSS['celulas'])} celula(s)")

# 01/10/2026: a FICHA PESSOAL, entre a FICHA e o GLOSSARIO, pedido do Mizuki. Como o GLOSSARIO, ela nao tem
# planilha viva por tras: nasce inteira no ficha_pessoal.py, do desenho que ele fechou por estudo.
_pos_fp = next(i for i, a in enumerate(LAYOUT["abas"]) if a["nome"] == "FICHA") + 1
_ABA_FP = ficha_pessoal.aba(LAYOUT, _FP)
LAYOUT["abas"].insert(_pos_fp, _ABA_FP)
print(f"a Ficha Pessoal: {_ABA_FP['linhas']} linha(s), {_ABA_FP['colunas']} coluna(s), {len(_ABA_FP['celulas'])} celula(s)")

# 01/10/2026: a FICHA AMALDICOADA, depois da FICHA, e a aba oculta das contas dela, a DADOS_AM, depois da DADOS.
# Tambem nasce inteira no gerador, do desenho que o Mizuki fechou por estudo. Vem depois da FICHA PESSOAL porque le
# o cabecalho e a lombada da FICHA ja corrigidos, e nao muda nenhuma celula das outras abas. Ver ficha_amaldicoada.py.
_ABA_AM = ficha_amaldicoada.aplica(LAYOUT, _FAM)
print(f"a Ficha Amaldiçoada: {_ABA_AM['linhas']} linha(s), {_ABA_AM['colunas']} coluna(s), {len(_ABA_AM['celulas'])} celula(s), "
      f"{len(_ABA_AM['mescladas'])} mesclagem(ns), {len(_ABA_AM['grupos']['linhas'])} grupo(s) de linhas; "
      f"a DADOS_AM: {_FAM['aba_dados']['linhas']} linha(s), {_FAM['aba_dados']['colunas']} coluna(s)")

# 06/10/2026, limpeza 29: a INVOCAÇÕES, depois da FICHA AMALDICOADA, e a aba oculta das contas dela, a DADOS_INVOC. E a
# invocacao refeita depois do livro reconstruido (a entidade com ficha propria, capitulos 16 e 17), no desenho que o
# Mizuki fechou por estudo. Nasce inteira no gerador e nao muda nenhuma celula das outras abas. Ver ficha_invocacoes.py.
import ficha_invocacoes
_FIV = ficha_invocacoes.trocas(LAYOUT, _FP["H"][ficha_pessoal.COR_DA_BARRA])
_ABA_IV = ficha_invocacoes.aplica(LAYOUT, _FIV)
print(f"a aba de invocações: {_ABA_IV['linhas']} linha(s), {_ABA_IV['colunas']} coluna(s), {len(_ABA_IV['celulas'])} celula(s), "
      f"{len(_ABA_IV['mescladas'])} mesclagem(ns), {sum(len(m['onde'].split()) for m in _ABA_IV['menus'])} faixa(s) de menu, "
      f"{len(_FIV['cartas'])} carta(s) em {len(_FIV['LUG'])} ficha(s); a DADOS_INVOC: {_FIV['aba_dados']['linhas']} linha(s), "
      f"{_FIV['aba_dados']['colunas']} coluna(s)")

# 14/10/2026 (B47, fase 1): a ANALISE, oculta, no fim: tudo o que o bot precisa para dizer se a ficha está aprovada. Lê
# os endereços que as outras limpezas publicaram (a ficha automática, a FICHA PESSOAL, a FICHA AMALDIÇOADA e a
# INVOCAÇÕES), e por isso vem depois de todas. Mora num arquivo de script à parte, o Analise.gs. Ver analise.py.
import campanha
_EXTRAS = campanha.extras(LAYOUT)
_CAMP = campanha.trocas(LAYOUT, _EXTRAS)
campanha.aplica(LAYOUT, _CAMP)
campanha.guarda(_CAMP)
import custom
_CUSTOM = custom.prepara(LAYOUT)
custom.valida(_CUSTOM, _FP)
custom.tabelas(LAYOUT, _CUSTOM, _FP)
custom.integra(LAYOUT, _CUSTOM, _FP)
custom.guarda(_CUSTOM)
import configuracao
_CFG = configuracao.trocas(LAYOUT, _FP, _FAM)
configuracao.aplica(LAYOUT, _CFG)
campanha.desenha(LAYOUT, _CAMP)
custom.desenha(LAYOUT, _CUSTOM)
import custom_progressao
_PROG = custom_progressao.aplica(LAYOUT, _FP, _FIV)
import familias_invocacao
_FAMILIAS = familias_invocacao.aplica(LAYOUT, _FIV)
import custom_criacao
_CRIACAO = custom_criacao.aplica(LAYOUT, _FAM, _FIV)
import custom_pecas
_PECAS = custom_pecas.aplica(LAYOUT, _FAM, _FIV, _CRIACAO)
import custom_condicoes, custom_danos
_CONDICOES = custom_condicoes.aplica(LAYOUT, _PECAS)
_DANOS = custom_danos.aplica(LAYOUT, {'inv': _FIV, 'custom': _CUSTOM})
# Frente de personagem C+D: módulos isolados e contexto fornecido pelo integrador.
sys.path.insert(0, os.path.join(os.path.dirname(AQUI), 'conteudos-b47', 'personagem'))
import b47_personagem
_PCD_CONTRATO = json.load(open(os.path.join(os.path.dirname(AQUI), 'conteudos-b47', 'comum', 'contrato.json'), encoding='utf-8'))
_PERSONAGEM = b47_personagem.aplica(LAYOUT, dict(
    fam=_FAM, inv=_FIV, criacao=_CRIACAO, pecas=_PECAS,
    capacidades=_PCD_CONTRATO['capacidades'],
    inicio=indice_ficha._aba(LAYOUT, 'CONFIGURAÇÃO')['linhas']+4,
    abas={'forma':'DADOS_FORMAS','aptidao':'DADOS_APTIDOES','talento':'DADOS_TALENTOS'},
    # Etapa 5 da versão rápida (26/11/2026): Forma custom saiu; as vagas ficam em branco no mesmo lugar.
    leves=('forma',),
    chave_aviso_uso=lambda grupo,n: f'aviso.personagem.{grupo}.{n}',
    # 28/11/2026 (1.5): a caixinha do voto do iniciante deixa o Domínio Simples valer com Refino 4
    verificacoes={'voto_iniciante': "('FICHA AMALDIÇOADA'!$"+_FAM['G']['voto_iniciante'][0]+"$"+_FAM['G']['voto_iniciante'][1:]+"=TRUE)"}))
import entidades_custom
_ENTIDADES = entidades_custom.aplica(LAYOUT, dict(
    inv=_FIV, capacidades=_PCD_CONTRATO['capacidades'],
    inicio=indice_ficha._aba(LAYOUT, 'CONFIGURAÇÃO')['linhas']+4))
# A ampliação declara suas alterações exatas junto da integração de progressão.
for _name, _values in _FAMILIAS['antes'].items():
    for _coord, _value in _values.items():
        _PROG['antes'].setdefault(_name, {}).setdefault(_coord, _value)
for _name, _values in _FAMILIAS['depois'].items():
    _PROG['depois'].setdefault(_name, {}).update(_values)
for _name, _values in _CRIACAO['antes'].items():
    for _coord, _value in _values.items():
        _PROG['antes'].setdefault(_name, {}).setdefault(_coord, _value)
for _name, _values in _CRIACAO['depois'].items():
    _PROG['depois'].setdefault(_name, {}).update(_values)
for _name, _values in _PECAS['antes'].items():
    for _coord, _value in _values.items():
        _PROG['antes'].setdefault(_name, {}).setdefault(_coord, _value)
for _name, _values in _PECAS['depois'].items():
    _PROG['depois'].setdefault(_name, {}).update(_values)
for _new in (_CONDICOES, _DANOS):
    for _name, _values in _new['antes'].items():
        for _coord, _value in _values.items():
            _PROG['antes'].setdefault(_name, {}).setdefault(_coord, _value)
    for _name, _values in _new['depois'].items():
        _PROG['depois'].setdefault(_name, {}).update(_values)
for _name, _values in _PERSONAGEM['antes'].items():
    for _coord, _value in _values.items():
        _PROG['antes'].setdefault(_name, {}).setdefault(_coord, _value)
for _name, _values in _PERSONAGEM['depois'].items():
    _PROG['depois'].setdefault(_name, {}).update(_values)
for _name, _values in _ENTIDADES['antes'].items():
    for _coord, _value in _values.items():
        _PROG['antes'].setdefault(_name, {}).setdefault(_coord, _value)
for _name, _values in _ENTIDADES['depois'].items():
    _PROG['depois'].setdefault(_name, {}).update(_values)
# R53: versões preparadas e contas nativas antes do contrato ANALISE.
import montagens_r53
_R53 = montagens_r53.aplica(LAYOUT, _FAM, _FIV, _PERSONAGEM)
print(f"a CONFIGURAÇÃO: {configuracao.QUANTIDADE} efeitos, {len(_CFG['alvos'])} caixas, paleta fixa")
import analise
_AN = analise.trocas(LAYOUT, _FA, _FP, _FAM, _FIV)
_AN["linhas"].extend(configuracao.exporta(_CFG))
_AN["linhas"].extend(campanha.exporta(_CAMP))
_AN["linhas"].extend(custom.exporta(_CUSTOM))
_AN["linhas"].extend(custom_progressao.exporta(_PROG))
_AN["linhas"].extend(familias_invocacao.exporta(_FAMILIAS))
_AN_FIM_ANTES_CRIACAO = len(_AN['linhas'])+1
_AN['linhas'].extend(custom_criacao.exporta(_CRIACAO))
_AN_FIM_CRIACAO = len(_AN['linhas'])+1
_AN['linhas'].extend(custom_pecas.exporta(_PECAS))
_AN['linhas'].extend(custom_condicoes.exporta(_CONDICOES))
_AN['linhas'].extend(custom_danos.exporta(_DANOS))
_AN_FIM_PECAS = len(_AN['linhas'])+1
_AN['linhas'].extend(b47_personagem.exporta(_PERSONAGEM))
_PERSONAGEM['analise_inicio'] = _AN_FIM_PECAS+1
_PERSONAGEM['analise_fim'] = len(_AN['linhas'])+1
_ENTIDADES['analise_inicio'] = len(_AN['linhas'])+2
_AN['linhas'].extend(entidades_custom.exporta(_ENTIDADES))
_ENTIDADES['analise_fim'] = len(_AN['linhas'])+1
_AN['linhas'].extend(montagens_r53.exporta(_R53))
_AN['linhas'].extend(montagens_r53.exporta_versoes(_R53))
# 03/11/2026: os Talentos grátis (Origem e extra) e os feitiços fora dos espaços, no fim de tudo
_AN['linhas'].extend(analise.talentos_gratis(_FAM, _CFG))
LAYOUT["abas"].append(analise.aba(LAYOUT, _AN))
print(f"a ANALISE: {len(_AN['linhas'])} linha(s), oculta")

if '--exportar-pecas' in sys.argv:
    destino = sys.argv[sys.argv.index('--exportar-pecas')+1]
    with open(destino+'.tmp','w',encoding='utf-8') as arquivo:
        json.dump({'layout':LAYOUT,**{k:v for k,v in _PECAS.items()},
                   'condicoes': _CONDICOES, 'danos': _DANOS,
                   'personagem': {**{k:_PERSONAGEM[k] for k in (
                       'inicio','fim','antes','depois','entradas','registros',
                       'catalogos','avisos_uso','analise_inicio','analise_fim')},
                       'tabelas': _PERSONAGEM['plano'].tabelas},
                   'entidades': _ENTIDADES,
                   'geo': {'nivel_ficha': indice_ficha.indice(LAYOUT).get('nivel'),
                       'invocacoes': {'fichas': [{k:v for k,v in g.items() if k!='cartas'} for g in _FIV['fichas_c']],
                           'cartas': _FIV['cartas'], 'colf': _FIV['colf'], 'col': _FIV['col']},
                       'personagem': {k:_FAM[k] for k in ('G','col','H','aptidoes_c','passivas_c','lugares','zero_c')}}},
                  arquivo,ensure_ascii=False)
    os.replace(destino+'.tmp',destino)
    sys.exit(0)

if "--exportar-progressao" in sys.argv:
    destino = sys.argv[sys.argv.index("--exportar-progressao") + 1]
    with open(destino,"w",encoding="utf-8") as arquivo:
        json.dump({"layout":LAYOUT,"antes":_PROG['antes'],"depois":_PROG['depois'],
                   "entradas":_PROG['entradas'],"linhas_ficha":_PROG['linhas_ficha']},arquivo,ensure_ascii=False)
    sys.exit(0)

if "--exportar-criacao" in sys.argv:
    destino = sys.argv[sys.argv.index("--exportar-criacao") + 1]
    with open(destino, 'w', encoding='utf-8') as arquivo:
        json.dump({'layout': LAYOUT, 'antes': _CRIACAO['antes'], 'depois': _CRIACAO['depois'],
                   'familias': _CRIACAO['familias'], 'catalogo_familias': _CRIACAO['catalogo_familias'],
                   'substituicoes': _CRIACAO['substituicoes'], 'inicio': _CRIACAO['inicio'],
                   'fim': _CRIACAO['fim']}, arquivo, ensure_ascii=False)
    sys.exit(0)

# Migração nativa pontual, independente da exportação Excel.
if "--exportar-custom" in sys.argv:
    destino = sys.argv[sys.argv.index("--exportar-custom") + 1]
    pacote = {"estilos": LAYOUT["estilos"],
              "abas": [a for a in LAYOUT["abas"] if a["nome"] in ("CONFIGURAÇÃO", custom.NOME, "ANALISE")],
              "antes": _CUSTOM["antes"], "depois": _CUSTOM["depois"],
              "menus": {a["nome"]: a["menus"] for a in LAYOUT["abas"] if a["nome"] in ("FICHA", "FICHA PESSOAL")}}
    with open(destino,"w",encoding="utf-8") as arquivo:
        json.dump(pacote,arquivo,ensure_ascii=False)
    if "--montar" not in sys.argv:
        sys.exit(0)

# Exportação pequena para o bot preparar cópias de teste, sem montar XLSX/Apps Script.
# Usa exatamente as mesmas transformações e geometrias da geração normal.
if "--exportar-analise" in sys.argv:
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--exportar-analise", required=True)
    args = parser.parse_args()
    conteudo = json.dumps({**_AN, "geometrias": {
            "feiticos": [{"base": analise.chave(l[0], l[2]), **l[3]} for l in _FAM["lugares"]],
            "entidades": [{k: v for k, v in g.items() if k != "cartas"} for g in _FIV["fichas_c"]],
            "cartas": [{"base": f"invocacao.{f + 1}.{tipo}.{n + 1}", **c} for f, tipo, n, c, *_ in _FIV["cartas"]]
        }}, ensure_ascii=False, indent=2)
    with open(args.exportar_analise, "w", encoding="utf-8") as destino:
        destino.write(conteudo + "\n")
    sys.exit(0)

# 01/10/2026: a INVOCACAO, o CATALOGO e a DADOS_INV saem da ficha, decisao do Mizuki quando o construir() estourou
# os seis minutos do Apps Script. Saem por ultimo: o GLOSSARIO nasce na posicao da INVOCACAO e usa os estilos do
# CATALOGO. A montagem para se alguma aba que fica ainda citar uma delas. Ver sem_invocacao.py.
import sem_invocacao
print(f"as abas que sairam da ficha: {', '.join(sem_invocacao.aplica(LAYOUT))}")

# Apresentação final, depois dos contratos e das regras. Exportadores dos
# testes mecânicos acima conservam a geometria de domínio; a permutação
# física tem auditoria própria de fórmulas, notas, menus e cartões.
import configuracao_horizontal
_CONFIG_HORIZONTAL = configuracao_horizontal.aplica(LAYOUT)
if '--exportar-horizontal' in sys.argv:
    _destino = sys.argv[sys.argv.index('--exportar-horizontal')+1]
    with open(_destino,'w',encoding='utf-8') as _f:
        json.dump({'layout':LAYOUT,'auditoria':_CONFIG_HORIZONTAL},_f,ensure_ascii=False)
    sys.exit(0)

# a paleta e a fonte de corpo saem do estilo.py, que e o dono delas -- e ele
# ganhou as quatro cores desta versao na v0.1 (decisao do Mizuki: uma paleta so)
import extensoes_custom
_EXTENSOES_CUSTOM = extensoes_custom.aplica(LAYOUT, _PROG, _CRIACAO, _FIV)
montagens_r53.finaliza(_R53)
import editor_r53
editor_r53.aplica(LAYOUT, _R53)
import pratica_cotidiana
_PRATICA = pratica_cotidiana.aplica(LAYOUT, _R53, _AN)
import conjuracao_integridade
_CONJURACAO = conjuracao_integridade.aplica(LAYOUT, _R53)
# 28/11/2026 (1.5 no bot): o voto do iniciante na ANALISE, no fim de tudo (depois da Prática), antes da enxuta
_VOTO_LINHA = analise.acrescenta_no_fim(LAYOUT, _AN['linhas'], analise.voto_iniciante(
    LAYOUT, _FAM, lambda a1: extensoes_custom.coord("FICHA AMALDIÇOADA", a1)))
print(f"a ANALISE: aptidao.voto_iniciante na linha {_VOTO_LINHA}")
# 28/11/2026 (1.1 do pente final): a ANALISE enxuta. As linhas que a versão rápida manda sempre em branco ficam vazias
# no mesmo lugar, e a primeira ganha a marca formato.enxuta. Vem depois de tudo que escreve na ANALISE. Ver analise_enxuta.py
import analise_enxuta
_ENXUTA = analise_enxuta.aplica(LAYOUT)
print(f"a ANALISE enxuta: {_ENXUTA['vazias']} linha(s) vazias, a marca na linha {_ENXUTA['marca']}")
if '--plano-conjuracao' in sys.argv:
    _destino = sys.argv[sys.argv.index('--plano-conjuracao')+1]
    with open(_destino, 'w', encoding='utf-8') as _f:
        json.dump(_CONJURACAO, _f, ensure_ascii=False, indent=2)
        _f.write('\n')
import classe_zero
_CLASSE_ZERO = classe_zero.aplica(LAYOUT, _R53)
if '--plano-classe-zero' in sys.argv:
    _destino = sys.argv[sys.argv.index('--plano-classe-zero')+1]
    with open(_destino, 'w', encoding='utf-8') as _f:
        json.dump(_CLASSE_ZERO, _f, ensure_ascii=False, indent=2)
        _f.write('\n')
import alcance_cura
_ALCANCE_CURA, _ALCANCE_BENEFICIOS = alcance_cura.aplica(LAYOUT, _R53)
for _opcao, _plano in (('--plano-alcance-cura', _ALCANCE_CURA),
                       ('--plano-alcance-beneficios', _ALCANCE_BENEFICIOS)):
    if _opcao in sys.argv:
        _destino = sys.argv[sys.argv.index(_opcao)+1]
        with open(_destino, 'w', encoding='utf-8') as _f:
            json.dump(_plano, _f, ensure_ascii=False, indent=2)
            _f.write('\n')
import tempo_feiticos
_TEMPO_FEITICOS = tempo_feiticos.aplica(LAYOUT, _R53)
import expansao_domada
_EXPANSAO_DOMADA, _EXPANSAO_NOTAS = expansao_domada.aplica(LAYOUT, _R53)
with open(os.path.join(AQUI, '..', 'r53', 'diagnostico-android', 'repertorio_normal_plano.json'), 'w', encoding='utf-8') as _f:
    json.dump(expansao_domada.plano_contagem(_EXPANSAO_DOMADA), _f, ensure_ascii=False, indent=2)
    _f.write('\n')
with open(os.path.join(AQUI, '..', 'r53', 'diagnostico-android', 'isolamento_nomes_plano.json'), 'w', encoding='utf-8') as _f:
    json.dump(expansao_domada.plano_contagem(_EXPANSAO_DOMADA, 'global'), _f, ensure_ascii=False, indent=2)
    _f.write('\n')
for _sufixo, _dados in (('plano', _EXPANSAO_DOMADA), ('notas', _EXPANSAO_NOTAS),
                        ('suporte', expansao_domada.suporte(LAYOUT, _EXPANSAO_DOMADA))):
    with open(os.path.join(AQUI, '..', 'r53', 'diagnostico-android', 'expansao_domada_'+_sufixo+'.json'), 'w', encoding='utf-8') as _f:
        json.dump(_dados, _f, ensure_ascii=False, indent=2)
        _f.write('\n')
import repertorio_trilha
_REPERTORIO_PLANO, _REPERTORIO_NOTAS, _REPERTORIO_UI = repertorio_trilha.aplica(LAYOUT, _R53)
for _sufixo, _dados in (('plano', _REPERTORIO_PLANO), ('notas', _REPERTORIO_NOTAS), ('ui', _REPERTORIO_UI),
                        ('suporte', repertorio_trilha.suporte(LAYOUT, _R53))):
    with open(os.path.join(AQUI, '..', 'r53', 'diagnostico-android', 'repertorio_trilha_'+_sufixo+'.json'), 'w', encoding='utf-8') as _f:
        json.dump(_dados, _f, ensure_ascii=False, indent=2)
        _f.write('\n')
# 26/11/2026 (etapa 4): as três abas da montagem R53 saem, depois do último passo que ainda escreve nelas
print(f"as abas R53 que sairam da ficha: {', '.join(montagens_r53.retira(LAYOUT, _R53))}")
if '--plano-tempo-feiticos' in sys.argv:
    _destino = sys.argv[sys.argv.index('--plano-tempo-feiticos')+1]
    with open(_destino, 'w', encoding='utf-8') as _f:
        json.dump(_TEMPO_FEITICOS, _f, ensure_ascii=False, indent=2)
        _f.write('\n')
if '--exportar-r53' in sys.argv:
    editor_r53.escrever(_R53, os.path.join(AQUI, '..', 'r53', 'saidas', 'EditorR53.gs'))
    _r53_destino=sys.argv[sys.argv.index('--exportar-r53')+1]
    with open(_r53_destino+'.tmp', 'w', encoding='utf-8') as _f:
        json.dump({'layout':LAYOUT,'r53':_R53,'analise':_AN},_f,ensure_ascii=False)
    os.replace(_r53_destino+'.tmp',_r53_destino)
    sys.exit(0)

if '--modelo-r53' in sys.argv:
    _r53_destino=sys.argv[sys.argv.index('--modelo-r53')+1]
    with open(_r53_destino+'.tmp','w',encoding='utf-8') as _f:
        json.dump({'layout':LAYOUT,'r53':_R53,'analise':_AN},_f,ensure_ascii=False)
    os.replace(_r53_destino+'.tmp',_r53_destino)

if '--exportar-extensoes' in sys.argv:
    with open(sys.argv[sys.argv.index('--exportar-extensoes')+1], 'w', encoding='utf-8') as _f:
        json.dump({'layout': LAYOUT, 'auditoria': _EXTENSOES_CUSTOM}, _f, ensure_ascii=False)
    sys.exit(0)
sys.path.insert(0, os.path.join(os.path.dirname(AQUI), "ficha"))
from estilo import CORPO, PT_VALOR, TEXTO

wb = Workbook()
wb.remove(wb.active)
# a fonte padrao do DOCUMENTO, e nao so das celulas com texto: sem isto o
# Excel/Sheets poe a dele em toda celula vazia que leve preenchimento, e foi
# assim que 3165 celulas voltaram em Arial 10 do Sheets.
wb._fonts[0] = Font(name=CORPO, size=PT_VALOR, color=TEXTO)

def monta_fonte(v):
    if not v:
        return None
    nome, tam, cor, neg, ital = v
    return Font(name=nome, size=tam, color=cor, bold=neg, italic=ital)

def monta_borda(v):
    if not v:
        return None
    return Border(**{lado: Side(style=est, color=cor)
                     for lado, (est, cor) in v.items()})

ESTILOS = []
for e in LAYOUT["estilos"]:
    fonte, fundo, bordas, alinha, fmt = e
    ESTILOS.append({
        "font": monta_fonte(fonte),
        "fill": PatternFill("solid", start_color=fundo, end_color=fundo) if fundo else None,
        "border": monta_borda(bordas),
        "alignment": (Alignment(horizontal=alinha[0], vertical=alinha[1],
                                wrap_text=alinha[2], textRotation=alinha[3])
                      if alinha else None),
        "number_format": fmt,
    })

# 26/11/2026 (etapa 3 da versão rápida): o menu de alcance do cartão de preencher lê a escada de alcance da DADOS_FORMAS
_df = next(a for a in LAYOUT["abas"] if a["nome"] == "DADOS_FORMAS")
_esc = [r[0] for r in _df["celulas"] if r[1] == "escada_alcance.0"]
assert len(_esc) == 1, "a DADOS_FORMAS sem a escada de alcance"
import re
_ce = re.match(r"([A-Z]+)(\d+)$", _esc[0])
_val = {r[0]: r[1] for r in _df["celulas"]}
_n = 0
while _val.get(f"{_ce[1]}{int(_ce[2]) + 1 + _n}") not in (None, ""):
    _n += 1
assert _n >= 5, "a escada de alcance da DADOS_FORMAS veio curta"
_faixa_esc = f"'DADOS_FORMAS'!${_ce[1]}${int(_ce[2]) + 1}:${_ce[1]}${int(_ce[2]) + _n}"
for a in LAYOUT["abas"]:
    for m in a["menus"]:
        if m.get("formula") == ficha_amaldicoada.ESCADA_ALCANCE:
            m["formula"] = _faixa_esc
print(f"o menu de alcance dos cartões lê {_faixa_esc}")

for a in LAYOUT["abas"]:
    ws = wb.create_sheet(a["nome"])
    ws.sheet_state = a["estado"]
    ws.sheet_view.showGridLines = a["grade"]
    if a.get("congeladas"):
        ws.freeze_panes = f"A{a['congeladas'] + 1}"
    if a.get("altura_padrao"):
        ws.sheet_format.defaultRowHeight = a["altura_padrao"]
        ws.sheet_format.customHeight = True

    for cmin, cmax, larg in a["colunas_larg"]:
        for c in range(cmin, cmax + 1):
            ws.column_dimensions[L(c)].width = larg
    for lin, alt in a["linhas_alt"]:
        ws.row_dimensions[lin].height = alt

    # o valor ANTES da mesclagem: mesclar apaga o estilo de tudo que nao e o
    # canto, e ai o bloco abre branco
    for reg in a["celulas"]:
        coord, valor, ie = reg[0], reg[1], reg[2]
        cel = ws[coord]
        if valor is not None:
            # o quarto campo, quando existe, e a faixa de uma formula MATRICIAL:
            # sem ele ela volta como formula comum e o Sheets recalcula outra
            # coisa. Registro de tres campos continua valendo -- e a maioria.
            atribuir(cel, valor, reg[3] if len(reg) > 3 else None)
        if ie is not None:
            st = ESTILOS[ie]
            if st["font"]:          cel.font = st["font"]
            if st["fill"]:          cel.fill = st["fill"]
            if st["border"]:        cel.border = st["border"]
            if st["alignment"]:     cel.alignment = st["alignment"]
            if st["number_format"]: cel.number_format = st["number_format"]

    mesclagens.aplica(ws, a["mescladas"])

    for m in a["menus"]:
        if m["tipo"] == "bool":continue  # As caixas nativas saem dos valores booleanos no emissor GS.
        v = DataValidation(type=m["tipo"], formula1=m["formula"],
                           allow_blank=m["vazio_ok"],
                           showDropDown=not m["mostra_seta"],
                           showErrorMessage=m.get("estrito",False), errorStyle="stop")
        ws.add_data_validation(v)
        for parte in m["onde"].split():
            v.add(parte)

    for cf in a["condicional"]:
        dxf = DifferentialStyle(
            font=Font(color=cf["cor_texto"]) if cf["cor_texto"] else None,
            fill=PatternFill(bgColor=cf["fundo"]) if cf["fundo"] else None)
        ws.conditional_formatting.add(
            cf["onde"], Rule(type=cf["tipo"], dxf=dxf, formula=cf["formula"]))

    # o que so a aba nascida no gerador declara: a nota da caixa, e as linhas e colunas que fecham em grupo
    for coord, texto in a.get("notas", {}).items():
        ws[coord].comment = Comment(texto, "Projeto M")
    # um grupo dentro do outro soma um nivel: a extensao do painel de XP mora dentro do painel
    for l1, l2, fechado in a.get("grupos", {}).get("linhas", []):
        for r in range(l1, l2 + 1):
            ws.row_dimensions[r].outlineLevel = (ws.row_dimensions[r].outlineLevel or 0) + 1
            ws.row_dimensions[r].hidden = bool(ws.row_dimensions[r].hidden) or fechado
    for c1, c2, fechado in a.get("grupos", {}).get("colunas", []):
        for c in range(c1, c2 + 1):
            ws.column_dimensions[L(c)].outlineLevel = (ws.column_dimensions[L(c)].outlineLevel or 0) + 1
            ws.column_dimensions[L(c)].hidden = bool(ws.column_dimensions[L(c)].hidden) or fechado
    for l1, l2 in a.get('linhas_ocultas', []):
        for r in range(l1, l2+1):
            ws.row_dimensions[r].hidden = True
    if a.get("grupos"):
        # o botao de fechar fica antes do grupo: em cima da lista de treino, e na coluna antes do painel
        ws.sheet_properties.outlinePr.summaryBelow = False
        ws.sheet_properties.outlinePr.summaryRight = False

    for im in a["imagens"]:
        caminho = os.path.join(AQUI, "arte", im["arquivo"])
        if not os.path.exists(caminho):
            print(f"  [aviso] falta a arte {im['arquivo']}")
            continue
        img = Img(caminho)
        img.width, img.height = im["larg"], im["alt"]
        img.anchor = ws.cell(row=im["lin"], column=im["col"]).coordinate
        ws.add_image(img)

saida = os.path.join(AQUI, "ficha-projeto-m-0.1.xlsx")
if "--somente-gs" not in sys.argv:
    wb.save(saida)
    print(f"ficha escrita: {saida}")
print(f"abas: {wb.sheetnames}")

# E o mesmo desenho como o script que constroi a planilha dentro do Sheets. Desde
# 14/09/2026 o Ficha.gs sai DAQUI, e nao do ficha/monta.py: a planilha viva e editada
# no Sheets, e esta pasta e a copia dela. Decisao do Mizuki no B18.
import emitir_gs
# o que o script precisa e a pasta de trabalho nao guarda do jeito dele: as notas, os grupos, o formato de
# numero, a cor de aviso e as faixas travadas da aba que as declara
def _extras(a):
    fmt = [[r[0], LAYOUT["estilos"][r[2]][4]] for r in a["celulas"] if r[2] is not None and LAYOUT["estilos"][r[2]][4]]
    def fundos(grupos):
        """[primeira, ultima, fechado, profundidade]: a profundidade e quantos grupos contem este, ele inclusive"""
        return [[g[0], g[1], g[2], sum(1 for o in grupos if o[0] <= g[0] and g[1] <= o[1])] for g in grupos]
    out = {"notas": sorted([k, v] for k, v in a.get("notas", {}).items()),
           "grupos": {"lin": fundos(a["grupos"]["linhas"]), "col": fundos(a["grupos"]["colunas"])} if a.get("grupos") else None,
           "formatos": fmt if a.get("grupos") else [], "condicional": a.get("condicional_gs", []),
           # 01/10/2026, a FICHA AMALDICOADA: as fileiras de cartas que sao copia da primeira, a validacao numa matriz so,
           # e, na DADOS_AM, as colunas que o script preenche para baixo a partir da primeira linha
           "menus_estritos": a.get("menus_estritos", []),
           "validacoes_formula": a.get("validacoes_formula", []),
           "copias": a.get("copias", []), "validacao_em_matriz": a.get("validacao_em_matriz", False),
           "abaixo": a.get("abaixo", []),
           # 02/10/2026, o menu rapido da FICHA: as linhas que a trava de formula do script deixa de fora
           "sem_trava": a.get("sem_trava", []),
           # 03/10/2026, a CARTEIRA: a caixa da foto, onde a caixa da paleta se ancora (ver moldura_foto.py)
           "foto": a.get("foto"),
           # 05/10/2026, a FICHA AMALDICOADA: a caixa que espelha a CARTEIRA (o nome da tecnica), para o aviso de quem
           # escreve por cima dela dizer onde se escreve
           "da_carteira": a.get("da_carteira", []),
           # 07/10/2026, a INVOCAÇÕES: a caixa de ± da vida de cada ficha, que o onEdit aplica (redutorDaInvocacao_)
           "redutores": a.get("redutores", []),
           # 07/10/2026: as caixas que nascem com conta e sao do jogador (o devolverConta_ nao as devolve)
           "livres": a.get("livres", []),
           "familias_custom": a.get("familias_custom", []),
           "linhas_ocultas": a.get("linhas_ocultas", []),
           # 08/10/2026: as caixas de texto que esticam com o que o jogador escreve (o esticarCaixas_ do Codigo.gs)
           "esticam": a.get("esticam", []),
           "notas_contextuais": a.get("notas_contextuais"),
           # 08/10/2026, a INVOCAÇÕES: o que abrir quando o link da lista chega numa ficha recolhida
           "abrir": a.get("abrir", []),
           # A ANALISE é neutra: não herda o fundo e a fonte do tema das fichas.
           "padrao": a.get("padrao"), "fundo_base": a.get("fundo_base"),
           "paleta_fixa": a.get("paleta_fixa")}
    if a.get('horizontal'):
        out['horizontal'] = a['horizontal']
        out['gatilhos_habilidades'] = a['gatilhos_habilidades']
        out['links_paineis'] = a['links_paineis']
    if a.get("congeladas"):
        out["congeladas"] = a["congeladas"]
    return {k: v for k, v in out.items() if v}

from b47_personagem import transporte as _PCD_TRANSPORTE
_PCD_SUPLEMENTOS = _PCD_TRANSPORTE.suplementos(LAYOUT, _PERSONAGEM)
import transporte as _R53_TRANSPORTE
_R53_SUPLEMENTOS = _R53_TRANSPORTE.suplementos(LAYOUT)
emitir_gs.COMPLEMENTOS.update(_R53_TRANSPORTE.complementos(_R53_SUPLEMENTOS))
emitir_gs.SEPARADAS.update(_PCD_TRANSPORTE.separadas(_PERSONAGEM))
emitir_gs.COMPLEMENTOS.update(_PCD_TRANSPORTE.complementos(_PCD_SUPLEMENTOS))
gs, celulas, pecas = emitir_gs.escrever(
    wb, [a["nome"] for a in LAYOUT["abas"]],
    extras={a["nome"]: _extras(a) for a in LAYOUT["abas"]},
    imgs={a["nome"]: a["imagens"] for a in LAYOUT["abas"]},
    arte_dir=os.path.join(AQUI, "arte"),
    limpa=LAYOUT["_meta"].get("largura_limpa"),
    suplementos={**_PCD_SUPLEMENTOS, **_R53_SUPLEMENTOS, "Origens.gs": [("DADOS", _FP["T"]["origem_cap"][0],
                                _FP["T"]["origem_cap"][0] + _FP["T"]["origem_cap"][3] - 1),
                                  ("DADOS_CUSTOM", 19, 24),
                                  ("DADOS_CUSTOM", 285, indice_ficha._aba(LAYOUT,"DADOS_CUSTOM")["colunas"])],
                "CriacaoAnalise.gs": ("ANALISE", 1, 4, _AN_FIM_ANTES_CRIACAO+1, _AN_FIM_CRIACAO),
                **{f"PecasAnalise{i+1}.gs": ("ANALISE",1,4,first,min(first+2999,_AN_FIM_PECAS))
                   for i,first in enumerate(range(_AN_FIM_CRIACAO+1,_AN_FIM_PECAS+1,3000))},
                "PecasPainel.gs": ("CONFIGURAÇÃO",1,16,_PECAS['fim_familias']+1,_PECAS['fim']),
                "DanosPainel.gs": ("CONFIGURAÇÃO",1,16,_DANOS['inicio']-2,_DANOS['fim']),
                "EntidadesPainel.gs": ("CONFIGURAÇÃO",1,16,_ENTIDADES['inicio']-2,_ENTIDADES['fim']),
                "EntidadesAnalise.gs": ("ANALISE",1,4,_ENTIDADES['analise_inicio'],_ENTIDADES['analise_fim']),
                "ProgressaoAnalise.gs": ("ANALISE", 1, 4, _AN_FIM_ANTES_CRIACAO-len(custom_progressao.exporta(_PROG))+1, _AN_FIM_ANTES_CRIACAO),
                "CriacaoPainel.gs": [("CONFIGURAÇÃO", 1, 7, 133, 164),
                                      ("CONFIGURAÇÃO", 1, 16, _CRIACAO['fim_progressao']+1, _CRIACAO['fim'])],
                "ProgressaoPainel.gs": [("CONFIGURAÇÃO",1,16,733,_CRIACAO['fim_progressao']),
                                        ("FICHA",1,50,410,indice_ficha._aba(LAYOUT,'FICHA')['linhas'])],
                "AnaliseFontes.gs": ("ANALISE", 3, 4),
                "Pessoal.gs": ("FICHA PESSOAL", 1, 72)})
editor_r53.escrever(_R53, os.path.join(AQUI, "..", "apps-script", "EditorR53.gs"))
print(f"script escrito: {gs}")
print(f"  {celulas} células, {pecas} peças de arte embutidas")
# 05/10/2026: o texto das habilidades de Caminho e de Trilha, num script à parte (ver habilidades.py)
_hab_gs = os.path.join(os.path.dirname(AQUI), "apps-script", "Habilidades.gs")
_n, _t = habilidades.escreve_gs(_hab_gs)
print(f"script escrito: {_hab_gs}\n  {_n} habilidades, {_t // 1024} KB")
