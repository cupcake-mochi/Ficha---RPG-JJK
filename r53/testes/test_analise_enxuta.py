"""A ANALISE enxuta (1.1 do pente final, 28/11/2026): as linhas em branco saem sem nenhuma linha andar."""
import copy
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT/'ficha-v01')]
import analise_enxuta as E


def layout(*linhas):
    cel = [["A1", "chave", 0], ["B1", "valor", 0], ["C1", "célula", 0], ["D1", "parte", 0]]
    for i, (k, v, c, p) in enumerate(linhas, start=2):
        cel += [[f"A{i}", k, 0], [f"B{i}", v, 0], [f"C{i}", c, 0], [f"D{i}", p, 0]]
    return {"abas": [{"nome": "ANALISE", "linhas": len(linhas) + 1, "celulas": cel}]}


def mapa(lay):
    return {c[0]: c[1] for c in lay["abas"][0]["celulas"]}


BASE = [("formato.versao", 12, "", "cabeçalho"),
        ("nome", '=FICHA!$AB$2&""', "FICHA!AB2", "entrada"),
        ("custom.melhoria.1.nome", "", "", "entrada"),
        ("custom.melhoria.1.peso", "", "", "entrada"),
        ("custom.familia.1.nome", "", "", "entrada"),          # em branco, mas fora da lista: fica
        ("custom.tipo_entidade.1.nome", '=X&""', "CONFIGURAÇÃO!C2", "entrada"),
        ("custom.tipo_entidade.1.base", "", "", "entrada"),
        ("r53.feitico.1.classe", "", "", "entrada"),
        ("r53.montagem.esquema", "v1", "", "cabeçalho"),      # cabeçalho R53: fica
        ("origem.pratica_cotidiana.vagas", '=Y&""', "DADOS_CUSTOM!A1", "resultado")]


class AnaliseEnxuta(unittest.TestCase):
    def test_tira_so_as_omitiveis_e_nada_anda(self):
        lay = layout(*BASE)
        antes = mapa(lay)
        r = E.aplica(lay)
        depois = mapa(lay)
        self.assertEqual(r, {"vazias": 4, "marca": 4, "linhas": 11})
        self.assertEqual(lay["abas"][0]["linhas"], 11)
        # a marca na primeira linha tirada; as outras tiradas ficam sem célula nenhuma
        self.assertEqual((depois["A4"], depois["B4"], depois["D4"]), ("formato.enxuta", "Sim", "cabeçalho"))
        for r_ in (5, 8, 9):
            self.assertFalse([k for k in depois if k[1:] == str(r_)], r_)
        # as que ficam, no mesmo endereço e com o mesmo conteúdo
        tiradas = {4, 5, 8, 9}
        for coord, v in antes.items():
            if int(coord[1:]) not in tiradas:
                self.assertEqual(depois[coord], v, coord)

    def test_omitivel_com_valor_para_a_montagem(self):
        lay = layout(*BASE, ("r53.feitico.2.classe", '=DADOS_AM!A1', "DADOS_AM!A1", "entrada"))
        with self.assertRaises(SystemExit):
            E.aplica(lay)

    def test_a_ultima_linha_nao_fica_vazia(self):
        lay = layout(*BASE[:-1])   # sem a linha da Prática no fim: a última vira a r53.montagem.esquema
        lay2 = layout(*BASE[:-2])  # a última é a r53.feitico.1.classe, omitível
        E.aplica(lay)
        with self.assertRaises(SystemExit):
            E.aplica(lay2)

    def test_nao_aplica_duas_vezes(self):
        lay = layout(*BASE)
        E.aplica(lay)
        with self.assertRaises(SystemExit):
            E.aplica(copy.deepcopy(lay))

    def test_a_lista_e_a_do_bot(self):
        # o bot (RPG---BOT, Closure/src/closure_bot/ficha_esquema.py, OMITIVEIS) repõe exatamente estas chaves
        for k in ("r53.entidade.1.esp.1.versao.1", "r53.classe0.6.dano", "r53.maxima.funcao", "custom.forma.10.nome",
                  "aviso.custom.restricao.30", "custom.talento_entidade.20.requisitos", "custom.tipo_entidade.10.definicao"):
            self.assertTrue(E.OMITIVEIS.fullmatch(k), k)
        for k in ("r53.montagem.esquema", "r53.versao.campos", "r53.entrada.campos", "custom.tipo_entidade.1.nome",
                  "custom.talento_entidade.1.efeito", "aviso.custom.familia.1", "custom.familia.1.nome"):
            self.assertFalse(E.OMITIVEIS.fullmatch(k), k)


if __name__ == "__main__":
    unittest.main()
