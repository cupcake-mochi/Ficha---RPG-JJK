/**
 * Projeto M · o que roda DEPOIS da ficha estar montada.
 *
 * O Ficha.gs constrói a planilha. Este arquivo cuida do que depende de ela já
 * existir: cor de estado, notas de regra, proteção de fórmula, e o gatilho que
 * faz a caixinha de ± funcionar.
 *
 * Nenhum endereço de célula está escrito aqui. Tudo sai do índice que a
 * própria ficha publica na aba DADOS, então o layout pode mudar sem quebrar
 * este arquivo.
 */

var IDX_COL_CAMPO = 53;   // BA
var IDX_COL_CEL   = 54;   // BB

function indice() {
  var dados = SpreadsheetApp.getActive().getSheetByName('DADOS');
  var vals = dados.getRange(1, IDX_COL_CAMPO, dados.getLastRow(), 2).getValues();
  var m = {};
  vals.forEach(function (l) { if (l[0] && l[1]) m[l[0]] = String(l[1]); });
  return m;
}

function cel_(idx, chave) {
  return idx[chave] ? idx[chave].replace(/\$/g, '') : null;
}

/**
 * A decisão A5: osso cheio, âmbar abaixo da metade, vermelho abaixo de um
 * quarto. Os hex estão repetidos aqui porque o Apps Script não lê o
 * repositório — se eles mudarem lá, o conferir-decisoes.py acende.
 *
 * 19/09/2026, pedido do Mizuki testando no Sheets, depois da Bateria de Cores: o vermelho e o
 * âmbar são cores FIXAS, de propósito — a decisão A5 não muda aviso de estado por tema, senão
 * "vida caindo" deixava de ter uma cor só. Mas só trocar a FONTE pra um vermelho fixo, em cima de
 * um FUNDO que muda de tema pra tema, dava exatamente o problema que ele apontou: nalgumas
 * paletas claras/rosadas o vermelho da fonte quase se perde dentro do fundo, porque ninguém
 * garantia contraste entre os dois. Pro vermelho (o tier mais grave, "passou da conta"), o
 * conserto força FUNDO E FONTE junto — vermelho sólido com fonte branca —, pra não depender do
 * tema por trás pra ficar legível. O âmbar continua só na fonte, porque é aviso mais brando.
 */
function corDeEstado_(ss, idx) {
  var ficha = ss.getSheetByName('FICHA');
  var regras = [];
  ['vida', 'energia', 'integridade'].forEach(function (r) {
    var atual = idx[r], max = idx[r + '_max'];
    if (!atual || !max) return;
    var alvo = ficha.getRange(cel_(idx, r));
    // 08/10/2026, do pente-fino no Sheets: depois de trocar de Caminho a vida ficou em 25 de 23, "sem aviso de
    // excesso". O atual é do jogador (a caixa de ± escreve nele), e não desce sozinho quando o máximo desce; a caixa
    // fica vermelha enquanto ele passar do máximo. Vem antes das outras duas regras, que são do atual baixo.
    regras.push(SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND(N(' + max + ')>0,N(' + atual + ')>N(' + max + '))')
      .setBackground('#C2334D').setFontColor('#FFFFFF').setRanges([alvo]).build());
    var formula25 = '=AND(N(' + max + ')>0,' + atual + '/' + max + '<=0.25)';
    var formula50 = '=AND(N(' + max + ')>0,' + atual + '/' + max + '<=0.5)';
    regras.push(SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied(formula25)
      .setBackground('#C2334D').setFontColor('#FFFFFF').setRanges([alvo]).build());
    regras.push(SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied(formula50)
      .setFontColor('#D89B3A').setRanges([alvo]).build());
    // 14/11/2026: a caixa de ± com número ainda não foi aplicada; se ficar assim, a edição se perdeu (a nota explica)
    var delta = cel_(idx, r + '_delta');
    if (delta) regras.push(SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=' + delta + '<>""')
      .setBackground('#D89B3A').setFontColor('#FFFFFF').setRanges([ficha.getRange(delta)]).build());
  });
  // 17/09/2026: as caixas de X de Y ficam vermelhas quando a conta avisa que passou. O texto do aviso
  // sai da fórmula da própria caixa, e estes trechos são os que ela escreve.
  // 02/10/2026: as aptidões disponíveis e as Passivas do Leque saíram com a seção 8, e o aviso delas mora na FICHA AMALDIÇOADA
  var avisos = ['pontos disponíveis', 'pontos de corpo', 'marcos escolhidos', 'perícias disponíveis',
                'ofícios disponíveis', 'testes disponíveis']
    .map(function (k) { return cel_(idx, k); })
    .filter(function (c) { return c; })
    .map(function (c) { return ficha.getRange(c); });
  if (avisos.length) {
    [' a mais', 'passou de', 'só no nível', 'nenhum acima'].forEach(function (trecho) {
      regras.push(SpreadsheetApp.newConditionalFormatRule()
        .whenTextContains(trecho)
        .setBackground('#C2334D').setFontColor('#FFFFFF').setRanges(avisos).build());
    });
  }
  // 02/10/2026: as regras que o gerador declara na FICHA (o riscado das Habilidades acima do nível) entram junto, porque
  // esta função troca todas as regras da aba
  var spec = ABAS.filter(function (a) { return a.nome === 'FICHA'; })[0];
  ((spec && spec.condicional) || []).forEach(function (c) { regras.push(regraDeCor_(ficha, c)); });
  ficha.setConditionalFormatRules(regras);
  return regras.length + ' regra(s)';
}

/**
 * A nota mora no título da caixa, e não no número. 17/09/2026, pedido do Mizuki: as notas do Marco
 * Escolhido estavam no valor, e as outras no título. O título é a célula de cima quando ela é texto
 * digitado. A caixa que escreve o próprio cabeçalho em fórmula, como a de Feitiços, fica com a nota.
 *
 * A decisão mora no tituloOuCaixa_, sem planilha em volta, e o regressao-delta.js roda ela no node.
 */
function tituloOuCaixa_(acima) {
  if (!acima || acima.formula) return 'caixa';
  return (typeof acima.valor === 'string' && acima.valor.trim()) ? 'título' : 'caixa';
}

/** O número da coluna em letras, e a célula em A1. Sem planilha em volta. */
function letrasDaColuna_(c) {
  var t = '';
  while (c > 0) { var r = (c - 1) % 26; t = String.fromCharCode(65 + r) + t; c = Math.floor((c - 1) / 26); }
  return t;
}
function a1_(linha, coluna) { return letrasDaColuna_(coluna) + linha; }

/**
 * Onde mora a nota de uma caixa: no título, que é a célula de cima (o canto da mesclagem dela), quando ele é texto
 * digitado; senão na própria caixa. Sem planilha em volta: recebe as matrizes de valor e de fórmula da aba, lidas
 * numa vez só, e as mesclagens que o gerador mediu. Devolve [linha, coluna].
 *
 * Até 01/10/2026 a decisão lia a planilha célula a célula (a mesclagem, a fórmula e o valor da célula de cima), e
 * com quase cinquenta notas isso eram umas duzentas idas ao servidor no meio do construir().
 */
function alvoDaNota_(a1, valores, formulas, mescladas) {
  var f = limitesA1_(a1), l = f.l1, c = f.c1;
  if (l === 1) return [l, c];
  var la = l - 1, ca = c;
  for (var i = 0; i < mescladas.length; i++) {
    var m = mescladas[i];
    if (m[0] <= la && la <= m[2] && m[1] <= ca && ca <= m[3]) { la = m[0]; ca = m[1]; break; }
  }
  var acima = { formula: (formulas[la - 1] || [])[ca - 1] || '', valor: (valores[la - 1] || [])[ca - 1] };
  return tituloOuCaixa_(acima) === 'título' ? [la, ca] : [l, c];
}

/** A regra aparece ao passar o mouse, sem gastar pixel na tela. */
function notasDeRegra_(ss, idx) {
  var ficha = ss.getSheetByName('FICHA');
  var notas = {
    'defesa': 'Defesa = 10 + Destreza + proteção. Com uniforme ou escudo no EQUIPAMENTO, a Destreza ' +
              'para no teto dele. O Buff/Debuff do lado soma por cima.',
    'proteção': 'Traje e Revestimento DESLIGAM a proteção do cobrir-se e entregam a ' +
                'deles no lugar. Escudo soma por cima de qualquer uma das duas.',
    'iniciativa': 'Iniciativa = d20 + Destreza. Quem tirar mais age primeiro. O Buff/Debuff do lado ' +
                  'soma por cima.',
    'maestria': 'Vira 2 no nível 10, 3 no 18, 4 no 26. Não é "a cada oito níveis".',
    'cd de feitiço': 'CD de feitiço = 8 + atributo da técnica + Maestria. ' +
                     'O atributo é o que você escolhe em ATRIBUTO DE CONJURAÇÃO.',
    'conjuração': 'Ataque de conjuração = d20 + o atributo da sua técnica + maestria. O atributo é o ' +
                  'que você escolhe em ATRIBUTO DE CONJURAÇÃO.',
    'corpo a corpo': 'Ataque corpo a corpo = d20 + Força + maestria. A ficha usa o atributo de ' +
                     'ATRIBUTO DE ATAQUE - CORPO A CORPO: troque só se uma regra mandar. Com uma arma empunhada sem a ' +
                     'Força que ela pede, o ataque com ela é com desvantagem: a FICHA PESSOAL diz qual.',
    'à distância': 'Ataque à distância = d20 + Destreza + maestria. A ficha usa o atributo de ' +
                   'ATRIBUTO DE ATAQUE - À DISTÂNCIA: troque só se uma regra mandar. Com uma arma empunhada sem a ' +
                     'Força que ela pede, o ataque com ela é com desvantagem: a FICHA PESSOAL diz qual.',
    'deslocamento': 'O seu deslocamento base é 9 metros, e você corta esse total em quantos pedaços ' +
                    'quiser dentro do turno. O Buff/Debuff do lado soma em metros. Cai pela metade, uma vez só, com ' +
                    'uma arma, um uniforme ou um escudo usado sem a Força ou com a carga acima do limite; fica em até ' +
                    '4,5 m do degrau 2 de Exaustão em diante; e vai a zero com a carga acima do dobro do limite: a ' +
                    'FICHA PESSOAL diz qual.',
    // 09/10/2026 (B43): o descanso
    'descanso': 'Escolha o tipo e a ficha aplica: o curto devolve PE (25% do máximo em lugar propício; fora dele, 25%, ' +
                '15%, 5% ou nada, pelo degrau de Exaustão); o longo devolve vida, PE e Integridade e desmarca as Sequelas ' +
                '(em lugar propício, tudo ao máximo e a Exaustão sai; fora, vida e PE vão à metade, se estiverem ' +
                'abaixo, e a Exaustão fica). Com Corpo Exaurido, o longo soma 25% dos PV máximos em lugar propício ' +
                '(mínimo 1), e fora dele não recupera PV. Recuperação Abundante dá 40% de PE no curto propício, ' +
                'respeitando impedimentos específicos. Confirme os cuidados com o mestre. O menu volta ao convite.',
    // 14/10/2026 (B46): no livro R50, Insistir deixou de custar vida máxima, e a ressalva do máximo perdido saiu
    'último descanso': 'O que o último descanso mudou, para conferir ou desfazer à mão. A ficha não mexe na vida ' +
                       'temporária, nos usos por dia e nas condições.',
    // 08/10/2026 (B41): o estado do personagem, embaixo das barras
    // 14/10/2026 (B46): as Sequelas viraram três caixinhas de marcar ("tipo dnd ... mas so pras sequelas"); a nota
    // vai em cada uma
    'sequela 1': 'Marque uma caixinha por queda: sair do Morrendo deixa uma Sequela. Ela não penaliza testes: encurta ' +
                 'o prazo da próxima queda, conforme CONFIGURAÇÃO (no livro: 3, 2 e 1 rodada). O descanso longo ' +
                 'desmarca todas, depois da recuperação; cura comum não as remove.',
    'sequela 2': 'A segunda Sequela reduz em mais uma rodada o prazo definido na CONFIGURAÇÃO.',
    'sequela 3': 'A terceira Sequela também reduz o prazo da próxima queda. O descanso longo remove as caixas e as Sequelas extras.',
    // 14/10/2026 (B46): o Morrendo, do livro R50 e R51 (Dano e recuperação, Vida a zero)
    'morrendo aguentar': 'Se a vida chegar a 0, você entra em Morrendo e escolhe. Aguentar: fica Inconsciente e espera ' +
                         'socorro. A vida fica em 0 enquanto a cura recebida se acumula; ao chegar a este número, toda a ' +
                         'cura recebida vira vida e você sai com uma Sequela. É 1/4 da vida máxima, para cima, sem teto.',
    'morrendo insistir 1': 'Insistir: você continua consciente e age, com a vida em 0, e não perde vida máxima nem ação. ' +
                           'Na primeira vez da cena, a cura que você precisa receber é 1/3 da vida máxima, para cima, até ' +
                           '15 × a sua maior Classe. Pode passar a Aguentar sem ação, e não volta a Insistir na mesma queda.',
    'morrendo insistir 2': 'Da segunda vez que Insistir na mesma cena em diante: 1/2 da vida máxima, para cima, até 15 × a ' +
                           'sua maior Classe. Na cena seguinte a contagem volta à primeira vez.',
    'morrendo prazo': 'As rodadas que você tem para receber essa cura antes de ficar Derrotado: 3, menos 1 por Sequela ' +
                      'marcada. Cada dano sofrido no chão tira mais 1 rodada, sem apagar a cura já recebida. Estabilizar ' +
                      '(Medicina CD 14, Ação Padrão, a até 1,5 m) para o tempo, sem curar.',
    // 14/10/2026 (B46): o espelho da Origem, no lugar dos dois Legados
    'marcante': 'Vem da FICHA PESSOAL: a marcante da Origem é escolhida no dossiê de lá, e o texto dela fica lá e no ' +
                'painel à direita desta aba (abra pelo + em cima da coluna da margem).',
    'menor 1': 'Vem da FICHA PESSOAL: as duas menores são escolhidas no dossiê de lá. O texto está lá e no painel à direita.',
    'menor 2': 'Vem da FICHA PESSOAL: as duas menores são escolhidas no dossiê de lá. O texto está lá e no painel à direita.',
    'exaustão': 'Da quarta luta do dia em diante, cada luta acrescenta um degrau, até 3. Os efeitos somam. O descanso ' +
                'longo em ambiente propício remove tudo; fora dele, ela fica. No descanso curto fora de ambiente ' +
                'propício o PE volta menos: 25%, 15%, 5% e nada, do degrau 0 ao 3.',
    'resistências': 'Os tipos de dano de que você recebe metade, e de onde vêm (o Alicerce do Bastião, uma capacidade da Origem, ' +
                    'uma capacidade). Metades de fontes equivalentes não se multiplicam.',
    'imunidades': 'As condições e os tipos de dano que não o afetam, e de onde vêm (o Corpo Amaldiçoado é imune a ' +
                  'Envenenado, por exemplo).',
    'vida_temp': 'Vida temporária não acumula: fica a maior, com teto de metade ' +
                 'da vida máxima, para baixo e no mínimo 1. Some no fim da cena, e é gasta antes da vida ' +
                 'normal — a caixinha de ± desconta daqui primeiro e só o que ' +
                 'sobrar desce na vida. Dano com Rasga Escudo ignora isto: ' +
                 'edite a vida na mão.',
    'energia_temp': 'Energia temporária não acumula: fica a maior, com teto de ' +
                    'metade do PE máximo, para baixo e no mínimo 1 (o Embalo e o Refluxo dão energia ' +
                    'temporária). Some no fim da cena, e a caixinha de ± queima daqui antes do seu PE.',
    'integridade_temp': 'Nenhuma regra do manual concede integridade temporária. ' +
                        'Se algo conceder, vale a regra das outras duas: não acumula, ' +
                        'e o teto é metade da Integridade máxima.',
    'equipamento': 'Vem da FICHA PESSOAL: o que você veste e o escudo da mão secundária. Troque lá. ' +
                   'Vazio = nem uniforme nem escudo, e vale a proteção do cobrir-se. Todo ' +
                   'feiticeiro registrado recebe o Traje 1 na matrícula. Com dois tetos ' +
                   'de Destreza, vale o menor.',
    'refino escolhido': 'Quantas vezes você escolheu Refino num marco. Cada escolha ' +
                        'dá +1 além do +1 de graça do marco. Conta no máximo uma por ' +
                        'marco que você já passou, e o refino para em 10.',
    'marco corpo': 'Quantas vezes você escolheu Corpo num marco. Cada uma dá +1 ponto de atributo, e ' +
                   '+1 perícia ou ofício treinado. Do nível 10 em diante, pode especializar um que já ' +
                   'treina no lugar. Marque em Pontos de Marco de Corpo em qual atributo o ponto foi.',
    'marco leque': 'Quantas vezes você escolheu Leque num marco. Cada uma dá um feitiço a mais e um ' +
                   'Talento, sem pagar espaços. Anote o Talento nos Talentos do Leque, na FICHA AMALDIÇOADA.',
    'marcos escolhidos': 'Os marcos caem nos níveis 6, 10, 14, 18, 22, 26 e 30. Em cada um, ' +
                         'escolha Refino, Corpo ou Leque, e marque embaixo quantas vezes escolheu cada.',
    'buff de defesa': 'Soma na Defesa o que nenhuma outra caixa cobre, como a Couraça (+1 ' +
                      'vestindo uniforme) ou um efeito que dura. Número negativo reduz.',
    'pontos disponíveis': 'Quantos pontos de atributo faltam distribuir nas caixas pequenas, ' +
                          'de quantos você tem: 9 da criação, e +1 por marco que já passou. ' +
                          'Avisa se passou, se um atributo passou de 6, ou se algum passou ' +
                          'de 3 antes do primeiro marco.',
    'pontos de corpo': 'Cada escolha de Corpo no Marco Escolhido é um ponto de Corpo: ' +
                       'marque embaixo em qual atributo ele foi. Ele soma no número grande.',
    'perícias disponíveis': 'Na criação: 9 perícias e 2 ofícios, ou 10 perícias e nenhum ofício. ' +
                            'Cada marco de Corpo dá +1 perícia ou ofício, ou uma especialização ' +
                            'do nível 10 em diante. A ficha deduz para qual lista ele foi; se ' +
                            'passar nas duas, as duas caixas avisam. Guia, Emanador e Evocador podem ' +
                            'trocar 2 perícias por treino numa arma, até duas vezes: é a caixa de ' +
                            'Treinamento em Armas que desconta.',
    'ofícios disponíveis': 'Na criação: 2 ofícios, ou nenhum trocando os dois por mais uma perícia. ' +
                           'Cada marco de Corpo dá +1 perícia ou ofício, e a ficha deduz para ' +
                           'qual lista ele foi.',
    'testes disponíveis': 'Dois treinados: um do Caminho e um da Origem, os dois à sua escolha.',
    'escolhas de perícia': 'O que ainda falta marcar: as perícias e os ofícios da criação, e as ' +
                           'escolhas dos marcos de Corpo (+1 perícia, +1 ofício, ou uma especialização ' +
                           'do nível 10 em diante). A ficha começa contando 9 perícias e 2 ofícios, e só ' +
                           'passa para 10 e nenhum quando você marca a décima perícia.',
    'caminho': 'Ao escolher o Caminho, as duas perícias fixas dele são marcadas sozinhas. ' +
               'Ofício e Teste de Resistência são à sua escolha. Se a Trilha escolhida não for ' +
               'do Caminho novo, ela volta para Escolha sua Trilha.',
    'trilha': 'O menu mostra só as Trilhas do Caminho escolhido. O Batedor entra uma vez por rota. Escolher o ' +
              'Caminho e a Trilha escreve as cartas de Habilidades, na seção 7.',
    'treinado em armas': 'Automático pelo Caminho, sem escolha: Bastião, Vanguarda e Incursor treinam as ' +
                         'treze categorias; Guia, Emanador e Evocador treinam só Arma de Fogo e Balestra.',
    'nivel': 'Editável a qualquer hora, sem aviso. Anotar uma missão na FICHA PESSOAL sobe o nível ' +
             'sozinho, pela curva do capítulo Progressão, no máximo um nível por missão (o XP que sobra fica ' +
             'guardado para a próxima), até o 20: dali em diante o livro pede um feito, e ' +
             'quem sobe é você. As missões nunca descem o nível (o XP digitado na caixa de XP leva o nível junto, ' +
             'para cima ou para baixo), e quem não usa XP sobe aqui na mão. Escrever o ' +
             'nível acerta o XP: subindo, ele vai para o começo do nível novo; descendo, guarda a mesma parte do ' +
             'caminho até o próximo nível.',
    'xp': 'A soma das missões anotadas na FICHA PESSOAL, no painel depois da coluna AU, mais o acerto de ' +
         'quando o nível ou o XP foi escrito na mão. O nível ao lado sobe sozinho pela curva do capítulo ' +
         'Progressão. Para trocar o XP inteiro, digite o número novo em cima desta caixa: ele vira o XP total, ' +
         'o nível acompanha (até o 20; dali em diante o livro pede um feito) e a conta volta para a caixa. As ' +
         'missões que já estavam no painel ficam congeladas, como mostra a nota da caixa delas: mudar ou apagar ' +
         'uma delas não mexe mais no XP, e uma missão nova escrita por cima de uma linha congelada também não ' +
         'conta. Anote as novas numa linha vazia: elas somam por cima. Apagar esta caixa só devolve a conta.',
    'trocou por arma': 'Só vale pra Guia, Emanador e Evocador. Cada troca é 2 das 5 perícias ' +
                       'livres do Caminho por treino numa arma específica — não a categoria, não ' +
                       'o tipo, uma arma da lista. Pode repetir até 2 vezes.',
    'grupo de arma da trilha': 'Duas Trilhas dão treino numa categoria de arma à escolha, no nível 2: ' +
                               'Condutor Armado (Emanador, Arma Condutora, com acerto e dano por Inteligência ' +
                               'ou Essência) e Parceria (Evocador, Treino de Combate). Qual categoria é você quem escreve.'
  };
  var buff = 'Soma no número do lado o que nenhuma outra caixa cobre, como um efeito que dura. ' +
             'Número negativo reduz.';
  ['iniciativa', 'cd de feitiço', 'conjuração', 'corpo a corpo', 'à distância'].forEach(function (k) {
    notas['buff de ' + k] = buff;
  });
  // 08/10/2026 (B42): a Proteção e os três máximos
  notas['buff de proteção'] = 'Soma na Proteção o que nenhuma outra caixa cobre. A Defesa soma a Proteção, e sobe junto. ' +
                              'Número negativo reduz.';
  ['vida', 'energia', 'integridade'].forEach(function (k) {
    notas['buff de ' + k] = 'Soma no máximo o que a conta do livro não cobre: a Lapidação, uma habilidade de técnica, um ' +
                            'efeito que dura. Número negativo reduz. Se várias ' +
                            'coisas somam, escreva a conta, como =5+10-3. O atual não muda sozinho: se ficar acima do ' +
                            'máximo, a caixa dele fica vermelha.';
  });
  notas['buff de deslocamento'] = 'Soma no deslocamento, em metros, o que nenhuma outra caixa cobre. ' +
                                  'Número negativo reduz.';
  // 14/11/2026, pedido do Mizuki ("Sim, faz o aviso"): o Google às vezes descarta uma edição numa rajada, e o número
  // fica parado na caixa sem ser aplicado. A caixa de ± com número fica âmbar (corDeEstado_), e a nota explica.
  ['vida', 'energia', 'integridade'].forEach(function (k) {
    notas[k + '_delta'] = 'Escreva −9 ou +5 e aperte Enter: a ficha aplica no atual e limpa a caixa. A perda gasta o ' +
                         'temporário primeiro.' +
                         ' Enquanto o número está aqui, a caixa fica âmbar: ainda não foi aplicado. Se continuar depois de um minuto, ele se perdeu (o Google às vezes descarta edições rápidas em sequência): confira o atual e digite de novo.';
  });
  var n = 0;
  // A aba é lida uma vez (valor, fórmula e nota), as notas são postas na matriz e a matriz volta numa gravação só.
  var lido = ficha.getDataRange(), valores = lido.getValues(), formulas = lido.getFormulas(), postas = lido.getNotes();
  var spec = ABAS.filter(function (a) { return a.nome === 'FICHA'; })[0];
  var mescladas = spec ? spec.merges : [];
  Object.keys(notas).forEach(function (k) {
    var c = cel_(idx, k);
    if (!c) return;
    var caixa = limitesA1_(c), alvo = alvoDaNota_(c, valores, formulas, mescladas);
    if (!postas[alvo[0] - 1] || postas[alvo[0] - 1][alvo[1] - 1] === undefined) return;   // fora do que a aba tem
    // a ficha que já tinha a nota no número não fica com duas
    if ((alvo[0] !== caixa.l1 || alvo[1] !== caixa.c1) && postas[caixa.l1 - 1]) postas[caixa.l1 - 1][caixa.c1 - 1] = '';
    postas[alvo[0] - 1][alvo[1] - 1] = notas[k];
    n++;
  });
  lido.setNotes(postas);
  // a CARTEIRA não publica índice: a nota vai no rótulo, achado pelo texto
  var carteira = ss.getSheetByName('CARTEIRA');
  var rotulos = {
    'PORTADOR': 'O nome do personagem. A FICHA puxa o nome daqui.',
    'SERVIDOR USADO': 'O servidor onde esta ficha é usada.',
    'REGISTRADO POR': 'O seu nick, o do jogador.'
  };
  if (carteira) {
    carteira.getDataRange().getValues().forEach(function (linha, i) {
      linha.forEach(function (v, j) {
        var nota = rotulos[String(v).trim()];
        if (nota) { carteira.getRange(i + 1, j + 1).setNote(nota); n++; }
      });
    });
  }
  return n + ' nota(s)';
}

/**
 * As caixas da FICHA que nascem com conta e são do jogador: a vida, a energia e a integridade de agora (decisão A4).
 * Quem escreve por cima delas fica com o que escreveu; toda outra conta volta (devolverConta_).
 *
 * 07/10/2026: AS TRAVAS DE AVISO SAÍRAM. Até aqui toda fórmula da FICHA, da CARTEIRA e da FICHA PESSOAL nascia com
 * uma trava que só avisava ("você está tentando editar...") e deixava escrever, e a conta sumia. O Mizuki escreveu por
 * cima de uma perícia e pediu que a ficha impedisse ("Esses de codigo ideal só impedir de poder modificar"). O Sheets
 * não impede o dono da planilha, e cada jogador é dono da cópia dele; o que a ficha faz desde então é devolver a conta
 * na hora, em toda aba. Ele testou no Sheets ("Passou nas três abas, com aviso no canto. Nenhuma ficou em #ERROR!"), e
 * a trava virou um segundo aviso para a mesma coisa. Era também a etapa mais lenta da montagem: 81, 83 e 148 s nas
 * três medidas dele.
 */
var LIVRES_DA_TRAVA = ['vida', 'energia', 'integridade', 'nivel'];

/**
 * O Spreadsheet Service falha de vez em quando no meio de um construir() longo -- "Service
 * Spreadsheet failed", erro transitório do Google por causa da fila de operações, não do código.
 * 17/09/2026, achado do Mizuki: quebrou bem na etapa das travas, que era a mais pesada. Tenta de novo com uma pausa
 * curta antes de desistir.
 */
function _comRetentativa_(fn, tentativas) {
  tentativas = tentativas || 4;
  for (var i = 0; i < tentativas; i++) {
    try {
      return fn();
    } catch (e) {
      if (i === tentativas - 1) throw e;
      Utilities.sleep(500 * (i + 1));
    }
  }
}

/**
 * Tira as travas de fórmula de uma ficha montada antes de 07/10/2026 (as que este script criava, pela descrição
 * "fórmula · ..."). Numa ficha montada do zero não há nenhuma, e a etapa custa uma ida ao servidor por aba. Trava
 * que o jogador ou o mestre criou por conta própria fica.
 */
function tirarTravasDeFormula_(ss) {
  var n = 0;
  ss.getSheets().forEach(function (aba) {
    _comRetentativa_(function () {
      aba.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) {
        if (String(p.getDescription()).indexOf('fórmula · ') === 0) { p.remove(); n++; }
      });
    });
  });
  return n ? n + ' trava(s) de antes retirada(s)' : 'nenhuma, e a conta volta pelo onEdit';
}

// =====================================================================
// GATILHO SIMPLES · roda sozinho, inclusive na cópia de cada jogador,
// e não pede autorização de ninguém.
// =====================================================================
// B47 C+D: notas contextuais de tipo, preservando a nota manual.
function hashNotaContextual_(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(texto), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function comporNotaContextual_(atual, estado, texto) {
  atual = String(atual || ''); texto = String(texto || '');
  var base = atual;
  if (estado && typeof estado.tamanhoBase === 'number' && estado.tamanhoBase >= 0 &&
      estado.tamanhoBase <= atual.length && estado.hash === hashNotaContextual_(atual)) {
    base = atual.slice(0, estado.tamanhoBase);
  }
  if (texto) {
    // 17/10/2026: numa cópia as propriedades não vêm, e a primeira abertura somava a ajuda de novo à que já estava
    // na nota (as doze ajudas saíam dobradas, e o estado gravado depois disso tomava a primeira por nota do jogador).
    // A ajuda atual no fim da base é repetição, não texto do jogador: tirar conserta também a cópia que já dobrou.
    while (base === texto || base.slice(-(texto.length + 2)) === '\n\n' + texto) {
      base = base === texto ? '' : base.slice(0, base.length - texto.length - 2);
    }
  }
  // A ajuda é uma prévia; o cadastro conserva o texto completo. Nunca cortar
  // a nota manual para acomodar o complemento calculado.
  var disponivel = Math.max(0, Math.min(12000, 45000 - base.length - 2));
  if (texto.length > disponivel) texto = disponivel > 80 ?
    texto.slice(0, disponivel - 40) + '\n\nTexto completo em CONFIGURAÇÃO.' : '';
  var nota = base + (texto ? (base ? '\n\n' : '') + texto : '');
  return {nota:nota, estado:texto ? {hash:hashNotaContextual_(nota), tamanhoBase:base.length} : null};
}
function notasDosTipos_(e) {
  var spec = ABAS.filter(function (a) { return a.nome === ABA_INVOCACOES_; })[0];
  var plano = spec && spec.notas_contextuais;
  if (!plano) return 0;
  var todos = !e || (e.range.getSheet().getName() === 'CONFIGURAÇÃO' &&
    plano.gatilhos.some(function (a1) { return tocaFaixa_(e.range, a1); }));
  var alvos = plano.destinos.map(function (a1, i) { return {a1:a1, i:i}; }).filter(function (g) {
    return todos || (e.range.getSheet().getName() === ABA_INVOCACOES_ && tocaFaixa_(e.range, g.a1));
  });
  if (!alvos.length) return 0;
  var ss = SpreadsheetApp.getActive(), origem = ss.getSheetByName(plano.fonte), aba = ss.getSheetByName(ABA_INVOCACOES_);
  if (!origem || !aba) return 0;
  // Na abertura não há edição pendente. Forçar o recálculo aqui fazia o
  // evento esperar a ficha inteira antes de consultar as doze ajudas.
  if (e) SpreadsheetApp.flush();
  var textos = origem.getRange(plano.primeira, plano.coluna, plano.destinos.length, 1).getDisplayValues();
  var props = PropertiesService.getDocumentProperties(), estados = props.getProperties();
  var colunas = {};
  alvos.forEach(function (g) {
    var m = /^([A-Z]+)(\d+)$/.exec(g.a1), c = m[1], l = +m[2];
    if (!colunas[c]) colunas[c] = {primeira:l, ultima:l};
    colunas[c].primeira = Math.min(colunas[c].primeira, l);
    colunas[c].ultima = Math.max(colunas[c].ultima, l);
  });
  Object.keys(colunas).forEach(function (c) {
    var grupo = colunas[c];
    grupo.notas = aba.getRange(c + grupo.primeira + ':' + c + grupo.ultima).getNotes();
  });
  // Ler antes de escrever permite ao serviço agrupar as operações.
  var mudancas = alvos.map(function (g) {
    var range = aba.getRange(g.a1), chave = 'b47_tipo_nota_' + aba.getSheetId() + '_' + g.a1;
    var estado = null; try { estado = JSON.parse(estados[chave] || 'null'); } catch (err) {}
    var m = /^([A-Z]+)(\d+)$/.exec(g.a1), grupo = colunas[m[1]];
    var atual = grupo.notas[+m[2] - grupo.primeira][0] || '', novo = comporNotaContextual_(atual, estado, textos[g.i][0]);
    return {range:range, chave:chave, atual:atual, novo:novo};
  });
  var n = 0, guardar = {}, retirar = [];
  mudancas.forEach(function (g) {
    if (g.atual !== g.novo.nota) { g.range.setNote(g.novo.nota); n++; }
    if (g.novo.estado) {
      var value = JSON.stringify(g.novo.estado);
      if (estados[g.chave] !== value) guardar[g.chave] = value;
    } else if (estados[g.chave]) retirar.push(g.chave);
  });
  if (Object.keys(guardar).length) props.setProperties(guardar);
  retirar.forEach(function (key) { props.deleteProperty(key); });
  return n;
}
// FIM DAS NOTAS CONTEXTUAIS B47
function onEdit(e) {
  var inicio = e && typeof e.r53Inicio_ === 'number' ? e.r53Inicio_ : Date.now();
  if (!e || !e.range) return;
  if (typeof r53RepertorioRestaurar_ === 'function' &&
      (r53RepertorioRestaurar_(e) || r53RepertorioEntrada_(e))) {
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  if (typeof r53PraticaRestaurar_ === 'function' && r53PraticaRestaurar_(e)) {
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  if (typeof r53RestaurarCargaOrigem_ === 'function' && r53RestaurarCargaOrigem_(e)) {
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  // O menu isolado dispensa restauradores e catálogos; colagens seguem a rota completa.
  if (typeof r53DescansoEdit_ === 'function' && r53DescansoEdit_(e)) {
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  if (r53RestaurarVersaoPublica_(e)) { continuarPaleta_(inicio,null,false,e.range); return; }
  if (typeof salarioIntegrarMissao_ === 'function' && salarioIntegrarMissao_(e,onEdit)) return;
  if (typeof salarioEditar_ === 'function' && salarioEditar_(e)) return;
  var aba = e.range.getSheet().getName();
  // A troca de paleta voltou pra cá em 25/09/2026, em passos que cabem nos 30 segundos, pra
  // funcionar em toda cópia sem ninguém autorizar nada. Ver convergirPaleta_.
  if (aba === 'CARTEIRA' && ehCelulaDaPaleta_(e.range)) {
    continuarPaleta_(inicio, e.oldValue, true, null, e.value);
    return;
  }
  if (typeof r53EditarCaminho_ === 'function' && r53EditarCaminho_(e)) return;
  if (!e.r53EditorVerificado_ && typeof r53Editar_ === 'function' && r53Editar_(e)) return;
  // 01/10/2026: a FICHA PESSOAL tem as caixas de treino, as missões que sobem o nível e as notas que mudam.
  if (aba === ABA_PESSOAL_) {
    try { devolverConta_(e, ABA_PESSOAL_); } catch (err) { console.log('ficha pessoal, a conta: ' + err.message); }
    try { textoDaCapacidade_(e); } catch (err) { console.log('ficha pessoal, a Origem: ' + err.message); }
    try { esticarCaixas_(e, ABA_PESSOAL_); } catch (err) { console.log('ficha pessoal, a caixa que estica: ' + err.message); }
    try { pessoalEditada_(e); } catch (err) { console.log('ficha pessoal: ' + err.message); }
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  // 01/10/2026: a caixa calculada da FICHA AMALDIÇOADA em que alguém digitou volta a ser a conta.
  if (aba === ABA_AMALDICOADA_) {
    try {
      devolverConta_(e);
      // 07/10/2026: o salto em que alguém escreveu por cima volta a ser a ligação até a seção
      if (e.range.getRow() <= LINHA_DOS_SALTOS_) ligarSaltosDe_(SpreadsheetApp.getActive(), ABA_AMALDICOADA_, DADOS_DA_AMALDICOADA_, null, e.range);
    } catch (err) { console.log('ficha amaldiçoada: ' + err.message); }
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  // 06/10/2026: a INVOCAÇÕES é como a FICHA AMALDIÇOADA: a conta mora na aba oculta dela, e a caixa calculada volta.
  if (aba === ABA_INVOCACOES_) {
    try { familiasCustomDaInvocacao_(e); } catch (err) { console.log('famílias custom: ' + err.message); }
    try { notasDosTipos_(e); } catch (err) { console.log('tipo de entidade: ' + err.message); }
    try { redutorDaInvocacao_(e); } catch (err) { console.log('invocações, a caixa de ±: ' + err.message); }
    try {
      // a linha da lista do conjunto volta como referência, sem a ligação até a ficha: a ligação é refeita na hora
      if (devolverConta_(e, ABA_INVOCACOES_) && e.range.getColumn() <= COLUNA_DA_LISTA_DE_INVOCACOES_) {
        ligarSaltosDe_(SpreadsheetApp.getActive(), ABA_INVOCACOES_, DADOS_DA_INVOCACAO_, null, e.range);
      }
    } catch (err) { console.log('invocações: ' + err.message); }
    try { prenderTemp_(e); } catch (err) { console.log('invocações, TEMP: ' + err.message); }
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  // 14/10/2026 (B47): a ANALISE é toda conta, para o bot: quem escrever nela recebe a conta de volta
  if (aba === 'ANALISE') {
    try { devolverConta_(e, 'ANALISE'); } catch (err) { console.log('analise: ' + err.message); }
    return;
  }
  // B47: somente as contas voltam; os campos dos efeitos continuam editáveis.
  if (aba === 'CONFIGURAÇÃO' || aba === 'DADOS_CONFIG' || aba === 'DADOS_CUSTOM' || aba === 'DADOS_PROGRESSAO' || aba === 'DADOS_CRIACAO' || aba === 'DADOS_MELHORIAS' || aba === 'DADOS_RESTRICOES' || aba === 'DADOS_DANOS' || aba === 'DADOS_FORMAS' || aba === 'DADOS_APTIDOES' || aba === 'DADOS_TALENTOS' || aba === 'DADOS_ENTIDADES') {
    try { devolverConta_(e, aba); } catch (err) { console.log('configuração: ' + err.message); }
    if (aba === 'CONFIGURAÇÃO') {
      try { notasDosTipos_(e); } catch (err) { console.log('tipo custom: ' + err.message); }
      // 26/10/2026: as cartas antes das caixas que esticam. As duas leem antes de gravar, e as cartas gravam na FICHA,
      // não aqui: na ordem de antes, a leitura das cartas esperava o recálculo das alturas gravadas (~4,5 s).
      var specConfig = ABAS.filter(function (s) { return s.nome === 'CONFIGURAÇÃO'; })[0];
      if ((specConfig && specConfig.gatilhos_habilidades || ['B737:O792']).some(function (a1) { return tocaFaixa_(e.range, a1); })) {
        try { if (!habilidadeCustomForaDeUso_(e)) habilidadesDaFicha_(e, indiceEstatico_() || indice(), true); } catch (err) { console.log('cartas custom: ' + err.message); }
      }
      try { esticarCaixas_(e, aba); } catch (err) { console.log('texto custom: ' + err.message); }
    }
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  // Qualquer outra edição também continua uma troca que ficou pela metade (a arte, quase sempre): é o
  // "caso alguém mexa na ficha" do Mizuki. Barato quando não há nada pendente.
  if (aba === 'CARTEIRA') {
    // 07/10/2026: a caixa calculada da CARTEIRA volta, como a das outras abas
    try { devolverConta_(e, 'CARTEIRA'); } catch (err) { console.log('carteira: ' + err.message); }
  }
  if (aba !== 'FICHA') { continuarPaleta_(inicio, null, false, e.range); return; }
  // 02/10/2026: o menu rápido da seção 8 é todo calculado; quem escrever por cima recebe a conta de volta
  if (dentroDeSemTrava_('FICHA', e.range)) {
    try { devolverConta_(e, 'FICHA'); } catch (err) { console.log('menu rápido: ' + err.message); }
    try { caixaDeHabilidadeEditada_(e); } catch (err) { console.log('habilidades: ' + err.message); }
    continuarPaleta_(inicio, null, false, e.range);
    return;
  }
  // 07/10/2026: e toda caixa calculada da FICHA, fora a vida, a energia e a integridade, que o jogador escreve
  var devolvidas = 0;
  try { devolvidas = devolverConta_(e, 'FICHA'); } catch (err) { console.log('ficha, a conta: ' + err.message); }
  try { esticarCaixas_(e, 'FICHA'); } catch (err) { console.log('ficha, a caixa que estica: ' + err.message); }
  // O índice sai do molde; a DADOS só é lida quando a edição é numa caixa que precisa dela (Caminho e XP).
  var dadosLidos = null, lerDados = function () {
    return dadosLidos || (dadosLidos = faixaDoMolde_(SpreadsheetApp.getActive().getSheetByName('DADOS')).getValues());
  };
  var idx = indiceEstatico_() || indiceDosDados_(lerDados());
  var noCaminho = e.range.getA1Notation() === cel_(idx, 'caminho');
  try { descansar_(e, idx); } catch (err) { console.log('ficha, o descanso: ' + err.message); }
  aplicarDelta_(e, idx);
  prenderTemp_(e, idx);
  marcarPericiasDoCaminho_(e, idx, noCaminho ? lerDados() : null);
  trilhaDoCaminho_(e, idx, noCaminho ? lerDados() : null);
  try { habilidadesDaFicha_(e, idx); } catch (err) { console.log('habilidades: ' + err.message); }
  // 26/10/2026 (6): a XP é conta; quem escreve nela recebe a conta de volta, e o nível ficava com o número digitado,
  // depois de ler a DADOS inteira (~9 s). Com a conta devolvida, o nível fica como está.
  if (!devolvidas) nivelPelaXP_(e, idx, lerDados);
  grupoDeArmaDaTrilha_(e, idx);
  trocaArmaDoCaminho_(e, idx);
  try { fichaMexeNaPessoalLeve_(e, idx); } catch (err) { console.log('ficha pessoal: ' + err.message); }
  continuarPaleta_(inicio, null, false, e.range);
}

/** Planeja uma escolha custom nas vagas já existentes. Função pura. */
function planejarFamiliaCustom_(vagas, nome, estado, livres, limite, ordem) {
  var out = vagas.slice(), igual = function (a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); };
  if (!nome || ['Livre', 'Aberta', 'Não escolhida', ''].indexOf(estado) < 0) return { erro: 'Escolha uma Família cadastrada e um estado do menu.' };
  var indices = [];
  out.forEach(function (v, i) { if (v !== '' && igual(v, nome)) indices.push(i); });
  if (estado === '' || estado === 'Não escolhida') {
    indices.forEach(function (i) { out[i] = ''; });
    return { vagas: out };
  }
  if (!Number.isInteger(livres) || !Number.isInteger(limite) || livres < 0 || livres > limite || limite > 9) return { erro: 'Confira os limites de Famílias em CONFIGURAÇÃO.' };
  if (indices.length > 1) return { erro: 'Esta Família está repetida nas vagas da entidade. Corrija as escolhas existentes.' };
  if (indices.length && (ordem.indexOf(indices[0]) < livres) === (estado === 'Livre')) return { vagas: out };
  indices.forEach(function (i) { out[i] = ''; });
  if (out.filter(function (v) { return v !== ''; }).length >= limite) return { erro: 'A entidade já atingiu o limite de Famílias abertas.' };
  var destino = -1;
  ordem.some(function (i, rank) {
    if (out[i] === '' && (rank < livres) === (estado === 'Livre')) { destino = i; return true; }
    return false;
  });
  if (destino < 0) return { erro: estado === 'Livre' ? 'Todas as vagas de Família Livre estão ocupadas.' : 'Não há vaga Aberta disponível. Confira as Famílias Livres.' };
  out[destino] = nome;
  return { vagas: out };
}

/** O menu retrátil é um controle das nove vagas da própria entidade. */
function familiasCustomDaInvocacao_(e) {
  var spec = ABAS.filter(function (a) { return a.nome === ABA_INVOCACOES_; })[0];
  var controles = (spec && spec.familias_custom || []), tocados = [];
  controles.forEach(function (g) { g.linhas.forEach(function (l) {
    if (tocaFaixa_(e.range, l.estado)) tocados.push({ grupo: g, linha: l });
  }); });
  if (!tocados.length) return false;
  var sheet = e.range.getSheet(), ss = sheet.getParent(), pedidos = tocados.map(function (t) {
    return { item: t, estado: sheet.getRange(t.linha.estado).getValue(), nome: sheet.getRange(t.linha.nome).getValue() };
  });
  var lock = LockService.getDocumentLock();
  try {
    if (!lock.tryLock(1000)) throw new Error('Outra edição está em andamento. Tente novamente.');
    var grupos = {}, avisos = [];
    pedidos.forEach(function (p) {
      var g = p.item.grupo, key = String(g.entidade), atual = grupos[key];
      if (!atual) {
        var helper = ss.getSheetByName('DADOS_INVOC');
        atual = grupos[key] = { grupo: g, antes: g.vagas.map(function (c) { return sheet.getRange(c).getValue(); }),
          livres: helper.getRange(g.livres.split('!')[1]).getValue(), limite: helper.getRange(g.limite.split('!')[1]).getValue() };
        atual.valores = atual.antes.slice();
      }
      var plano = planejarFamiliaCustom_(atual.valores, p.nome, p.estado, atual.livres, atual.limite, g.ordem);
      if (plano.erro) avisos.push('Entidade '+g.entidade+': '+plano.erro);
      else atual.valores = plano.vagas;
    });
    // Uma colagem é indivisível: se algum pedido falhar, nenhuma vaga muda.
    if (!avisos.length) Object.keys(grupos).forEach(function (key) {
      var t = grupos[key]; t.valores.forEach(function (v, i) {
        if (v !== t.antes[i]) sheet.getRange(t.grupo.vagas[i]).setValue(v);
      });
    });
    if (avisos.length) ss.toast(avisos.join('\n'), 'Famílias', 7);
  } catch (err) {
    ss.toast(err.message, 'Famílias', 7);
  } finally {
    tocados.forEach(function (t) { sheet.getRange(t.linha.estado).setFormula(t.linha.formula); });
    if (lock.hasLock()) lock.releaseLock();
  }
  return true;
}

// =====================================================================
// A FICHA PESSOAL — 01/10/2026, desenho fechado com o Mizuki por estudo.
//
// A aba nasce no gerador (ficha-v01/ficha_pessoal.py), e as contas dela moram em fórmula. Aqui fica só o
// que fórmula não faz: marcar e desmarcar caixas de treino, subir o nível quando uma missão é anotada,
// devolver a conta do Volume de um item e atualizar as notas que mudam com a ficha.
//
// Nenhum endereço da aba está escrito aqui. Ela publica o índice dela na DADOS, sob "campo pessoal" e
// "célula pessoal", e as tabelas que este arquivo lê são achadas pelo cabeçalho.
// =====================================================================
var ABA_PESSOAL_ = 'FICHA PESSOAL';
var IDXP_COL_CAMPO = 119;   // DO: a coluna do "campo pessoal" na DADOS; a do endereço é a seguinte

/** A tabela da DADOS que tem estes cabeçalhos na mesma linha, linha a linha, até a primeira vazia. */
function tabelaDaDados_(dados, chave, outras) {
  outras = outras || [];
  for (var r = 0; r < dados.length; r++) {
    var c0 = dados[r].indexOf(chave);
    if (c0 < 0) continue;
    var cols = outras.map(function (o) { return dados[r].indexOf(o); });
    if (cols.some(function (c) { return c < 0; })) continue;
    var out = [];
    for (var l = r + 1; l < dados.length && dados[l][c0] !== '' && dados[l][c0] !== null; l++) {
      var linha = {};
      linha[chave] = dados[l][c0];
      outras.forEach(function (o, i) { linha[o] = dados[l][cols[i]]; });
      out.push(linha);
    }
    return out;
  }
  return [];
}

/**
 * Uma tabela da DADOS lida só nas colunas dela. 25/10/2026: a linha e as colunas do cabeçalho saem do molde, e a
 * leitura vai do cabeçalho até o fim do molde; dá o mesmo que o tabelaDaDados_ com a DADOS inteira, que custava ~7 s.
 * Sem o molde, ou sem o cabeçalho nele, lê a DADOS inteira como antes.
 */
function tabelaLida_(ss, chave, outras) { return tabelaLidaDe_(ss, 'DADOS', chave, outras); }

/** A mesma leitura curta em outra aba de dados (DADOS_AM, DADOS_INVOC): 26/10/2026, o religar dos saltos lia a aba inteira. */
function tabelaLidaDe_(ss, nomeDaAba, chave, outras) {
  outras = outras || [];
  var aba = ss.getSheetByName(nomeDaAba), nomes = [chave].concat(outras), cab = {};
  var spec = typeof ABAS === 'undefined' ? null : ABAS.filter(function (s) { return s.nome === nomeDaAba; })[0];
  if (spec) spec.vals.forEach(function (t) {
    if (nomes.indexOf(t[2]) < 0) return;
    var l = cab[t[0]] = cab[t[0]] || {};
    if (!l[t[2]] || t[1] < l[t[2]]) l[t[2]] = t[1];
  });
  var linha = Object.keys(cab).map(Number).sort(function (a, b) { return a - b; })
    .filter(function (r) { return nomes.every(function (n) { return cab[r][n]; }); })[0];
  if (!linha) return tabelaDaDados_(aba.getDataRange().getValues(), chave, outras);
  var cols = nomes.map(function (n) { return cab[linha][n]; });
  var c1 = Math.min.apply(null, cols), c2 = Math.max.apply(null, cols);
  return tabelaDaDados_(aba.getRange(linha, c1, spec.rows - linha + 1, c2 - c1 + 1).getValues(), chave, outras);
}

/**
 * Um índice tirado do molde da DADOS, pelas duas colunas dele (a do campo e a do endereço), como o indiceEstatico_
 * faz com o da FICHA. Endereço que não é ADDRESS(ROW(aba!X)...) nem texto devolve null, e quem chama lê a planilha.
 */
function indiceDoMolde_(colCampo, colCel, cabecalho) {
  var spec = typeof ABAS === 'undefined' ? null : ABAS.filter(function (s) { return s.nome === 'DADOS'; })[0];
  if (!spec) return null;
  var linhas = {};
  spec.vals.forEach(function (t) {
    if (t[1] !== colCampo && t[1] !== colCel) return;
    (linhas[t[0]] = linhas[t[0]] || {})[t[1] === colCampo ? 'k' : 'v'] = t[2];
  });
  var m = {};
  for (var r in linhas) {
    var k = linhas[r].k, v = linhas[r].v;
    if (!k || !v || k === cabecalho) continue;
    if (typeof v === 'string' && v.charAt(0) === '=') {
      var partes = [], re = /ADDRESS\(ROW\((?:'[^']+'|[A-Z_]+)!\$?([A-Z]+)\$?(\d+)\)/g, p;
      while ((p = re.exec(v))) partes.push(p[1] + p[2]);
      if (!partes.length) return null;
      v = partes.join(':');
    }
    m[k] = String(v);
  }
  return m;
}

/**
 * O índice da FICHA PESSOAL: {campo: 'D39'} ou {campo: 'D45:AT57'}. 25/10/2026: sai do molde; reler as duas colunas
 * dele custava duas idas ao servidor em toda edição da aba. Sem o molde, lê só as duas colunas dele.
 */
var INDICE_PESSOAL_ESTATICO_;
function indicePessoal_() {
  if (INDICE_PESSOAL_ESTATICO_ === undefined) INDICE_PESSOAL_ESTATICO_ = indiceDoMolde_(IDXP_COL_CAMPO, IDXP_COL_CAMPO + 1, 'campo pessoal');
  if (INDICE_PESSOAL_ESTATICO_) return INDICE_PESSOAL_ESTATICO_;
  var dados = SpreadsheetApp.getActive().getSheetByName('DADOS');
  var vals = dados.getRange(1, IDXP_COL_CAMPO, dados.getLastRow(), 2).getValues();
  var m = {};
  vals.forEach(function (l) { if (l[0] && l[1] && l[0] !== 'campo pessoal') m[l[0]] = String(l[1]); });
  return m;
}

/** O índice da FICHA lido de uma DADOS que já está na mão. */
function indiceDosDados_(dados) {
  var m = {};
  dados.forEach(function (l) {
    var k = l[IDX_COL_CAMPO - 1], v = l[IDX_COL_CEL - 1];
    if (k && v) m[k] = String(v);
  });
  return m;
}

/**
 * O mesmo índice, tirado do molde da DADOS sem ir à planilha. 25/10/2026: cada ida ao servidor custa 1,5 a 2 s
 * nesta ficha, e ler a DADOS inteira pelo getDataRange custava 5 a 6 s em toda edição da FICHA, só para achar
 * endereços que não mudam. As células do índice são ADDRESS(ROW(FICHA!X)...) ou texto; outra conta devolve null,
 * e quem chama lê a planilha como antes.
 */
var INDICE_ESTATICO_;
function indiceEstatico_() {
  if (INDICE_ESTATICO_ !== undefined) return INDICE_ESTATICO_;
  var spec = typeof ABAS === 'undefined' ? null : ABAS.filter(function (s) { return s.nome === 'DADOS'; })[0];
  if (!spec) return (INDICE_ESTATICO_ = null);
  var linhas = {};
  spec.vals.forEach(function (t) {
    if (t[1] !== IDX_COL_CAMPO && t[1] !== IDX_COL_CEL) return;
    (linhas[t[0]] = linhas[t[0]] || {})[t[1] === IDX_COL_CAMPO ? 'k' : 'v'] = t[2];
  });
  var m = {};
  for (var r in linhas) {
    var k = linhas[r].k, v = linhas[r].v;
    if (!k || !v) continue;
    if (typeof v === 'string' && v.charAt(0) === '=') {
      var partes = [], re = /ADDRESS\(ROW\((?:'[^']+'|[A-Z_]+)!\$?([A-Z]+)\$?(\d+)\)/g, p;
      while ((p = re.exec(v))) partes.push(p[1] + p[2]);
      if (!partes.length) return (INDICE_ESTATICO_ = null);
      v = partes.join(':');
    }
    m[k] = String(v);
  }
  return (INDICE_ESTATICO_ = m);
}

/** Várias células da mesma aba numa leitura só, pelo retângulo que cobre todas: {'D26': valor, ...}. */
function lerCelulas_(aba, lista) {
  var f = lista.map(limitesA1_);
  var l1 = Math.min.apply(null, f.map(function (x) { return x.l1; })), c1 = Math.min.apply(null, f.map(function (x) { return x.c1; }));
  var l2 = Math.max.apply(null, f.map(function (x) { return x.l1; })), c2 = Math.max.apply(null, f.map(function (x) { return x.c1; }));
  var v = aba.getRange(l1, c1, l2 - l1 + 1, c2 - c1 + 1).getValues(), out = {};
  lista.forEach(function (a1, i) { out[a1] = v[f[i].l1 - l1][f[i].c1 - c1]; });
  return out;
}

/** A aba inteira pelo tamanho do molde: o getDataRange sozinho custava 4,7 s na DADOS (medido em 25/10/2026). */
function faixaDoMolde_(aba) {
  var nome = aba.getName(), spec = typeof ABAS === 'undefined' ? null : ABAS.filter(function (s) { return s.nome === nome; })[0];
  return spec && spec.rows && spec.cols ? aba.getRange(1, 1, spec.rows, spec.cols) : aba.getDataRange();
}

/** 'D45:AT57' ou 'D45' em números. Sem planilha em volta: o regressao-pessoal.js roda no node. */
function limitesA1_(a1) {
  var m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(String(a1 || '').replace(/\$/g, ''));
  if (!m) return null;
  var col = function (t) { var n = 0; for (var i = 0; i < t.length; i++) n = n * 26 + t.charCodeAt(i) - 64; return n; };
  return { l1: Number(m[2]), c1: col(m[1]), l2: Number(m[4] || m[2]), c2: col(m[3] || m[1]) };
}

/** A edição encostou nesta faixa? Vale para célula solta e para colagem de várias. */
function tocaFaixa_(range, a1) {
  var f = limitesA1_(a1);
  if (!f) return false;
  var l1 = range.getRow(), c1 = range.getColumn();
  var l2 = l1 + range.getNumRows() - 1, c2 = c1 + range.getNumColumns() - 1;
  return l1 <= f.l2 && l2 >= f.l1 && c1 <= f.c2 && c2 >= f.c1;
}

/**
 * O que muda nas caixas de treino quando uma delas é tocada. Sem planilha em volta.
 *
 * `armas` e `grupos` são [{caixa, categoria}], `marcadas` é {caixa: true|false} como a planilha está DEPOIS da
 * edição, e `editada` é a caixa tocada. A caixa do grupo leva o grupo inteiro, para marcar e para desmarcar; a
 * caixa de uma arma acerta a do grupo, que só fica marcada com o grupo inteiro. Devolve {caixa: valor} do que
 * tem de mudar, e mais nada.
 */
function treinoDepoisDaCaixa_(armas, grupos, marcadas, editada) {
  var muda = {};
  var grupo = grupos.filter(function (g) { return g.caixa === editada; })[0];
  if (grupo) {
    var valor = marcadas[editada] === true;
    armas.forEach(function (a) {
      if (a.categoria === grupo.categoria && (marcadas[a.caixa] === true) !== valor) muda[a.caixa] = valor;
    });
    return muda;
  }
  var arma = armas.filter(function (a) { return a.caixa === editada; })[0];
  if (!arma) return muda;
  var dono = grupos.filter(function (g) { return g.categoria === arma.categoria; })[0];
  if (!dono) return muda;
  var todas = armas.filter(function (a) { return a.categoria === arma.categoria; })
                   .every(function (a) { return marcadas[a.caixa] === true; });
  if ((marcadas[dono.caixa] === true) !== todas) muda[dono.caixa] = todas;
  return muda;
}

/**
 * O treino que o Caminho dá, em toda caixa: {caixa: true|false}. Sem planilha em volta.
 *
 * Bastião, Vanguarda e Incursor treinam as treze categorias; os outros, as do conjurador (Arma de Fogo e
 * Balestra). Sem Caminho escolhido, nenhuma. As listas saem da DADOS, que as tira do catálogo.
 */
function treinoDoCaminho_(armas, grupos, caminho, caminhos, todas, conjurador) {
  var existe = caminhos.indexOf(caminho) >= 0, tudo = todas.indexOf(caminho) >= 0;
  var out = {};
  armas.concat(grupos).forEach(function (x) {
    out[x.caixa] = existe && (tudo || conjurador.indexOf(x.categoria) >= 0);
  });
  return out;
}

/** O maior nível cujo XP acumulado cabe no total. `tabela` é [{nivel, xp}]. Sem planilha em volta. */
function nivelDoXp_(tabela, xp) {
  var melhor = null;
  tabela.forEach(function (l) { if (Number(l.xp) <= xp) melhor = Number(l.nivel); });
  return melhor;
}

/**
 * O nível para o qual a missão anotada sobe o personagem, ou null se ele fica onde está. Sem planilha em volta.
 *
 * O XP só sobe o nível, nunca desce: quem começou a campanha acima do nível 2, ou sobe na mão, não perde o
 * nível por anotar uma missão. E ele para no limiar do feito (o 20 do livro) enquanto o personagem não
 * passou dele: "Você chega ao nível 20 por XP. Você passa dele por feito." Quem já passou sobe normalmente.
 */
function nivelQueSobe_(tabela, xp, atual, limiar, teto) {
  var alvo = nivelDoXp_(tabela, xp);
  if (alvo === null) return null;
  if (limiar && atual <= limiar) alvo = Math.min(alvo, limiar);
  // 12/11/2026, livro R66: "no máximo um nível por missão concluída". Abaixo da curva, o teto é a primeira linha dela.
  if (teto !== undefined && teto !== null && tabela.length) alvo = Math.min(alvo, Math.max(teto, Number(tabela[0].nivel)));
  return alvo > atual ? alvo : null;
}

function caixasDeTreino_(dados) {
  var armas = tabelaDaDados_(dados, 'equipável', ['categoria do equipável', 'caixa do treino'])
    .filter(function (l) { return l['caixa do treino']; })
    .map(function (l) { return { caixa: String(l['caixa do treino']), categoria: String(l['categoria do equipável']) }; });
  var linhas = tabelaDaDados_(dados, 'categoria de arma', ['conjurador treina', 'caixa do grupo']);
  var grupos = linhas.map(function (l) { return { caixa: String(l['caixa do grupo']), categoria: String(l['categoria de arma']) }; });
  var conjurador = linhas.filter(function (l) { return l['conjurador treina'] === 'sim'; })
                         .map(function (l) { return String(l['categoria de arma']); });
  return { armas: armas, grupos: grupos, conjurador: conjurador };
}

/** Grava as caixas booleanas em dois lotes, sem reler a validação de cada checkbox. */
function gravarCaixas_(aba, muda) {
  var liga = [], desliga = [];
  Object.keys(muda).forEach(function (c) { (muda[c] ? liga : desliga).push(c); });
  if (liga.length) aba.getRangeList(liga).setValue(true);
  if (desliga.length) aba.getRangeList(desliga).setValue(false);
  return liga.length + desliga.length;
}

function treinoMarcado_(e, aba, dados, ip) {
  var t = caixasDeTreino_(dados), f = limitesA1_(ip['treino']);
  var vals = aba.getRange(f.l1, f.c1, f.l2 - f.l1 + 1, f.c2 - f.c1 + 1).getValues();
  var marcadas = {};
  t.armas.concat(t.grupos).forEach(function (x) {
    var p = limitesA1_(x.caixa);
    marcadas[x.caixa] = vals[p.l1 - f.l1][p.c1 - f.c1] === true;
  });
  // toda caixa dentro da edição conta (colar ou apagar várias): os grupos primeiro, depois as armas
  var muda = {};
  var aplica = function (lista) {
    lista.filter(function (x) { return tocaFaixa_(e.range, x.caixa); }).forEach(function (x) {
      var m = treinoDepoisDaCaixa_(t.armas, t.grupos, marcadas, x.caixa);
      Object.keys(m).forEach(function (c) { muda[c] = m[c]; marcadas[c] = m[c]; });
    });
  };
  aplica(t.grupos);
  aplica(t.armas);
  gravarCaixas_(aba, muda);
}

function treinoPeloCaminho_(ss, dados, caminho) {
  var aba = ss.getSheetByName(ABA_PESSOAL_);
  var t = caixasDeTreino_(dados);
  var caminhos = tabelaDaDados_(dados, 'Caminho').map(function (l) { return String(l['Caminho']); });
  var todas = tabelaDaDados_(dados, 'Caminho que treina todas as armas')
    .map(function (l) { return String(l['Caminho que treina todas as armas']); });
  var progressao = ss.getSheetByName('DADOS_PROGRESSAO');
  if (progressao) {
    var custom = progressao.getRange('M8:V8').getValues()[0];
    if (custom[0] && custom[0] === caminho) {
      caminhos.push(caminho);
      if (custom[9] === 'Todas') todas.push(caminho);
      t.conjurador = progressao.getRange('BO8:CA8').getValues()[0].filter(function (v) { return v !== ''; });
    }
  }
  gravarCaixas_(aba, treinoDoCaminho_(t.armas, t.grupos, caminho, caminhos, todas, t.conjurador));
}

/** A missão anotada sobe o nível da FICHA, pela curva da DADOS. */
function nivelPelaMissao_(ss, dados, ip) {
  var total = Number(ss.getSheetByName(ABA_PESSOAL_).getRange(ip['xp total']).getValue());
  if (isNaN(total)) return;
  var tabela = tabelaDaDados_(dados, 'nível', ['xp acumulado'])
    .map(function (l) { return { nivel: l['nível'], xp: l['xp acumulado'] }; });
  var limiar = Number((tabelaDaDados_(dados, 'limiar do feito')[0] || {})['limiar do feito']) || 0;
  var cn = cel_(indiceDosDados_(dados), 'nivel');
  if (!cn) return;
  var caixa = ss.getSheetByName('FICHA').getRange(cn);
  // Este caminho só roda sem o Salarios.gs, que conta as missões da edição; aqui é um nível por edição.
  var atual = Number(caixa.getValue()) || 0, sobe = nivelQueSobe_(tabela, total, atual, limiar, atual + 1);
  if (sobe !== null) caixa.setValue(sobe);
}

/**
 * O Volume do item é uma conta (quantidade vezes o item leve), mas o mestre pode pesar o item de outro jeito, e aí
 * o jogador digita por cima. Apagar a caixa traz a conta de volta: ela é copiada da linha vizinha, em R1C1, que
 * vale em qualquer linha e não depende do idioma da planilha.
 */
function volumeDoItem_(e, aba, ip) {
  var mexeu = false;
  ['volume dos itens 1', 'volume dos itens 2'].forEach(function (k) {
    if (!tocaFaixa_(e.range, ip[k])) return;
    var f = limitesA1_(ip[k]);
    var faixa = aba.getRange(f.l1, f.c1, f.l2 - f.l1 + 1, 1);
    var formulas = faixa.getFormulasR1C1(), valores = faixa.getValues();
    var molde = formulas.filter(function (l) { return l[0]; })[0];
    if (!molde) return;
    formulas.forEach(function (l, i) {
      if (l[0] || valores[i][0] !== '') return;
      aba.getRange(f.l1 + i, f.c1).setFormulaR1C1(molde[0]);
      mexeu = true;
    });
  });
  return mexeu;
}

/**
 * As notas que mudam com a ficha: o que falta de Força e o que isso custa, a carga acima do limite, a situação
 * do Traje e, desde 01/10/2026 (B30), o que faz cada propriedade da arma de cada mão, na linha embaixo da mão.
 * O texto de cada uma é uma fórmula da DADOS, e aqui ele é copiado para a nota da caixa, só se mudou.
 */
function notasVivas_(ss, dados) {
  var aba = ss.getSheetByName(ABA_PESSOAL_);
  if (!aba) return 0;
  var n = 0;
  var linhas = tabelaDaDados_(dados, 'nota viva', ['texto da nota', 'caixa da nota'])
    .filter(function (l) { return l['caixa da nota']; });
  if (!linhas.length) return 0;
  // As notas são lidas antes de qualquer escrita: alternar ler/gravar força
  // uma ida ao servidor por caixa e não cabe no gatilho simples de Caminho.
  var notas = aba.getDataRange().getNotes();
  linhas.forEach(function (l) {
    var a1 = String(l['caixa da nota']), f = limitesA1_(a1), texto = String(l['texto da nota'] || '');
    if ((notas[f.l1 - 1][f.c1 - 1] || '') !== texto) { aba.getRange(a1).setNote(texto); n++; }
  });
  return n;
}

/**
 * As notas vivas com leitura curta. 25/10/2026: da DADOS só as colunas da tabela das notas, e da FICHA PESSOAL só o
 * retângulo das caixas que têm nota; o notasVivas_ lia as duas abas inteiras, e a arma na mão estourava os 30 s. O
 * notasVivas_ fica como está porque o caminho_leve.js o extrai para o Caminho.
 */
function notasVivasLeves_(ss) {
  var aba = ss.getSheetByName(ABA_PESSOAL_);
  if (!aba) return 0;
  var linhas = tabelaLida_(ss, 'nota viva', ['texto da nota', 'caixa da nota'])
    .filter(function (l) { return l['caixa da nota']; });
  if (!linhas.length) return 0;
  var f = linhas.map(function (l) { return limitesA1_(String(l['caixa da nota'])); });
  var l1 = Math.min.apply(null, f.map(function (x) { return x.l1; })), c1 = Math.min.apply(null, f.map(function (x) { return x.c1; }));
  var l2 = Math.max.apply(null, f.map(function (x) { return x.l1; })), c2 = Math.max.apply(null, f.map(function (x) { return x.c1; }));
  // As notas são lidas antes de qualquer escrita, como no notasVivas_.
  var notas = aba.getRange(l1, c1, l2 - l1 + 1, c2 - c1 + 1).getNotes(), n = 0;
  linhas.forEach(function (l, i) {
    var texto = String(l['texto da nota'] || '');
    if ((notas[f[i].l1 - l1][f[i].c1 - c1] || '') !== texto) { aba.getRange(String(l['caixa da nota'])).setNote(texto); n++; }
  });
  return n;
}

function pessoalEditada_(e) {
  var ss = SpreadsheetApp.getActive(), aba = e.range.getSheet();
  var ip = indicePessoal_();
  var toca = function (k) { return tocaFaixa_(e.range, ip[k]); };
  // as tabelas de missão são quantas o índice publicar: as duas do painel e as duas da extensão
  var treino = toca('treino'), missao = Object.keys(ip).some(function (k) { return k.indexOf('missões ') === 0 && toca(k); });
  var notas = toca('em uso') || toca('fileira') || toca('equipáveis') || toca('itens') || toca('grau');
  if (!treino && !missao && !notas) return;         // o dossiê e o resto não pedem nada do script
  if (notas && volumeDoItem_(e, aba, ip)) SpreadsheetApp.flush();
  // As notas leem só a tabela delas. O treino e a missão, que quase sempre chegam por outro caminho, leem a DADOS
  // pelo tamanho do molde, sem o getDataRange.
  var dados = treino || missao ? faixaDoMolde_(ss.getSheetByName('DADOS')).getValues() : null;
  if (treino) treinoMarcado_(e, aba, dados, ip);
  if (missao) nivelPelaMissao_(ss, dados, ip);
  if (notas) notasVivasLeves_(ss);
}

/**
 * 14/10/2026 (B46): a Origem do livro R45, no dossiê. Cada capacidade (a marcante e as duas menores) tem o menu e, embaixo,
 * a caixa de texto. A caixa nasce com a conta que traz o texto do livro da capacidade escolhida; com a capacidade criada
 * com o mestre (a primeira opção do menu, ou um nome escrito), a conta mostra vazio e o jogador escreve por cima, e a
 * caixa é dele (por isso ela está nas `livres` e o devolverConta_ não a devolve). Quando o menu volta a uma capacidade do
 * livro, a conta volta à caixa, e o texto do livro com ela. O Mizuki: "tem q ter a opção da pessoa colocar a versão
 * 'criavel' dele".
 */
var CAPACIDADES_DA_ORIGEM_ = [['marcante', 'texto da marcante'], ['menor 1', 'texto do menor 1'], ['menor 2', 'texto do menor 2']];
function textoDaCapacidade_(e) {
  var ip = indicePessoal_();
  var par = CAPACIDADES_DA_ORIGEM_.filter(function (p) { return ip[p[0]] && tocaFaixa_(e.range, ip[p[0]]); })[0];
  if (!par || !ip[par[1]]) return false;
  var nome = String(e.range.getValue() || '');
  var doLivro = tabelaLida_(SpreadsheetApp.getActive(), 'capacidade da origem').some(function (l) { return l['capacidade da origem'] === nome; });
  var custom = SpreadsheetApp.getActive().getSheetByName('DADOS_CUSTOM');
  var doCustom = custom && custom.getRange(2, 2, 25, 19).getValues().some(function (l) {
    return (l[0] === 'Marcante' || l[0] === 'Menor') && l[1] === nome && l[18] === true;
  });
  if (!doLivro && !doCustom) return false;
  var spec = ABAS.filter(function (s) { return s.nome === ABA_PESSOAL_; })[0];
  var lc = limitesA1_(ip[par[1]]);
  var molde = spec.vals.filter(function (t) { return t[0] === lc.l1 && t[1] === lc.c1; })[0];
  if (!molde || typeof molde[2] !== 'string' || molde[2].charAt(0) !== '=') return false;
  var caixa = e.range.getSheet().getRange(lc.l1, lc.c1);
  if (caixa.getFormula()) return false;
  var ss = SpreadsheetApp.getActive(), idioma = ss.getSpreadsheetLocale();
  caixa.setFormula(formulaNoIdioma_(molde[2], idioma));
  SpreadsheetApp.flush();
  // a que o Sheets não entendeu na pontuação do idioma vai como o construir() escreve (como no devolverConta_)
  if (String(caixa.getDisplayValue()) === '#ERROR!') {
    ss.setSpreadsheetLocale('en_US');
    try { caixa.setFormula(molde[2]); SpreadsheetApp.flush(); } finally { ss.setSpreadsheetLocale(idioma); }
  }
  return true;
}

/** O que a FICHA muda na FICHA PESSOAL: o Caminho marca o treino, e a Força e o Caminho mexem nas notas. */
function fichaMexeNaPessoal_(e, idx) {
  var a1 = e.range.getA1Notation();
  var caminho = a1 === cel_(idx, 'caminho');
  var forca = a1 === cel_(idx, 'atr_base_Força') || a1 === cel_(idx, 'corpo_Força');
  if (!caminho && !forca) return;
  var ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName(ABA_PESSOAL_)) return;
  // As notas dependem das mudanças anteriores (Trilha e troca por arma):
  // reler depois delas preserva o recálculo das notas vivas.
  var dados = ss.getSheetByName('DADOS').getDataRange().getValues();
  if (caminho) treinoPeloCaminho_(ss, dados, String(e.value || ''));
  notasVivas_(ss, dados);
}

/**
 * O fichaMexeNaPessoal_ do onEdit comum. 25/10/2026: a Força só refaz as notas, e com a leitura curta do
 * notasVivasLeves_ (ler a DADOS inteira custava 8 idas). O Caminho, quando chega aqui, segue pelo de sempre.
 */
function fichaMexeNaPessoalLeve_(e, idx) {
  var a1 = e.range.getA1Notation();
  if (a1 === cel_(idx, 'caminho')) return fichaMexeNaPessoal_(e, idx);
  if (a1 !== cel_(idx, 'atr_base_Força') && a1 !== cel_(idx, 'corpo_Força')) return;
  notasVivasLeves_(SpreadsheetApp.getActive());
}

/** O que o construir() faz pela FICHA PESSOAL depois de montar: as notas que mudam nascem certas. */
function configurarPessoal_(ss) {
  if (!ss.getSheetByName(ABA_PESSOAL_)) return 'sem a aba';
  SpreadsheetApp.flush();
  return notasVivas_(ss, ss.getSheetByName('DADOS').getDataRange().getValues()) + ' nota(s) viva(s)';
}

// =====================================================================
// A FICHA AMALDIÇOADA — 01/10/2026, desenho fechado com o Mizuki por estudo.
//
// A aba nasce no gerador (ficha-v01/ficha_amaldicoada.py), e toda a conta dela mora em fórmula, na aba oculta
// DADOS_AM. Aqui fica só o que fórmula não faz: a linha de saltos, que precisa do número da aba dentro da planilha.
// =====================================================================
var ABA_AMALDICOADA_ = 'FICHA AMALDIÇOADA';
var ABA_INVOCACOES_ = 'INVOCAÇÕES';
var DADOS_DA_AMALDICOADA_ = 'DADOS_AM';
var DADOS_DA_INVOCACAO_ = 'DADOS_INVOC';
var LINHA_DOS_SALTOS_ = 7;                  // a linha dos saltos da FICHA AMALDIÇOADA (o G["saltos"] do gerador)
var COLUNA_DA_LISTA_DE_INVOCACOES_ = 6;      // o conjunto mora nas colunas D, E e F da aba

/**
 * A caixa calculada da FICHA AMALDIÇOADA em que alguém digitou por cima volta a ser a conta, com um aviso.
 *
 * Achado do Mizuki em 01/10/2026: ele digitou 3 no NO DOMÍNIO do Orçamento, a conta sumiu e nada mudou no resto, porque
 * a caixa só mostrava o custo do degrau escolhido lá embaixo. A FICHA avisa quem mexe em fórmula pela trava de aviso;
 * esta aba não pode ter trava, porque quase tudo nela mora em linha de grupo, e trava em linha de grupo faz o Sheets
 * avisar quem clica no +. Então a conta é devolvida depois: o ABAS do Ficha.gs traz a fórmula de cada caixa.
 *
 * Só volta a fórmula que é referência pura a uma célula (=DADOS_AM!$GH$22): ela se escreve igual em qualquer idioma
 * de planilha, e a ficha vive em português, onde a vírgula entre argumentos não vale. O gerador faz toda caixa
 * calculada da aba ser assim (a conta mora na DADOS_AM). O salto da linha 7 não é devolvido: é o acabar() que o escreve.
 */
/** As linhas que a aba declara sem trava no ABAS (o menu rápido da FICHA): [[primeira, última], ...] */
function linhaSemTrava_(nome, linha) {
  var spec = ABAS.filter(function (s) { return s.nome === nome; })[0];
  return !!(spec && (spec.sem_trava || []).some(function (f) { return linha >= f[0] && linha <= f[1]; }));
}
function dentroDeSemTrava_(nome, range) {
  for (var l = range.getRow(); l <= range.getLastRow(); l++) if (linhaSemTrava_(nome, l)) return true;
  return false;
}

var REFERENCIA_PURA_ = /^=(?:'[^']+'|[A-Z_]+)!\$?[A-Z]+\$?\d+$/;

/**
 * A fórmula de fábrica escrita na pontuação do idioma da planilha. O Ficha.gs guarda toda fórmula como o construir()
 * a grava, com a planilha em inglês: vírgula entre os argumentos e ponto no número. A ficha vive em português, onde o
 * argumento se separa com ponto e vírgula, o número leva vírgula e, dentro de uma matriz entre chaves, as colunas se
 * separam com barra invertida. O que está entre aspas (texto, ou nome de aba) passa como está.
 */
function formulaNoIdioma_(f, idioma) {
  if (/^en/i.test(String(idioma || ''))) return f;
  var out = '', i = 0, n = f.length, chaves = 0;
  while (i < n) {
    var ch = f.charAt(i);
    if (ch === '"' || ch === "'") {
      var j = i + 1;
      while (j < n) {
        if (f.charAt(j) === ch) {
          if (f.charAt(j + 1) === ch) { j += 2; continue; }
          break;
        }
        j++;
      }
      out += f.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (ch === '{') chaves++;
    if (ch === '}') chaves--;
    if (ch === ',') { out += chaves > 0 ? '\\' : ';'; i++; continue; }
    if (/[0-9]/.test(ch) && !/[A-Za-z0-9_$.]/.test(f.charAt(i - 1))) {
      var m = /^[0-9]+(?:\.[0-9]+)?/.exec(f.slice(i))[0];
      out += m.replace('.', ',');
      i += m.length;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/** As caixas da aba cuja fórmula é só o valor de partida, e que o jogador pode escrever por cima: {A1: true} */
function livresDaAba_(spec) {
  var out = {};
  (spec.livres || []).forEach(function (a1) { out[a1] = true; });
  if (spec.nome === 'FICHA') {
    var idx = indiceEstatico_() || indice();
    LIVRES_DA_TRAVA.forEach(function (k) { var c = cel_(idx, k); if (c) out[c] = true; });
  }
  return out;
}

/**
 * 07/10/2026: toda caixa calculada volta, em toda aba. O Mizuki escreveu por cima do total de uma perícia da FICHA e a
 * conta sumiu ("Escrevi por cima da pericia e n corrigiu. Esses de codigo ideal só impedir de poder modificar"). O Sheets
 * não impede o dono da planilha de escrever numa célula, e cada jogador é dono da cópia dele; o que dá para fazer é
 * devolver a conta na hora, como a FICHA AMALDIÇOADA já fazia com as referências.
 *
 * A fórmula de fábrica de cada caixa está no ABAS. A referência pura se escreve igual em qualquer idioma; as outras
 * passam pelo formulaNoIdioma_. Se mesmo assim o Sheets não entender alguma (a caixa mostra #ERROR!), ela é gravada
 * como o construir() grava: com a planilha em inglês por um instante, e de volta ao português.
 *
 * Ficam de fora as caixas livres (a vida, a energia e a integridade da FICHA, o Volume de um item, a foto da FICHA
 * PESSOAL, a vida atual de uma invocação): a fórmula delas é só o valor de partida.
 */
function devolverConta_(e, nome) {
  nome = nome || ABA_AMALDICOADA_;
  var spec = ABAS.filter(function (s) { return s.nome === nome; })[0];
  if (!spec) return 0;
  var aba = e.range.getSheet(), ss = SpreadsheetApp.getActive();
  var r1 = e.range.getRow(), c1 = e.range.getColumn(), r2 = e.range.getLastRow(), c2 = e.range.getLastColumn();
  var n = 0, daCarteira = false, doMenu = false, livres = null, idioma = null, outras = [];
  spec.vals.forEach(function (t) {
    if (t[0] < r1 || t[0] > r2 || t[1] < c1 || t[1] > c2) return;
    if (typeof t[2] !== 'string' || t[2].charAt(0) !== '=') return;
    livres = livres || livresDaAba_(spec);
    if (livres[a1_(t[0], t[1])]) return;
    var cel = aba.getRange(t[0], t[1]);
    // Endereços fixos da exportação continuam restauráveis como texto bruto.
    // RichText mantém texto que parece fórmula/booleano. O Google consome um
    // apóstrofo inicial; duplique esse prefixo para preservar o endereço.
    if (nome === 'ANALISE' && t[1] === 3) {
      var literalAnalise = /^="((?:[^"]|"")*)"$/.exec(t[2]);
      if (literalAnalise) {
        var textoAnalise = literalAnalise[1].replace(/""/g, '"');
        if (!cel.getFormula() && cel.getValue() === textoAnalise) return;
        var escapadoAnalise = textoAnalise.charAt(0) === "'" ? "'" + textoAnalise : textoAnalise;
        cel.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(escapadoAnalise).build());
        n++;
        return;
      }
    }
    if (REFERENCIA_PURA_.test(t[2])) {
      if (cel.getFormula() === t[2]) return;
      cel.setFormula(t[2]);
    } else {
      idioma = idioma || ss.getSpreadsheetLocale();
      cel.setFormula(formulaNoIdioma_(t[2], idioma));
      outras.push([cel, t[2]]);
    }
    n++;
    // 05/10/2026: o nome da técnica espelha a CARTEIRA, e o aviso diz onde se escreve
    if ((spec.da_carteira || []).indexOf(a1_(t[0], t[1])) >= 0) daCarteira = true;
    if (nome === 'FICHA' && linhaSemTrava_(nome, t[0])) doMenu = true;
  });
  // a que o Sheets não entendeu na pontuação do idioma vai como o construir() escreve
  var erradas = outras.filter(function (o) { return String(o[0].getDisplayValue()) === '#ERROR!'; });
  if (erradas.length) {
    var antes = ss.getSpreadsheetLocale();
    ss.setSpreadsheetLocale('en_US');
    try {
      erradas.forEach(function (o) { o[0].setFormula(o[1]); });
      SpreadsheetApp.flush();
    } finally {
      ss.setSpreadsheetLocale(antes);
    }
  }
  if (n) {
    ss.toast(doMenu
      ? 'O menu rápido mostra o que está na FICHA AMALDIÇOADA, e a caixa voltou. Para mudar, mexa lá.'
      : daCarteira
      ? 'O nome da técnica vem da CARTEIRA, e a caixa voltou. Para mudar, escreva na TÉCNICA DECLARADA de lá.'
      : 'Essa caixa é calculada pela ficha, e a conta voltou. O número dela muda pelas caixas de ' +
        'escolher e de escrever.', nome, 8);
  }
  return n;
}

/**
 * Os saltos da linha de cima da FICHA AMALDIÇOADA: cada nome de seção vira uma ligação para o título dela. A ligação
 * dentro da própria planilha pede o número da aba (o gid), que só existe depois que a aba nasce, e por isso é o
 * acabamento do construir() que a escreve. A cópia da planilha guarda o mesmo número, então a ligação continua
 * valendo na ficha de cada jogador. Onde cada salto mora e para onde ele vai, a DADOS_AM publica. Rodar de novo
 * reescreve as mesmas ligações.
 *
 * 07/10/2026: a lista do conjunto da INVOCAÇÕES usa a mesma peça. Cada linha da lista leva até a ficha dela, e a
 * DADOS_INVOC publica a mesma tabela (a caixa, o alvo e a célula do texto).
 */
function ligarSaltos_(ss) {
  var am = ligarSaltosDe_(ss, ABA_AMALDICOADA_, DADOS_DA_AMALDICOADA_);
  if (am === null) return 'sem a aba';
  var inv = ligarSaltosDe_(ss, ABA_INVOCACOES_, DADOS_DA_INVOCACAO_);
  return am + ' salto(s)' + (inv === null ? '' : ' e ' + inv + ' ligação(ões) da lista de invocações');
}

/**
 * 08/10/2026: os saltos são conferidos depois que a planilha volta ao português. Num teste desse dia a montagem
 * terminou em FICHA PRONTA com os 22 saltos em #ERROR! (os 10 da FICHA AMALDIÇOADA e as 12 linhas da lista de
 * invocações), e rodar o acabar() de novo consertou todos. Duas execuções tinham se sobreposto antes, e não deu para
 * saber se foi isso. Seja qual for a causa, o registro não pode dizer PRONTA com salto quebrado: se alguma caixa de
 * salto mostra erro, os saltos da aba são escritos de novo, com o ponto e vírgula do português (quem chama acabou de
 * devolver a planilha a ele), e o registro conta. A causa mais provável, as duas execuções juntas, o umaDeCadaVez_ do
 * Ficha.gs impede; esta conferência fica para o que mais houver.
 */
function saltosComErro_(ss, nomeDaAba, nomeDosDados) {
  var aba = ss.getSheetByName(nomeDaAba), dados = ss.getSheetByName(nomeDosDados);
  if (!aba || !dados) return 0;
  var n = 0;
  tabelaDaDados_(dados.getDataRange().getValues(), 'salto', ['caixa do salto', 'alvo do salto']).forEach(function (l) {
    if (!l['caixa do salto'] || !l['alvo do salto']) return;
    if (/^#[A-Z\/]+[!?]?$/.test(String(aba.getRange(String(l['caixa do salto'])).getDisplayValue()))) n++;
  });
  return n;
}

function conferirSaltos_(ss) {
  var refeitos = 0, ficaram = 0;
  SpreadsheetApp.flush();
  [[ABA_AMALDICOADA_, DADOS_DA_AMALDICOADA_], [ABA_INVOCACOES_, DADOS_DA_INVOCACAO_]].forEach(function (par) {
    var comErro = saltosComErro_(ss, par[0], par[1]);
    if (!comErro) return;
    ligarSaltosDe_(ss, par[0], par[1], ';');
    SpreadsheetApp.flush();
    refeitos += comErro;
    ficaram += saltosComErro_(ss, par[0], par[1]);
  });
  if (!refeitos) return 'saltos conferidos depois do idioma: nenhum em erro';
  return 'saltos conferidos depois do idioma: ' + refeitos + ' em erro, escritos de novo' +
         (ficaram ? ', e ' + ficaram + ' CONTINUAM EM ERRO (rode o acabar())' : ', e nenhum ficou em erro');
}

/**
 * A caixa de ± da vida de cada ficha de invocação, como a da FICHA do jogador (pedido do Mizuki em 07/10/2026: "ter um
 * redutor automatico, semelhante a ficha de player"). Digita −9, a ficha aplica na VIDA ATUAL e limpa a caixa. A conta é
 * a mesma aplicaPasso_ da FICHA: a perda gasta a vida temporária primeiro, e a vida não passa da máxima. Com a VIDA
 * ATUAL em branco a vida está cheia, e a conta parte da máxima.
 *
 * Onde mora a caixa de cada ficha, o ABAS diz (`redutores`: a caixa de ±, a vida atual, a temporária e a máxima).
 * Devolve true se a edição foi numa dessas caixas.
 */
function redutorDaInvocacao_(e) {
  var spec = ABAS.filter(function (s) { return s.nome === ABA_INVOCACOES_; })[0];
  if (!spec || !spec.redutores) return false;
  var onde = e.range.getA1Notation().split(':')[0];
  var r = spec.redutores.filter(function (x) { return x[0] === onde; })[0];
  if (!r) return false;
  return r53DeltaExecutar_(e, { d: r[0], a: r[1], t: r[2], m: r[3], cheio: true }, aplicaPasso_);
}

/** Os saltos de uma aba, lidos da aba de dados dela. Devolve quantos escreveu, ou null se a aba não existe. */
function ligarSaltosDe_(ss, nomeDaAba, nomeDosDados, separador, onde) {
  var aba = ss.getSheetByName(nomeDaAba), dados = ss.getSheetByName(nomeDosDados);
  if (!aba || !dados) return null;
  var gid = aba.getSheetId(), n = 0;
  // 07/10/2026: o acabamento escreve com a planilha em inglês, e o onEdit, que religa a lista de invocações, com ela em
  // português, onde a vírgula entre os dois argumentos não vale
  // 08/10/2026: quem sabe em que idioma a planilha está (o conferirSaltos_, logo depois de ela voltar ao português)
  // diz o separador, e a pergunta ao Sheets fica para quem não sabe
  var sep = separador || (/^en/i.test(String(ss.getSpreadsheetLocale())) ? ',' : ';');
  // 02/10/2026: o nome de quatro saltos muda com a rota (Feitiços, Manejos ou Katas), e o link cita a célula do nome na
  // DADOS_AM ('nome do salto'), e não o texto.
  // 26/10/2026: o onEdit passa `onde` e religa só o salto em que se escreveu; a tabela vem só nas colunas dela.
  tabelaLidaDe_(ss, nomeDosDados, 'salto', ['caixa do salto', 'alvo do salto', 'nome do salto']).forEach(function (l) {
    if (!l['caixa do salto'] || !l['alvo do salto']) return;
    if (onde && !tocaFaixa_(onde, String(l['caixa do salto']))) return;
    var nome = l['nome do salto'] ? String(l['nome do salto']) : '"' + String(l['salto']).replace(/"/g, '""') + '"';
    aba.getRange(String(l['caixa do salto'])).setFormula('=HYPERLINK("#gid=' + gid + '&range=' + l['alvo do salto'] + '"' + sep + nome + ')');
    n++;
  });
  return n;
}

/**
 * A caixa "Trocou por arma?" fica presa no valor de um Caminho anterior quando o jogador muda de
 * Caminho — o desconto já para de valer sozinho (só entra pros três não-marciais), mas a caixa
 * continuava mostrando "1 arma" ou "2 armas" mesmo depois de virar Bastião ou Vanguarda, o que
 * confunde. 17/09/2026, achado do Mizuki: volta pra "Não trocou" toda vez que o Caminho muda.
 */
function trocaArmaDoCaminho_(e, idx) {
  var cc = cel_(idx, 'caminho'), ca = cel_(idx, 'trocou por arma');
  if (!cc || !ca || cc !== e.range.getA1Notation()) return;
  e.range.getSheet().getRange(ca).setValue('Não trocou');
}

/**
 * As Trilhas dos Caminhos conjuradores que dão treino numa categoria de arma, no nível 2. Desde o livro
 * reconstruído (04/10/2026) são duas: Condutor Armado (Emanador, Arma Condutora) e Parceria (Evocador,
 * Treino de Combate). Qual categoria é decisão do jogador, então a ficha só avisa e deixa a caixa livre
 * pra ele escrever. 17/09/2026, pedido do Mizuki: aproveita a linha que tinha sobrado no Treinamento em
 * Armas. Só preenche se a caixa estiver vazia, pra não apagar o que já foi escrito; trocar de Trilha de
 * novo não limpa o que ficou.
 */
var TRILHAS_COM_CATEGORIA_ = {'Condutor Armado': ['Emanador', 'Arma Condutora'], 'Parceria': ['Evocador', 'Treino de Combate']};

function grupoDeArmaDaTrilha_(e, idx) {
  var ct = cel_(idx, 'trilha'), cg = cel_(idx, 'grupo de arma da trilha');
  if (!ct || !cg || ct !== e.range.getA1Notation()) return;
  var identidade = String(e.value || '');
  var p = SpreadsheetApp.getActive().getSheetByName('DADOS_PROGRESSAO');
  var herdada = p && p.getRange('K8').getValue() === 1;
  if (herdada) identidade = String(p.getRange('K4').getValue());
  var t = TRILHAS_COM_CATEGORIA_[identidade];
  if (!t) return;
  var cc = cel_(idx, 'caminho');
  if (!cc || (!herdada && String(e.range.getSheet().getRange(cc).getValue()) !== t[0])) return;
  var alvo = e.range.getSheet().getRange(cg);
  if (String(alvo.getValue() || '') === '') alvo.setValue('Escolha a categoria de arma (' + t[1] + ')');
}

/**
 * O nível sobe sozinho quando o XP muda, pela curva do capítulo 18: acha o maior nível cujo XP
 * acumulado cabe no que foi digitado, e põe o valor solto — sem fórmula, sem trava — porque mesa
 * que não usa XP sobe de nível na mão, e isso não pode ficar bloqueado. 17/09/2026, pedido do Mizuki.
 * Apagar a caixa de XP não mexe no nível: só some o número se alguém digitar outro no lugar.
 *
 * A tabela mora na DADOS, sob os rótulos "nível" e "xp acumulado", e quem escreve é a
 * ficha_automatica.py, a partir da curva de custo por degrau do catálogo (capítulo 18 do manual).
 */
function nivelPelaXP_(e, idx, lerDados) {
  var cx = cel_(idx, 'xp'), cn = cel_(idx, 'nivel');
  if (!cx || !cn || cx !== e.range.getA1Notation()) return;
  if (e.value === undefined || e.value === '') return;
  var xp = Number(e.value);
  if (isNaN(xp)) return;
  var dados = lerDados ? lerDados() : faixaDoMolde_(SpreadsheetApp.getActive().getSheetByName('DADOS')).getValues();
  for (var r = 0; r + 1 < dados.length; r++) {
    var cNiv = dados[r].indexOf('nível'), cXp = dados[r].indexOf('xp acumulado');
    if (cNiv < 0 || cXp < 0) continue;
    var melhor = null;
    for (var i = r + 1; i < dados.length && dados[i][cNiv] !== ''; i++) {
      if (Number(dados[i][cXp]) <= xp) melhor = dados[i][cNiv];
    }
    if (melhor !== null) e.range.getSheet().getRange(cn).setValue(melhor);
    return;
  }
}

/**
 * A Trilha que não é do Caminho novo volta para o texto de escolha. 17/09/2026, pedido do Mizuki: o
 * menu da Trilha já mostra só as do Caminho, mas a escolhida antes ficava na caixa. Trilha ainda não
 * escolhida fica como está.
 *
 * A conta mora no trilhaQueFica_, sem planilha em volta, e o regressao-delta.js roda ela no node.
 */
function trilhaQueFica_(tabela, caminho, trilha, vazio) {
  if (trilha === '' || trilha === vazio) return trilha;
  var dele = tabela.some(function (l) { return l.trilha === trilha && l.caminho === caminho; });
  return dele ? trilha : vazio;
}

function trilhaDoCaminho_(e, idx, dados) {
  var cc = cel_(idx, 'caminho'), ct = cel_(idx, 'trilha');
  if (!cc || !ct || cc !== e.range.getA1Notation()) return;
  var ss = SpreadsheetApp.getActive();
  // a tabela de menus da DADOS: o cabeçalho tem "Trilha", "Caminho da Trilha" e "menu de Trilha", e a
  // primeira linha do menu é o texto de escolha
  dados = dados || ss.getSheetByName('DADOS').getDataRange().getValues();
  for (var r = 0; r + 1 < dados.length; r++) {
    var cT = dados[r].indexOf('Trilha'), cC = dados[r].indexOf('Caminho da Trilha');
    var cM = dados[r].indexOf('menu de Trilha');
    if (cT < 0 || cC < 0 || cM < 0) continue;
    var tabela = [];
    for (var l = r + 1; l < dados.length && dados[l][cT]; l++) {
      tabela.push({ trilha: String(dados[l][cT]), caminho: String(dados[l][cC]) });
    }
    var progressao = ss.getSheetByName('DADOS_PROGRESSAO');
    if (progressao) progressao.getRange('AA2:AB22').getValues().forEach(function (l) {
      if (l[0]) tabela.push({trilha: String(l[0]), caminho: String(l[1])});
    });
    var caixa = ss.getSheetByName('FICHA').getRange(ct);
    var antes = String(caixa.getValue());
    var fica = trilhaQueFica_(tabela, String(e.value || ''), antes, String(dados[r + 1][cM]));
    if (fica !== antes) caixa.setValue(fica);
    return;
  }
}

/**
 * As cartas de Habilidades da seção 7 da FICHA, escritas do livro quando o Caminho ou a Trilha mudam (B37, 05/10/2026).
 * O Mizuki escolheu que a carta traga o livro e que o jogador possa apagar e escrever por cima ("B - mas dando
 * permissão para o jogador apagar o texto e colocar oq preferir"), e pôs as cartas numa coluna só, com a caixa do
 * texto esticando conforme a escolha ("Acompanha a Escolha, mas ainda tendo a caixa retratil da descrição").
 *
 * Por isso o nome e o texto são valor solto, e não fórmula, e a carta só é reescrita se estiver vazia ou ainda com um
 * texto do livro daquela carta (de qualquer Caminho ou Trilha). O que o jogador escreveu fica, e a nota da caixa
 * mostra o livro enquanto o texto dela não for o do livro. Apagar a carta deixa ela vazia (com o livro na nota); ela
 * volta a encher na próxima troca de Caminho ou de Trilha.
 *
 * A caixa estica: o linhasDoTexto_ conta as linhas pela largura de cada letra da Roboto 10, e o alturaDaCaixa_ divide
 * a altura pelas linhas da caixa. Escrever numa caixa também estica ela, e põe o livro na nota.
 *
 * A DADOS_AM publica o endereço do nome e do texto de cada carta, e o das caixas livres (habilidades.py). O livro e a
 * medida moram no Habilidades.gs, gerado pelo monta.py: são 200 KB, que no Ficha.gs passariam do teto. A carta de
 * Caminho procura primeiro a linha "Caminho com a Trilha" (o nível 7 do Pugilista mora na carta 7 do Incursor), e
 * depois a do Caminho.
 *
 * O texto do livro vem legível ("espaçar os paragrafos e talz"): o gerador já separa os parágrafos com uma linha em
 * branco, e o escreverTextoDoLivro_ põe os subtítulos em negrito, com texto rico.
 *
 * A conta mora no cartasDaFicha_, no habilidadeQueFica_, no notaDaCarta_, no negritosDoTexto_, no linhasDoTexto_ e no
 * alturaDaCaixa_, sem planilha em volta, e o regressao-delta.js roda todos no node.
 */
function habilidadeQueFica_(atual, autos, novo) {
  return (atual === '' || autos.indexOf(atual) >= 0) ? novo : atual;
}

function notaDaCarta_(texto, doLivro) {
  return (doLivro && texto !== doLivro) ? doLivro : '';
}

function cartasDaFicha_(livro, cartas, caminho, trilha, atuais, anteriores) {
  var acha = function (fonte, dono, nivel) {
    return livro.filter(function (l) { return l.fonte === fonte && l.dono === dono && l.nivel === nivel; })[0];
  };
  return cartas.map(function (c, i) {
    var fontes = c.fonte === 'Caminho' ? ['Caminho com a Trilha', 'Caminho'] : ['Trilha'];
    var linha = c.fonte === 'Caminho'
      ? (acha('Caminho com a Trilha', trilha, c.nivel) || acha('Caminho', caminho, c.nivel))
      : acha('Trilha', trilha, c.nivel);
    var daCarta = livro.filter(function (l) { return fontes.indexOf(l.fonte) >= 0 && l.nivel === c.nivel; });
    var nomes = daCarta.map(function (l) { return l.nome; }), textos = daCarta.map(function (l) { return l.texto; });
    if (anteriores && anteriores[i]) {
      nomes.push(anteriores[i][0]); textos.push(anteriores[i][1]);
    }
    var texto = habilidadeQueFica_(atuais[i].texto, textos, linha ? linha.texto : '');
    return {
      nome: habilidadeQueFica_(atuais[i].nome, nomes, linha ? linha.nome : ''),
      texto: texto,
      automatico: linha ? linha.nome : '',
      livro: linha ? linha.texto : '',
      titulos: linha ? linha.titulos : [],
      nota: notaDaCarta_(texto, linha ? linha.texto : '')
    };
  });
}

function linhasDoTexto_(texto, M) {
  var larg = function (t) {
    var x = 0;
    for (var i = 0; i < t.length; i++) x += (M.larguras[t[i]] === undefined ? M.media : M.larguras[t[i]]);
    return x;
  };
  var esp = M.larguras[' '], n = 0;
  String(texto).split('\n').forEach(function (par) {
    n++;
    var linha = null;
    par.split(' ').filter(function (p) { return p !== ''; }).forEach(function (p) {
      var w = larg(p);
      if (linha === null) linha = w;
      else if (linha + esp + w <= M.largura) linha += esp + w;
      else { n++; linha = w; }
    });
  });
  return n;
}

function alturaDaCaixa_(texto, M) {
  var total = String(texto) === '' ? 0 : linhasDoTexto_(texto, M) * M.linha + M.respiro;
  return Math.max(M.minima, Math.ceil(total / M.caixa));
}

/**
 * 08/10/2026: as caixas de texto que esticam fora das Habilidades. Do teste no Sheets: nas caixas de resistências e de
 * imunidades, "textos de aproximadamente 170 caracteres ficam cortados pela altura das caixas"; e o Legado do livro
 * passa de 500 letras, mais do que cabia na caixa dele da FICHA PESSOAL e no espelho da FICHA.
 *
 * Cada aba declara as dela no ABAS, em `esticam`, em grupos: os `gatilhos` (as caixas em que escrever dispara a
 * conta), a `aba` cujas linhas mudam de altura (pode ser outra: escrever o Legado na FICHA PESSOAL estica o espelho da
 * FICHA) e os `textos`, cada caixa com [a largura do texto em pixels, as células que formam o texto (lidas na aba em que
 * se escreveu), a primeira linha que estica, quantas linhas, e o fixo, que é a altura das linhas da caixa que não
 * mudam]. As caixas de um grupo podem dividir linhas (resistências e imunidades; a personalidade com a história e os
 * laços, no dossiê): todas as linhas do grupo partem da altura comum, e cada caixa, na ordem, aumenta as dela até o
 * texto caber. A altura só cresce de uma caixa para a outra, então nenhuma estraga a anterior.
 *
 * A conta das linhas é a das cartas (linhasDoTexto_), com a medida da Roboto 10 que mora no Habilidades.gs.
 */
function alturasQueEsticam_(caixas, textos, M, minima, pisos) {
  minima = minima === undefined ? M.minima : Math.max(M.minima, minima);
  var h = {};
  caixas.forEach(function (c) { for (var k = 0; k < c[3]; k++) h[c[2] + k] = Math.max(minima, pisos && pisos[c[2]+k] || 0); });
  caixas.forEach(function (c, i) {
    if (String(textos[i]) === '') return;
    var pede = linhasDoTexto_(textos[i], { largura: c[0], larguras: M.larguras, media: M.media }) * M.linha + M.respiro - (c[4] || 0);
    var tem = 0, k;
    for (k = 0; k < c[3]; k++) tem += h[c[2] + k];
    if (pede <= tem) return;
    var mais = Math.ceil((pede - tem) / c[3]);
    for (k = 0; k < c[3]; k++) h[c[2] + k] += mais;
  });
  return h;
}

/** Os textos de vários grupos que esticam numa leitura só: {m: valores exibidos, l1, c1} do retângulo que os cobre. */
function lerRetanguloDosTextos_(aba, grupos) {
  var fs = [];
  grupos.forEach(function (g) { g.textos.forEach(function (c) { c[1].forEach(function (a1) { var f = limitesA1_(a1); if (f) fs.push(f); }); }); });
  if (!fs.length) return { m: [], l1: 1, c1: 1 };
  var l1 = Math.min.apply(null, fs.map(function (f) { return f.l1; })), c1 = Math.min.apply(null, fs.map(function (f) { return f.c1; }));
  var l2 = Math.max.apply(null, fs.map(function (f) { return f.l2; })), c2 = Math.max.apply(null, fs.map(function (f) { return f.c2; }));
  return { m: aba.getRange(l1, c1, l2 - l1 + 1, c2 - c1 + 1).getDisplayValues(), l1: l1, c1: c1 };
}

function esticarCaixas_(e, nomeDaAba) {
  if (typeof MEDIDA_DAS_CARTAS_ === 'undefined') return 0;
  var spec = ABAS.filter(function (s) { return s.nome === nomeDaAba; })[0];
  if (!spec || !spec.esticam) return 0;
  // A CONFIGURAÇÃO pode ter milhares de caixas. Ler os limites da edição
  // uma vez evita chamar o serviço de planilhas para cada campo do catálogo.
  var l1 = e.range.getRow(), c1 = e.range.getColumn();
  var l2 = l1 + e.range.getNumRows() - 1, c2 = c1 + e.range.getNumColumns() - 1;
  var toca = function (a1) {
    var f = limitesA1_(a1);
    return f && l1 <= f.l2 && l2 >= f.l1 && c1 <= f.c2 && c2 >= f.c1;
  };
  var origem = e.range.getSheet(), ss = SpreadsheetApp.getActive(), n = 0;
  // Nas listas horizontais, linhas são compartilhadas por categorias.
  // Um único lote lê os textos de todos os painéis; a maior altura vence,
  // inclusive quando se limpa o texto da categoria que estava aberta.
  var valoresHorizontal = null;
  spec.esticam.forEach(function (x) {
    if (!x.gatilhos.some(toca)) return;
    // 26/10/2026 (2): na CONFIGURAÇÃO um grupo só tem as 271 caixas da aba, e escrever numa delas lia ~74 mil células e
    // regravava ~300 alturas (27 chamadas), estourando os 30 s. Quem se escreveu numa caixa só muda as linhas dela e,
    // em cadeia, as das caixas que dividem linha com essas: as outras linhas saem iguais da mesma conta. Então a conta
    // corre só nessas caixas, e a leitura e a gravação ficam nas linhas delas. Escrever fora de uma caixa faz tudo.
    var caixas = x.textos, local = null;
    if (spec.horizontal) {
      var dentro = caixas.filter(function (c) { return c[1].some(toca); });
      if (dentro.length) {
        var R = {}, mudou = true;
        dentro.forEach(function (c) { for (var k = 0; k < c[3]; k++) R[c[2] + k] = 1; });
        while (mudou) {
          mudou = false;
          caixas.forEach(function (c) {
            var t = false, k;
            for (k = 0; k < c[3] && !t; k++) t = !!R[c[2] + k];
            if (t) for (k = 0; k < c[3]; k++) if (!R[c[2] + k]) { R[c[2] + k] = 1; mudou = true; }
          });
        }
        caixas = caixas.filter(function (c) { return R[c[2]]; });
        local = lerRetanguloDosTextos_(origem, [{ textos: caixas }]);
      }
    }
    // 26/10/2026: o retângulo dos textos dos grupos tocados, não a aba inteira (~95 mil células na CONFIGURAÇÃO)
    if (spec.horizontal && !local && !valoresHorizontal) valoresHorizontal = lerRetanguloDosTextos_(origem, spec.esticam.filter(function (g) { return g.gatilhos.some(toca); }));
    var alvo = x.aba === nomeDaAba ? origem : ss.getSheetByName(x.aba);
    if (!alvo) return;
    var lidos = local || valoresHorizontal;
    var textos = caixas.map(function (c) {
      return c[1].map(function (a1) {
        if (!lidos) return String(origem.getRange(a1).getDisplayValue());
        var f = limitesA1_(a1), linha = lidos.m[f.l1 - lidos.l1];
        return String(linha ? linha[f.c1 - lidos.c1] : '');
      })
                 .filter(function (t) { return t !== ''; }).join(' · ');
    });
    var h = alturasQueEsticam_(caixas, textos, MEDIDA_DAS_CARTAS_, x.minima, pisosDaAba_(spec));
    // 26/10/2026 (4): numa célula só, com o texto de antes na mão (e.oldValue), a mesma conta com ele diz se alguma
    // altura muda; se nenhuma muda, não grava nada (gravar e o flush do fim custavam ~3-4 s medidos na cópia).
    if (local && l1 === l2 && c1 === c2) {
      var a1Editada = e.range.getA1Notation(), achou = false;
      var antes = caixas.map(function (c, i) {
        if (c[1].indexOf(a1Editada) < 0) return textos[i];
        achou = true;
        return c[1].map(function (a1) {
          if (a1 === a1Editada) return String(e.oldValue === undefined || e.oldValue === null ? '' : e.oldValue);
          var f = limitesA1_(a1), linha = lidos.m[f.l1 - lidos.l1];
          return String(linha ? linha[f.c1 - lidos.c1] : '');
        }).filter(function (t) { return t !== ''; }).join(' · ');
      });
      if (achou) {
        var hAntes = alturasQueEsticam_(caixas, antes, MEDIDA_DAS_CARTAS_, x.minima, pisosDaAba_(spec));
        if (Object.keys(h).every(function (l) { return h[l] === hAntes[l]; })) { n++; return; }
      }
    }
    // as linhas seguidas de mesma altura vão numa chamada só
    var linhas = Object.keys(h).map(Number).sort(function (a, b) { return a - b; });
    for (var i = 0; i < linhas.length;) {
      var f = i;
      while (f + 1 < linhas.length && linhas[f + 1] === linhas[f] + 1 && h[linhas[f + 1]] === h[linhas[i]]) f++;
      alvo.setRowHeights(linhas[i], f - i + 1, h[linhas[i]]);
      i = f + 1;
    }
    n++;
  });
  return n;
}

// 27/11/2026: as alturas que o salarioCriarPainel_ (Salarios.gs) dá às linhas do painel 14 da CONFIGURAÇÃO (K35:Q95).
// Na CONFIGURAÇÃO horizontal a altura de uma linha vale para todos os painéis lado a lado, e os cartões de Família
// dividem estas linhas. A tabela mora aqui, e não no Salarios.gs, porque ele é conferido contra a cadeia de migrações
// das oficiais (r53/testes/salario_lote.js); a regressao-construir.js confere que ela bate com o que o instalador grava.
var ALTURAS_DO_SALARIO_ = {36: 38, 38: 30, 39: 30, 40: 30, 41: 30, 42: 30, 43: 30, 44: 30, 46: 54, 48: 30, 49: 30, 50: 30,
  69: 30, 70: 30, 71: 30, 72: 30, 74: 54, 76: 48};

// Na aba horizontal a altura de cada linha não desce da que a montagem deu; na CONFIGURAÇÃO com o salário, nem da dele.
function pisosDaAba_(spec) {
  if (!spec.horizontal) return null;
  if (spec.nome !== 'CONFIGURAÇÃO' || typeof instalarSalarios !== 'function') return spec.alturas;
  var p = {}, s = ALTURAS_DO_SALARIO_, k;
  for (k in spec.alturas) p[k] = spec.alturas[k];
  for (k in s) p[k] = Math.max(p[k] || 0, s[k]);
  return p;
}

// os trechos do texto que vão em negrito: as linhas que são subtítulo do livro, [início, fim] de cada uma
function negritosDoTexto_(texto, titulos) {
  var out = [], ini = 0;
  String(texto).split('\n').forEach(function (l) {
    if (l !== '' && titulos.indexOf(l) >= 0) out.push([ini, ini + l.length]);
    ini += l.length + 1;
  });
  return out;
}

// o texto do livro na carta: texto rico, com os subtítulos em negrito ("deixar de forma legivel", 05/10/2026)
function escreverTextoDoLivro_(celula, texto, titulos) {
  var negrito = SpreadsheetApp.newTextStyle().setBold(true).build();
  var rico = SpreadsheetApp.newRichTextValue().setText(texto);
  negritosDoTexto_(texto, titulos).forEach(function (t) { rico.setTextStyle(t[0], t[1], negrito); });
  celula.setRichTextValue(rico.build());
}

/** A faixa da aba de dados que vai da primeira à última destas colunas (cabeçalho na linha 1 do molde). Sem molde, a aba toda. */
function colunasDoMolde_(aba, nomes) {
  var nome = aba.getName(), spec = typeof ABAS === 'undefined' ? null : ABAS.filter(function (s) { return s.nome === nome; })[0];
  var cols = spec ? nomes.map(function (n) {
    var t = spec.vals.filter(function (t) { return t[0] === 1 && t[2] === n; })[0];
    return t ? t[1] : 0;
  }) : [];
  if (!spec || cols.indexOf(0) >= 0) return aba.getDataRange();
  var c1 = Math.min.apply(null, cols), c2 = Math.max.apply(null, cols);
  return aba.getRange(1, c1, spec.rows, c2 - c1 + 1);
}

// as cartas e as caixas livres que a DADOS_AM publica: [{fonte, nivel, nome, texto, linha}] e [{texto, linha}]
function cartasDaDadosAm_(ss) {
  // 26/10/2026: só as colunas das cartas, pelo cabeçalho do molde (a aba inteira custava ~4,5 s a mais)
  var v = colunasDoMolde_(ss.getSheetByName(DADOS_DA_AMALDICOADA_),
    ['habilidade: carta', 'nível da carta', 'célula do nome', 'célula do texto', 'célula do texto livre']).getValues(), h = v[0];
  var cC = h.indexOf('habilidade: carta'), cN = h.indexOf('nível da carta');
  var cNm = h.indexOf('célula do nome'), cTx = h.indexOf('célula do texto'), cL = h.indexOf('célula do texto livre');
  if (cC < 0 || cN < 0 || cNm < 0 || cTx < 0 || cL < 0) return null;
  var linhaDe = function (a1) { return Number(String(a1).replace(/^[A-Z]+/, '')); };
  var cartas = [], livres = [];
  for (var r = 1; r < v.length && v[r][cC] !== ''; r++) {
    cartas.push({ fonte: String(v[r][cC]).split(' ')[0], nivel: Number(v[r][cN]), nome: String(v[r][cNm]),
                  texto: String(v[r][cTx]), linha: linhaDe(v[r][cTx]) });
  }
  for (var l = 1; l < v.length && v[l][cL] !== ''; l++) livres.push({ texto: String(v[l][cL]), linha: linhaDe(v[l][cL]) });
  return { cartas: cartas, livres: livres };
}

/**
 * 26/10/2026 (3): medido na cópia, refazer as cartas a cada edição nas habilidades custom da CONFIGURAÇÃO levava
 * 13,7–16 s, e com as caixas que esticam a edição passava dos 30 s. Só que o texto custom só entra nas cartas quando a
 * FICHA usa o Caminho (ou a Trilha) custom: é o que diz o DADOS_PROGRESSAO!K7 (K8 para a Trilha), e o
 * livroDasCartas_ ignora esse texto com a marca em 0. Então, numa edição só dentro dos textos e nomes das habilidades
 * por nível (AK50:AX64; o Caminho até a AR, a Trilha da AS em diante) do lado sem uso, as cartas ficam como estão.
 * O nome do Caminho e da Trilha custom e o resto da aba seguem refazendo as cartas sempre.
 */
function habilidadeCustomForaDeUso_(e) {
  var r = e.range, l1 = r.getRow(), c1 = r.getColumn(), l2 = l1 + r.getNumRows() - 1, c2 = c1 + r.getNumColumns() - 1;
  if (l1 < 50 || l2 > 64 || c1 < 37 || c2 > 50) return false;
  var k = marcasCustom_(), lados = [];
  if (!k) return false;
  if (c1 <= 44) lados.push(k[0]);
  if (c2 >= 45) lados.push(k[1]);
  return lados.every(function (x) { return x !== 1; });
}

/**
 * 26/10/2026 (5): as marcas DADOS_PROGRESSAO!K7:K8 ([Caminho, Trilha]) guardadas nas propriedades do documento. Lê-las
 * custava ~3,6 s (outra aba) em toda edição das habilidades custom; elas só mudam com o Caminho e a Trilha da FICHA e
 * com o nome e os campos do Caminho e da Trilha custom na CONFIGURAÇÃO, e o r53LivreMarcar_ (atalho_livre.gs) apaga a
 * guardada numa edição nessas células (o mapa delas sai das fórmulas, como o do Amparo). Sem guardada, como numa cópia
 * nova (as propriedades não vão junto), lê a planilha e guarda.
 */
var MARCAS_CUSTOM_PROP_ = 'r53_marcas_custom';
function marcasCustom_() {
  var props = PropertiesService.getDocumentProperties(), guardada = props.getProperty(MARCAS_CUSTOM_PROP_);
  if (guardada) {
    try {
      var g = JSON.parse(guardada);
      if (g && g.length === 2 && typeof g[0] === 'number' && typeof g[1] === 'number') return g;
    } catch (err) { console.log('marcas custom: ' + err.message); }
  }
  var p = SpreadsheetApp.getActive().getSheetByName('DADOS_PROGRESSAO');
  if (!p) return null;
  var k = p.getRange('K7:K8').getValues().map(function (l) { return Number(l[0]); });
  props.setProperty(MARCAS_CUSTOM_PROP_, JSON.stringify(k));
  return k;
}

// Textos custom entram nas mesmas nove cartas e conservam a edição manual.
function livroDasCartas_(ss, caminho, trilha) {
  var livro = HABILIDADES_DO_LIVRO_.slice(), p = ss.getSheetByName('DADOS_PROGRESSAO');
  var flags = p ? p.getRange('K7:K8').getValues().map(function (l) { return Number(l[0]); }) : [0, 0];
  if (p && flags.indexOf(1) >= 0) p.getRange('BE2:BH61').getValues().forEach(function (l) {
    if (flags[l[0] === 'Caminho' ? 0 : 1] === 1 && l[2] !== '') livro.push({fonte: l[0], nivel: Number(l[1]),
      dono: l[0] === 'Caminho' ? caminho : trilha, nome: String(l[2]),
      texto: String(l[3]), titulos: []});
  });
  return livro;
}

function habilidadesDaFicha_(e, idx, forcar) {
  var cc = cel_(idx, 'caminho'), ct = cel_(idx, 'trilha'), a1 = e.range.getA1Notation();
  if (!cc || !ct || (!forcar && a1 !== cc && a1 !== ct)) return;
  if (typeof HABILIDADES_DO_LIVRO_ === 'undefined') {
    SpreadsheetApp.getActive().toast('Falta o arquivo Habilidades no Apps Script: as cartas da seção 7 não foram ' +
                                     'escritas. Veja o COMO-SUBIR.', 'Habilidades', 8);
    return;
  }
  var ss = SpreadsheetApp.getActive(), ficha = ss.getSheetByName('FICHA'), D = cartasDaDadosAm_(ss);
  if (!D) return;
  // Ler as nove cartas célula por célula, e regravar toda nota vazia, fazia
  // a escolha de Caminho ultrapassar os 30 s do gatilho simples no Sheets.
  // 26/10/2026: e ler a FICHA inteira (valores e notas) custava ~9 s; basta o retângulo das células usadas.
  var usadas = [cc, ct];
  D.cartas.forEach(function (c) { usadas.push(c.nome, c.texto); });
  var caixa = usadas.map(limitesA1_);
  var l0 = Math.min.apply(null, caixa.map(function (f) { return f.l1; })), c0 = Math.min.apply(null, caixa.map(function (f) { return f.c1; }));
  var grade = ficha.getRange(l0, c0, Math.max.apply(null, caixa.map(function (f) { return f.l2; })) - l0 + 1,
    Math.max.apply(null, caixa.map(function (f) { return f.c2; })) - c0 + 1);
  var valores = grade.getValues(), notas = grade.getNotes();
  var le = function (matriz, a1) {
    var f = limitesA1_(a1), linha = matriz[f.l1 - l0], v = linha && linha[f.c1 - c0];
    return v === undefined || v === null ? '' : String(v);
  };
  var caminho = le(valores, cc), trilha = le(valores, ct);
  var atuais = D.cartas.map(function (c) {
    return { nome: le(valores, c.nome), texto: le(valores, c.texto) };
  });
  var progressao = ss.getSheetByName('DADOS_PROGRESSAO');
  var anteriores = progressao ? progressao.getRange('CB2:CC10').getValues() : null;
  var cartas = cartasDaFicha_(livroDasCartas_(ss, caminho, trilha), D.cartas, caminho, trilha, atuais, anteriores);
  cartas.forEach(function (n, i) {
    var c = D.cartas[i];
    if (n.nome !== atuais[i].nome) ficha.getRange(c.nome).setValue(n.nome);
    if (n.texto !== atuais[i].texto) {
      if (n.texto !== '' && n.texto === n.livro) escreverTextoDoLivro_(ficha.getRange(c.texto), n.texto, n.titulos);
      else ficha.getRange(c.texto).setValue(n.texto);
    }
    if (le(notas, c.texto) !== n.nota) ficha.getRange(c.texto).setNote(n.nota);
    // Texto mantido já tem a altura ajustada pela edição anterior. Evita
    // regravar nove alturas ao escolher uma opção custom sem cartas do livro.
    if (n.texto !== atuais[i].texto)
      ficha.setRowHeights(c.linha, MEDIDA_DAS_CARTAS_.caixa, alturaDaCaixa_(n.texto, MEDIDA_DAS_CARTAS_));
  });
  var autos = cartas.map(function (n) { return [n.automatico, n.livro]; });
  if (progressao && JSON.stringify(autos) !== JSON.stringify(anteriores))
    progressao.getRange('CB2:CC10').setValues(autos);
}

// o jogador escreveu numa caixa de texto das Habilidades: a caixa estica, e a nota mostra o livro se o texto mudou
function caixaDeHabilidadeEditada_(e) {
  // as caixas das Habilidades começam na coluna D (a C1 do habilidades.py): edição em outra coluna nem lê a DADOS_AM
  if (e.range.getColumn() !== 4 || typeof HABILIDADES_DO_LIVRO_ === 'undefined') return;
  var ss = SpreadsheetApp.getActive(), ficha = ss.getSheetByName('FICHA'), D = cartasDaDadosAm_(ss);
  if (!D) return;
  var r = e.range.getRow(), carta = D.cartas.filter(function (c) { return c.linha === r; })[0];
  var livre = D.livres.filter(function (c) { return c.linha === r; })[0], alvo = carta || livre;
  if (!alvo) return;
  var texto = String(ficha.getRange(alvo.texto).getValue());
  ficha.setRowHeights(alvo.linha, MEDIDA_DAS_CARTAS_.caixa, alturaDaCaixa_(texto, MEDIDA_DAS_CARTAS_));
  if (!carta) return;
  var idx = indiceEstatico_() || indice(), cc = cel_(idx, 'caminho'), ct = cel_(idx, 'trilha');
  var i = D.cartas.indexOf(carta), atuais = D.cartas.map(function (c) { return { nome: '', texto: '' }; });
  var caminho = String(ficha.getRange(cc).getValue()), trilha = String(ficha.getRange(ct).getValue());
  var n = cartasDaFicha_(livroDasCartas_(ss, caminho, trilha), D.cartas, caminho, trilha, atuais)[i];
  ficha.getRange(carta.texto).setNote(notaDaCarta_(texto, n.livro));
}

/**
 * As perícias fixas do Caminho, marcadas quando o jogador escolhe o Caminho. 17/09/2026, pedido do
 * Mizuki. O livro fixa duas perícias por Caminho e deixa ofício e Teste de Resistência à escolha, então
 * só perícia é marcada. As do Caminho de antes são desmarcadas, a não ser que o novo também as fixe.
 *
 * A conta mora no periciasDoCaminho_, sem planilha em volta, e o regressao-delta.js roda ela no node.
 */
function periciasDoCaminho_(tabela, novo, velho) {
  var fixas = function (nome) {
    var linha = tabela.filter(function (l) { return l.caminho === nome; })[0];
    return linha ? linha.pericias.filter(function (p) { return p; }) : [];
  };
  var marcar = fixas(novo);
  var desmarcar = fixas(velho).filter(function (p) { return marcar.indexOf(p) < 0; });
  return { marcar: marcar, desmarcar: desmarcar };
}

function marcarPericiasDoCaminho_(e, idx, dados) {
  var cc = cel_(idx, 'caminho');
  if (!cc || cc !== e.range.getA1Notation()) return;
  var ss = SpreadsheetApp.getActive();
  // a tabela dos Caminhos da DADOS: a linha do cabeçalho tem "Caminho" e as colunas "perícia fixa"
  dados = dados || ss.getSheetByName('DADOS').getDataRange().getValues();
  var tabela = [];
  for (var r = 0; r < dados.length && !tabela.length; r++) {
    var c0 = dados[r].indexOf('Caminho');
    if (c0 < 0) continue;
    var cols = [];
    dados[r].forEach(function (v, c) { if (String(v).indexOf('perícia fixa') === 0) cols.push(c); });
    if (!cols.length) continue;
    for (var l = r + 1; l < dados.length && dados[l][c0]; l++) {
      tabela.push({ caminho: dados[l][c0], pericias: cols.map(function (c) { return dados[l][c]; }) });
    }
  }
  var progressao = ss.getSheetByName('DADOS_PROGRESSAO');
  if (progressao) tabela = progressao.getRange('M2:S8').getValues().filter(function (l) { return l[0] !== ''; })
    .map(function (l) { return {caminho: l[0], pericias: [l[5],l[6]]}; });
  var plano = periciasDoCaminho_(tabela, e.value, e.oldValue);
  var ficha = ss.getSheetByName('FICHA');
  var vals = ficha.getDataRange().getValues();
  var poe = function (nome, marcado) {
    for (var i = 0; i < vals.length; i++) {
      var j = vals[i].map(function (v) { return String(v).trim(); }).indexOf(nome);
      // o treino fica duas colunas antes do nome, e é caixa de seleção
      if (j >= 2 && typeof vals[i][j - 2] === 'boolean') {
        var cel = ficha.getRange(i + 1, j - 1);
        cel.setValue(marcado);
        // 17/09/2026, pedido do Mizuki: a nota diz de onde veio, pra nao confundir com marcada a mao
        cel.setNote(marcado ? 'Treinado pelo Caminho ' + e.value : '');
        return;
      }
    }
    // Uma perícia custom fixa precisa primeiro ocupar uma linha própria da FICHA.
    if (!marcado || !progressao) return;
    var definidas = progressao.getRange('AV2:AV132').getValues().map(function (l) { return l[0]; });
    if (definidas.indexOf(nome) < 0) return;
    var lugares = progressao.getRange('BD2:BD24').getValues().map(function (l) { return l[0]; });
    for (var n = 0; n < lugares.length; n++) {
      if (!lugares[n]) continue;
      var escolha = ficha.getRange(String(lugares[n]));
      if (escolha.getValue() !== '') continue;
      escolha.setValue(nome);
      var treino = ficha.getRange(escolha.getRow(), escolha.getColumn()-2);
      treino.setValue(true).setNote('Treinado pelo Caminho ' + e.value);
      return;
    }
  };
  plano.desmarcar.forEach(function (p) { poe(p, false); });
  plano.marcar.forEach(function (p) { poe(p, true); });
}

/**
 * A conta da caixinha de +/-, sem planilha nenhuma em volta.
 *
 * Ela mora separada porque e o unico lugar do projeto onde duas decisoes se
 * encontram: a A4 (a caixinha) e a A2 (a temporaria gasta primeiro). O
 * regressao-delta.js roda esta funcao contra o exemplo publicado no
 * manual-temporario.md, e o Apps Script nao pode ser testado de fora.
 *
 * Perda come a temporaria antes de tocar a reserva. Ganho nao devolve
 * temporaria: ela e um extra por cima, e quem concede e a fonte, no campo
 * TEMP. Quem toma dano com `Rasga Escudo` -- que ignora a temporaria -- edita
 * a reserva na mao; a A4 mantem o atual editavel exatamente para isso.
 */
// BEGIN RECURSOS_DELTA (r53/recursos_delta.gs)
/** ±: usa o valor do evento entregue; a trava serializa somente estes ajustes.
 * Não reconstrói eventos descartados pelo Google nem ordena eventos fora de ordem.
 * x = {d:delta,a:atual,m:max,t:temp,cheio:atual vazio significa máximo}.
 * Sempre consome o caminho, mesmo numa falha: não repetir uma gravação parcial.
 */
function r53DeltaExecutar_(e, x, calcular) {
  var trava, passo = null, presa = false, escreveu = false, enviou = false;
  var aba = e.range.getSheet();
  try {
    var unica = e.range.getNumRows() === 1 && e.range.getNumColumns() === 1;
    // Uma exclusão antiga não deve consumir a entrada que chegou depois dela.
    if (unica && e.value === undefined && e.oldValue !== undefined) return true;
    var evento = unica && e.value !== undefined;
    if (evento) {
      passo = Number(e.value);
      // No pt-BR, o evento pode trazer o texto com vírgula, mesmo quando a célula é numérica.
      if (isNaN(passo) && typeof e.value === 'string' &&
          /^[+-]?\d+(?:\.\d{3})*,\d+$/.test(e.value.trim()) &&
          (e.source || aba.getParent()).getSpreadsheetLocale() === 'pt_BR') {
        passo = Number(e.value.trim().replace(/\./g, '').replace(',', '.'));
      }
    }
    if (evento && (!isFinite(passo) || !passo)) return true;
    trava = LockService.getDocumentLock();
    // Dá tempo para o desconto anterior gravar, com espera limitada no onEdit.
    if (!trava || !trava.tryLock(12000)) throw Error('outro ajuste de recurso ainda está em execução');
    presa = true;
    var enderecos = [x.d, x.a, x.m].concat(x.t ? [x.t] : []);
    var pos = enderecos.map(function (a) {
      var m = /^([A-Z]+)([0-9]+)$/.exec(a), c = 0;
      if (!m) throw Error('endereço de recurso inválido');
      for (var i = 0; i < m[1].length; i++) c = c * 26 + m[1].charCodeAt(i) - 64;
      return [Number(m[2]), c];
    });
    var ls = pos.map(function (p) { return p[0]; }), cs = pos.map(function (p) { return p[1]; });
    var l = Math.min.apply(null, ls), c = Math.min.apply(null, cs);
    var v = aba.getRange(l, c, Math.max.apply(null, ls)-l+1, Math.max.apply(null, cs)-c+1).getValues();
    var q = function (i) { return v[pos[i][0]-l][pos[i][1]-c]; };
    var comandoAtual = Number(q(0));
    if (!evento) passo = comandoAtual;
    if (!isFinite(passo) || !passo) return true;
    var max = q(2), atual = q(1);
    var antes = x.t ? Math.max(0, Number(q(3)) || 0) : 0;
    if (x.cheio && (atual === '' || atual === null)) atual = Number(max) || 0;
    var fim = calcular(atual, max, antes, passo);
    escreveu = true;
    aba.getRange(x.a).setValue(fim.atual);
    if (x.t && fim.temp !== antes) aba.getRange(x.t).setValue(fim.temp);
    // Usa a leitura sob a trava, antes de escrever. Reler depois das escritas
    // força um envio intermediário ao Sheets e prolonga a contenção.
    if (comandoAtual === passo) aba.getRange(x.d).clearContent();
    SpreadsheetApp.flush();
    enviou = true;
  } catch (err) {
    console.log('ajuste ±: ' + err.message);
    try {
      var alvo = aba.getName() + '!' + x.d;
      var ajuste = passo !== null && isFinite(passo) ? 'Ajuste ' + passo + ' em ' + alvo : 'Ajuste em ' + alvo;
      var mensagem = escreveu ? ajuste + ' pode ter sido aplicado parcialmente. Confira os saldos antes de repetir.' :
        ajuste + ' não aplicado. Confira os saldos e repita esse ajuste se necessário.';
      (e.source || SpreadsheetApp.getActive()).toast(mensagem, 'Recursos', 10);
    } catch (aviso) { console.log('aviso ±: ' + aviso.message); }
  } finally {
    if (presa) {
      // Uma falha parcial também precisa ser enviada antes de liberar a trava.
      try { if (escreveu && !enviou) SpreadsheetApp.flush(); }
      catch (envio) { console.log('envio ±: ' + envio.message); }
      try { trava.releaseLock(); }
      catch (liberar) { console.log('trava ±: ' + liberar.message); }
    }
  }
  return true;
}
// END RECURSOS_DELTA
function aplicaPasso_(atual, max, temp, passo) {
  atual = Number(atual) || 0;
  var maximoZero = max === 0 || (typeof max === 'string' && max.trim() !== '' && Number(max) === 0);
  max = Number(max) || 0;
  temp = Math.max(0, Number(temp) || 0);
  passo = Number(passo) || 0;
  // Fração (R68, Arredondamento): o ganho arredonda para baixo e a perda para cima; o ganho abaixo de 1 vale 1.
  if (passo !== Math.floor(passo)) passo = passo > 0 && passo < 1 ? 1 : Math.floor(passo);

  var novo = atual;
  if (passo < 0) {
    var comido = Math.min(temp, -passo);
    temp = temp - comido;
    novo = atual - (-passo - comido);
  } else {
    novo = atual + passo;
  }
  return {
    atual: Math.max(0, max || maximoZero ? Math.min(novo, max) : novo),
    temp: temp
  };
}

/**
 * O teto do campo TEMP, sem planilha nenhuma em volta. É o B19.
 *
 * Decisão A2: a temporária tem teto de metade do máximo. A metade arredonda
 * para baixo, porque o manual arredonda contra quem ganha, e o que se ganha
 * nunca fica abaixo de 1. Campo vazio continua vazio, e sem máximo declarado
 * não há teto para aplicar.
 *
 * O "fica a maior" da A2 não mora aqui: quem digita a temporária pode estar
 * trocando de fonte ou zerando no fim da cena, e o script não sabe qual.
 */
function tetoTemp_(valor, max, preservarIntegridade) {
  if (valor === '' || valor === null || valor === undefined) return valor;
  var v = Number(valor);
  if (isNaN(v)) return valor;
  v = Math.max(0, v);
  var maximoZero = max === 0 || (typeof max === 'string' && max.trim() !== '' && Number(max) === 0);
  if (maximoZero && !preservarIntegridade) return 0;
  max = Number(max) || 0;
  if (max <= 0) return v;
  var teto = Math.max(1, Math.floor(max / 2));
  return Math.min(v, teto);
}

/** Prende no teto o TEMP digitado à mão. A caixinha de ± só desce a temporária. */
function prenderTemp_(e, idx) {
  var aba = e.range.getSheet(), campos;
  if (idx) {
    campos = ['vida', 'energia', 'integridade'].map(function (r) {
      return [cel_(idx, r + '_temp'), cel_(idx, r + '_max'), r === 'integridade'];
    });
  } else {
    var spec = ABAS.filter(function (s) { return s.nome === ABA_INVOCACOES_; })[0];
    campos = (spec && spec.redutores || []).map(function (r) {
      return [r[2], r[3], false];
    });
  }

  // Só limitar as âncoras editadas. A seleção pode também conter outras entradas.
  var tocados = campos.filter(function (c) {
    return c[0] && c[1] && tocaFaixa_(e.range, c[0]);
  });
  if (!tocados.length) return;
  var enderecos = tocados.reduce(function (lista, c) { return lista.concat(c.slice(0, 2)); }, []);
  var valores = lerCelulas_(aba, enderecos);
  tocados.forEach(function (c) {
    var antes = valores[c[0]];
    var depois = tetoTemp_(antes, valores[c[1]], c[2]);
    if (depois !== antes) aba.getRange(c[0]).setValue(depois);
  });
}

/**
 * Decisão A4: digita -9 na caixinha, o script aplica no atual e limpa.
 * O atual continua editável à mão — sem sinal o gatilho não roda, e sem isso
 * a ficha viraria pedra no meio da sessão.
 *
 * Decisão A2: o passo negativo come a temporária antes da reserva, e o campo
 * TEMP desce junto. Sem isso a caixinha descontava direto da vida e a
 * temporária ficava parada na tela, valendo nada.
 */
function aplicarDelta_(e, idx) {
  ['vida', 'energia', 'integridade'].forEach(function (r) {
    var cd = cel_(idx, r + '_delta');
    if (!cd || cd !== e.range.getA1Notation()) return;
    r53DeltaExecutar_(e, { d: cd, a: cel_(idx, r), m: cel_(idx, r + '_max'), t: cel_(idx, r + '_temp') }, aplicaPasso_);
  });
}

/**
 * 09/10/2026 (B43): o descanso. O Mizuki: "Problema q tem tipos, ficaria na ficha e como fariamos?". Um menu na FICHA,
 * embaixo das barras, com os quatro tipos do livro (curto ou longo, em lugar propício ou fora). Escolher um deles faz a
 * conta do capítulo Dano e Recuperação nas caixas, devolve o menu ao convite, escreve ao lado o que mudou e avisa.
 *
 *   curto, em lugar propício   +25% do PE máximo
 *   curto, fora                +25%, +15%, +5% ou nada, pelo degrau de Exaustão (0, 1, 2, 3)
 *   longo, em lugar propício   vida, PE e Integridade voltam ao máximo; as Sequelas são desmarcadas e a Exaustão sai
 *   longo, fora                vida e PE vão à metade do máximo, se estiverem abaixo; a Integridade volta ao máximo;
 *                              as Sequelas são desmarcadas, e a Exaustão fica
 *
 * A recuperação do curto arredonda para baixo, com mínimo 1 quando a fração é positiva, e não passa do máximo. A metade
 * do longo arredonda para baixo, com mínimo 1, e "não se soma ao saldo nem reduz uma reserva que já esteja acima".
 *
 * A vida temporária, os usos por dia e as condições ficam com o jogador. Até o livro R50 Insistir custava vida máxima,
 * e o aviso lembrava de zerar o Buff/Debuff da vida; no R50 o custo saiu, e o aviso também (B46, 14/10/2026).
 *
 * 14/10/2026 (B46): as Sequelas viraram três caixinhas de marcar ('sequela 1' a 'sequela 3' no índice). A conta continua
 * a mesma, num número: o descanso lê quantas estão marcadas e, no longo, desmarca as três (o livro: "resolva primeiro a
 * recuperação ... depois, remova todas as Sequelas").
 *
 * A conta mora no contaDoDescanso_ e o texto no textoDoDescanso_, sem planilha em volta: a regressao-construir.js roda
 * os dois com os exemplos do livro.
 */
var SEM_DESCANSO_ = 'Escolha o descanso';
var DESCANSOS_ = {
  'Curto · lugar propício': { longo: false, propicio: true },
  'Curto · fora': { longo: false, propicio: false },
  'Longo · lugar propício': { longo: true, propicio: true },
  'Longo · fora': { longo: true, propicio: false }
};
var PE_DO_DESCANSO_CURTO_ = [25, 15, 5, 0];   // % do PE máximo, pelo degrau de Exaustão, fora de lugar propício

/** Calcula o descanso a partir dos recursos e das capacidades de Origem já selecionadas. */
function regraDoDescanso_(tipo, s) {
  var d = DESCANSOS_[tipo];
  return d ? { longo: d.longo, propicio: d.propicio || s.existenciaArtificial === true } : null;
}

function contaDoDescanso_(tipo, s) {
  var d = regraDoDescanso_(tipo, s);
  if (!d) return null;
  var n = function (x) { return Number(x) || 0; };
  var fim = { vida: n(s.vida), pe: n(s.pe), integ: n(s.integ), sequelas: n(s.sequelas),
              exaustao: Math.max(0, Math.min(PE_DO_DESCANSO_CURTO_.length - 1, n(s.exaustao))) };
  var vidaMax = n(s.vidaMax), peMax = n(s.peMax), integMax = n(s.integMax);
  if (!d.longo) {
    var pct = d.propicio && s.recuperacaoAbundante ? 40 : PE_DO_DESCANSO_CURTO_[d.propicio ? 0 : fim.exaustao];
    var ganho = Math.floor(peMax * pct / 100);
    if (ganho < 1 && peMax * pct > 0) ganho = 1;
    // Fôlego só complementa uma recuperação permitida; não vence a proibição do grau 3.
    if (pct > 0 && s.folegoRecuperado) ganho += Math.max(0, Math.floor(n(s.classeDisponivel)));
    if (peMax > 0) fim.pe = Math.max(fim.pe, Math.min(peMax, fim.pe + ganho));
    return fim;
  }
  var metade = function (max) { return Math.max(1, Math.floor(max / 2)); };
  if (vidaMax > 0) {
    if (!s.exaurido) {
      fim.vida = d.propicio ? vidaMax : Math.max(fim.vida, metade(vidaMax));
    } else if (d.propicio) {
      var ganhoVida = Math.max(1, Math.floor(vidaMax / 4));
      fim.vida = Math.max(fim.vida, Math.min(vidaMax, fim.vida + ganhoVida));
    }
  }
  if (peMax > 0) fim.pe = d.propicio ? peMax : Math.max(fim.pe, metade(peMax));
  if (integMax > 0) fim.integ = integMax;
  fim.sequelas = 0;
  if (d.propicio) fim.exaustao = 0;
  return fim;
}

/** O que o descanso mudou, numa linha: é o que fica escrito ao lado do menu e o que o aviso diz. */
function textoDoDescanso_(tipo, antes, fim) {
  var d = regraDoDescanso_(tipo, antes);
  var partes = [(d.longo ? 'Longo' : 'Curto') + (d.propicio ? ', em lugar propício' : ', fora de lugar propício')];
  if (antes.existenciaArtificial && !DESCANSOS_[tipo].propicio)
    partes.push('Existência Artificial: local tratado como propício');
  [['vida', 'vida'], ['PE', 'pe'], ['Integridade', 'integ'], ['Sequelas', 'sequelas'], ['Exaustão', 'exaustao']].forEach(function (p) {
    if (antes[p[1]] !== fim[p[1]]) partes.push(p[0] + ' ' + antes[p[1]] + ' → ' + fim[p[1]]);
  });
  if (d.longo && !d.propicio && fim.exaustao > 0) partes.push('Exaustão fica em ' + fim.exaustao);
  if (partes.length === 1) partes.push('nada mudou');
  return partes.join(' · ');
}

/** O menu do descanso foi escolhido: aplica, registra, devolve o menu ao convite e avisa. Devolve true se descansou. */
function r53DescansarComQueda(tipo, queda, jaConvertido) {
  var idx = indiceEstatico_();
  var ficha = SpreadsheetApp.getActive().getSheetByName('FICHA');
  return descansar_({range: ficha.getRange(cel_(idx, 'descanso')), value: tipo}, idx, queda, jaConvertido);
}

function descansar_(e, idx, quedaConfirmada, jaConvertido) {
  var cd = cel_(idx, 'descanso');
  if (!cd || cd !== e.range.getA1Notation().split(':')[0]) return false;
  // 04/11/2026: o evento já traz a escolha; ler a célula custava quase 5 s dos 30 do gatilho.
  var tipo = String(e.value !== undefined ? e.value : e.range.getValue());
  if (!DESCANSOS_[tipo]) return false;
  var ficha = e.range.getSheet();
  var onde = { vida: 'vida', pe: 'energia', integ: 'integridade', exaustao: 'exaustão' };
  var caixinhas = ['sequela 1', 'sequela 2', 'sequela 3'].map(function (k) { return cel_(idx, k); })
                                                       .filter(function (c) { return c; });
  var cExtras = cel_(idx, 'sequela extras');
  // Tudo o que o descanso consulta numa leitura só (cada ida ao servidor custa 1,5 a 2 s)
  var campos = ['descanso', 'vida_max', 'energia_max', 'integridade_max', 'origem', 'marcante', 'menor 1', 'menor 2', 'classe máxima'];
  var lidas = campos.concat(Object.keys(onde).map(function (k) { return onde[k]; }))
    .map(function (k) { return cel_(idx, k); }).concat(caixinhas, cExtras ? [cExtras] : []).filter(function (c) { return c; });
  var v = lerCelulas_(ficha, lidas);
  // Um evento atrasado não pode reaplicar um descanso já concluído ou substituir outra escolha.
  // O menu vem na mesma leitura dos recursos, sem uma chamada extra ao Sheets.
  if (!quedaConfirmada && String(v[cd]) !== tipo) return false;
  if (quedaConfirmada && v[cd] !== SEM_DESCANSO_) throw Error('Aguarde o menu de descanso voltar a Escolha o descanso.');
  var queda = DESCANSOS_[tipo].longo && typeof r53SocorroLer_ === 'function'
    ? r53SocorroLer_(SpreadsheetApp.getActive()) : null;
  var quedaAtiva = queda && r53SocorroAtivo_(queda);
  if (quedaConfirmada && (!quedaAtiva || JSON.stringify(quedaConfirmada) !== JSON.stringify(queda))) {
    throw Error('O registro da queda mudou. Confira SOCORRO e tente novamente.');
  }
  if (quedaAtiva && !quedaConfirmada) {
    e.range.setValue(SEM_DESCANSO_);
    SpreadsheetApp.getActive().toast('Use Recursos → Descanso longo com queda ativa.', 'Queda em andamento', 8);
    return false;
  }
  var valor = function (k) { return v[cel_(idx, k)]; };
  var le = function (k) { return Number(valor(k)) || 0; };
  var antes = { vidaMax: le('vida_max'), peMax: le('energia_max'), integMax: le('integridade_max') };
  Object.keys(onde).forEach(function (k) { antes[k] = le(onde[k]); });
  var extras = cExtras ? Math.max(0, Number(v[cExtras]) || 0) : 0;
  antes.sequelas = caixinhas.filter(function (c) { return v[c] === true; }).length + extras;
  var corpo = valor('marcante');
  var abundante = valor('menor 1') === 'Recuperação Abundante' || valor('menor 2') === 'Recuperação Abundante';
  var publicado = valor('origem') === 'Restrição Celestial · Restrição corporal' &&
    ['Corpo Debilitado', 'Corpo Quebradiço', 'Corpo Exaurido'].indexOf(corpo) >= 0;
  antes.existenciaArtificial = valor('origem') === 'Corpo Amaldiçoado';
  var semEnergia = valor('origem') === 'Restrição Celestial · Sem Energia';
  // Uma leitura limitada também fornece a base válida e as duas permissões corporais.
  var custom = !antes.existenciaArtificial && !publicado && !semEnergia ? SpreadsheetApp.getActive().getSheetByName('DADOS_CUSTOM') : null;
  var regras = custom ? custom.getRange(121, 2, 10, 1).getValues() : [];
  if (regras.length && regras[0][0] === true && regras[2][0] === 'Corpo Amaldiçoado')
    antes.existenciaArtificial = true;
  var temFolego = valor('menor 1') === 'Fôlego Recuperado' || valor('menor 2') === 'Fôlego Recuperado';
  antes.folegoRecuperado = temFolego && (semEnergia || (regras.length > 9 && regras[9][0] === true));
  antes.classeDisponivel = le('classe máxima');
  if (corpo === 'Corpo Exaurido' || abundante) {
    var corporal = publicado || (regras.length > 5 && regras[5][0] === true);
    antes.exaurido = corporal && corpo === 'Corpo Exaurido';
    antes.recuperacaoAbundante = corporal && abundante && (publicado || regras[6][0] === true);
  }
  if (quedaAtiva) {
    var recursos = antes;
    var conversao = r53SocorroResolverConversao_(queda, antes.vida, antes.vidaMax, jaConvertido);
    if (conversao.convertido) recursos = Object.assign({}, antes, {vida: antes.vida + conversao.convertido});
    var recuperados = contaDoDescanso_(tipo, recursos);
    var encerrou = recuperados.vida >= 1 &&
      (queda.status !== 'Derrotado' || antes.integMax === 0 || recuperados.integ >= 1);
    var textoQueda = textoDoDescanso_(tipo, antes, recuperados) + (encerrou
      ? ' · queda encerrada; Sequelas removidas após a recuperação'
      : ' · queda permanece ativa; confira a recuperação com o mestre');
    var alteracoes = [[cd, SEM_DESCANSO_], [cel_(idx, 'último descanso'), textoQueda]];
    Object.keys(onde).forEach(function (k) {
      if (recuperados[k] !== antes[k]) alteracoes.push([cel_(idx, onde[k]), recuperados[k]]);
    });
    caixinhas.forEach(function (c) { if (v[c] === true) alteracoes.push([c, false]); });
    if (cExtras && extras) alteracoes.push([cExtras, 0]);
    var registro = encerrou ? Object.assign({}, conversao.estado, {status: 'Encerrado no descanso'}) : conversao.estado;
    r53SocorroGravar_(SpreadsheetApp.getActive(), registro, null, null, false,
      alteracoes.filter(function (par) { return par[0]; }).map(function (par) {
        var pos = limitesA1_(par[0]);
        return {updateCells: {start: {sheetId: ficha.getSheetId(), rowIndex: pos.l1 - 1, columnIndex: pos.c1 - 1},
          rows: [{values: [r53SocorroCelula_(par[1])]}], fields: 'userEnteredValue'}};
      }));
    SpreadsheetApp.getActive().toast(textoQueda, 'Descanso', 8);
    return true;
  }
  var fim = contaDoDescanso_(tipo, antes);
  // só o que mudou é escrito: a caixa que nasceu como conta (o atual de uma ficha intocada) fica como está
  Object.keys(onde).forEach(function (k) {
    var c = cel_(idx, onde[k]);
    if (c && fim[k] !== antes[k]) ficha.getRange(c).setValue(fim[k]);
  });
  if (fim.sequelas !== antes.sequelas) {
    caixinhas.forEach(function (c, i) { ficha.getRange(c).setValue(i < fim.sequelas); });
    if (cExtras) ficha.getRange(cExtras).setValue(Math.max(0, fim.sequelas - caixinhas.length));
  }
  var texto = textoDoDescanso_(tipo, antes, fim);
  var cu = cel_(idx, 'último descanso');
  if (cu) ficha.getRange(cu).setValue(texto);
  e.range.setValue(SEM_DESCANSO_);
  SpreadsheetApp.getActive().toast(texto, 'Descanso', 8);
  return true;
}

// =====================================================================
// O AUTOTESTE, para rodar de dentro do editor do Apps Script.
//
// O onEdit e gatilho simples: dispara sozinho ao digitar e nao se executa
// a mao -- chamado pelo seletor de funcao ele quebra, porque o `e` vem
// vazio. Entao o que se roda aqui e isto, que nao toca na planilha.
//
// Os mesmos casos moram no regressao-delta.js, que roda no node lendo os
// numeros do manual-temporario.md. Aqui eles estao escritos a mao de
// proposito: o Apps Script nao le o repositorio, e o que se quer saber no
// editor e se a colagem entrou, nao se a regra mudou.
// =====================================================================
function testeDelta() {
  var casos = [
    ['exemplo do manual (18 temp, 20 de dano)', [40, 40, 18, -20], 38, 0],
    ['dano menor que a temporaria',             [40, 40, 18,  -5], 40, 13],
    ['sem temporaria',                          [19, 19,  0,  -9], 10, 0],
    ['cura nao devolve temporaria',             [10, 19,  5,   4], 14, 5],
    ['cura nao passa do maximo',                [17, 19,  0,   9], 19, 0]
  ];
  var falhou = 0;
  casos.forEach(function (c) {
    var r = aplicaPasso_(c[1][0], c[1][1], c[1][2], c[1][3]);
    var ok = (r.atual === c[2] && r.temp === c[3]);
    if (!ok) falhou++;
    Logger.log((ok ? 'OK   ' : 'FALHA') + ' \u00b7 ' + c[0] +
               ' \u00b7 atual ' + r.atual + ' (esperado ' + c[2] + ')' +
               ' \u00b7 temp ' + r.temp + ' (esperado ' + c[3] + ')');
  });
  Logger.log(falhou ? (falhou + ' FALHA(S)') : 'as 5 passaram');
}

// O teto do campo TEMP, com casos do regressao-delta.js escritos à mão pelo
// mesmo motivo do testeDelta: aqui se quer saber se a colagem entrou.
function testeTeto() {
  var casos = [
    ['exemplo do manual (27 com máximo 40)', [27, 40], 20],
    ['abaixo do teto',                       [12, 40], 12],
    ['máximo ímpar arredonda para baixo',    [99, 23], 11],
    ['campo vazio continua vazio',           ['', 40], ''],
    ['sem máximo não há teto',               [27, ''], 27],
    ['máximo zero limita a zero',             [27, 0], 0]
  ];
  var falhou = 0;
  casos.forEach(function (c) {
    var r = tetoTemp_(c[1][0], c[1][1]);
    var ok = (r === c[2]);
    if (!ok) falhou++;
    Logger.log((ok ? 'OK   ' : 'FALHA') + ' \u00b7 ' + c[0] +
               ' \u00b7 ' + r + ' (esperado ' + c[2] + ')');
  });
  Logger.log(falhou ? (falhou + ' FALHA(S)') : 'as ' + casos.length + ' passaram');
}

/**
 * A BATERIA DE CORES — 17-18/09/2026, pedido do Mizuki.
 *
 * 61 temas, cada um em versão Claro e Escuro — 122 escolhas no menu da
 * CARTEIRA. As cores vêm de paletas reais (Color Hunt, as mais curtidas) e
 * de pesquisa cultural — festas do ano, ocidentais e asiáticas; yokai,
 * lendas e criaturas da Ásia e do próprio anime —, derivadas e conferidas
 * contra o contraste WCAG pelo `medidas/paletas-grandes/derivar.py` do
 * repositório. Os treze papéis por tema são os nomes do `ficha/estilo.py`
 * (FUNDO, PAINEL, PAINEL_ALTO, LINHA, TEXTO, TEXTO_FRACO, TINTA, PAPEL,
 * PAINEL_BAIXO, BLOCO) mais dois que a ficha usa sem nomear — o "3B3360"
 * dos menus grandes (MENU_GRANDE) e o "8A7EC4" do fio embaixo do valor
 * (REGUA) —, e o ACENTO, que não tinha dono antes e passa a pintar a FAIXA
 * dos títulos de seção.
 *
 * O que NÃO muda: âmbar e vermelho (decisão A5, em corDeEstado_) continuam
 * fixos em toda paleta, porque são aviso de estado — vida caindo —, não
 * gosto de quem lê. O osso (a terceira cor da A5, "vida cheia") saiu desse
 * grupo em 18/09/2026: testando no Sheets, ele apareceu como cor PADRÃO de
 * texto (não de vida) em boa parte da ficha, e numa paleta clara ficava
 * ilegível sobre fundo claro. Ele agora é resolvido por PAPEL DE FUNDO —
 * `osso_por_papel`, dentro de cada entrada do PALETAS, com o mesmo contraste
 * WCAG das outras treze — porque uma célula em osso pode estar sobre fundo,
 * painel, menu_grande ou acento, cada um com contraste diferente; ver
 * `resolve_osso_por_papel` no derivar.py e o uso em repintarCoresDaAba_.
 */
var PALETAS = {
  "Mizuki": {
    "claro": {"fundo":"FDF2F7","painel":"FAD6E7","painel_alto":"F5B7D4","linha":"A44973","texto":"1E1320","texto_fraco":"2D0A1A","acento":"E32175","tinta":"FBE4EF","papel":"FDEDF4","painel_baixo":"FCE7F1","bloco":"C22B71","menu_grande":"FFB6D8","regua":"CB015E","barra":"956E76","osso_por_papel":{"fundo":"1E1320","painel":"1E1320","painel_alto":"1E1320","linha":"FBE4EF","texto":"FBE4EF","texto_fraco":"FBE4EF","acento":"000000","tinta":"1E1320","papel":"1E1320","painel_baixo":"1E1320","bloco":"FFFFFF","menu_grande":"1E1320","regua":"FBE4EF"},"aviso_por_papel":{"fundo":"D71B6D","painel":"BD185F","painel_alto":"A21452","painel_baixo":"CC1A67","papel":"D01A69","menu_grande":"A51553","tinta":"C81965","acento":"13020A"}},
    "escuro": {"fundo":"1B111D","painel":"311E33","painel_alto":"492D4D","linha":"B75E87","texto":"FBE4EF","texto_fraco":"F1BFD6","acento":"F8C7DC","tinta":"150817","papel":"251727","painel_baixo":"301E33","bloco":"D44085","menu_grande":"46244B","regua":"B377BB","barra":"B377BB","osso_por_papel":{"fundo":"FBE4EF","painel":"FBE4EF","painel_alto":"FBE4EF","linha":"000000","texto":"1E1320","texto_fraco":"1E1320","acento":"1E1320","tinta":"FBE4EF","papel":"FBE4EF","painel_baixo":"FBE4EF","bloco":"000000","menu_grande":"FBE4EF","regua":"1E1320"},"aviso_por_papel":{"fundo":"F8C7DC","painel":"F8C7DC","painel_alto":"F8C7DC","painel_baixo":"F8C7DC","papel":"F8C7DC","menu_grande":"F8C7DC","tinta":"F8C7DC","acento":"AC1656"}}
  },
  "Noite": {
    "claro": {"fundo":"F7F5F9","painel":"E8E2EE","painel_alto":"D6CBE1","linha":"766B82","texto":"151122","texto_fraco":"1B1720","acento":"3B3360","tinta":"F0E7F8","papel":"F5F2F7","painel_baixo":"F2EEF5","bloco":"756588","menu_grande":"DACDE8","regua":"66428A","barra":"66428A","osso_por_papel":{"fundo":"151122","painel":"151122","painel_alto":"151122","linha":"FFFFFF","texto":"F0ECF4","texto_fraco":"F0ECF4","acento":"F0ECF4","tinta":"151122","papel":"151122","painel_baixo":"151122","bloco":"F0ECF4","menu_grande":"151122","regua":"F0ECF4"},"aviso_por_papel":{"fundo":"3B3360","painel":"3B3360","painel_alto":"3B3360","painel_baixo":"3B3360","papel":"3B3360","menu_grande":"3B3360","tinta":"3B3360","acento":"A8A0CD"}},
    "escuro": {"fundo":"13101E","painel":"211C36","painel_alto":"322A51","linha":"897F96","texto":"F0ECF4","texto_fraco":"D7D2DE","acento":"7569AF","tinta":"0B0817","papel":"191529","painel_baixo":"211B35","bloco":"89799C","menu_grande":"29204F","regua":"816FC3","barra":"816FC3","osso_por_papel":{"fundo":"F0ECF4","painel":"F0ECF4","painel_alto":"F0ECF4","linha":"151122","texto":"151122","texto_fraco":"151122","acento":"FFFFFF","tinta":"F0ECF4","papel":"F0ECF4","painel_baixo":"F0ECF4","bloco":"151122","menu_grande":"F0ECF4","regua":"000000"},"aviso_por_papel":{"fundo":"8175B6","painel":"8A7FBB","painel_alto":"9A91C4","painel_baixo":"8A7FBB","papel":"8378B7","menu_grande":"9187BF","tinta":"7C70B3","acento":"F9F8FB"}}
  },
  "Blush": {
    "claro": {"fundo":"FFF0F0","painel":"FFD1D1","painel_alto":"FFADAD","linha":"965763","texto":"1D1616","texto_fraco":"280F14","acento":"D64024","tinta":"FFE0E0","papel":"FFEAEA","painel_baixo":"FFE4E4","bloco":"AB4257","menu_grande":"FFB6B6","regua":"CC0000","barra":"936D66","osso_por_papel":{"fundo":"280F14","painel":"280F14","painel_alto":"280F14","linha":"FFFFFF","texto":"FFE0E0","texto_fraco":"FFE0E0","acento":"000000","tinta":"280F14","papel":"280F14","painel_baixo":"280F14","bloco":"FFE0E0","menu_grande":"280F14","regua":"FFE0E0"},"aviso_por_papel":{"fundo":"C83C22","painel":"AF341D","painel_alto":"922C19","painel_baixo":"BD3920","papel":"C43B21","menu_grande":"992E1A","tinta":"BD3920","acento":"090301"}},
    "escuro": {"fundo":"1A1414","painel":"2E2424","painel_alto":"453636","linha":"A96C78","texto":"FFE0E0","texto_fraco":"E9C6CD","acento":"F7D6D0","tinta":"170808","papel":"231B1B","painel_baixo":"2D2323","bloco":"BE576B","menu_grande":"402E2E","regua":"A58D8D","barra":"DCB1B2","osso_por_papel":{"fundo":"FFE0E0","painel":"FFE0E0","painel_alto":"FFE0E0","linha":"000000","texto":"280F14","texto_fraco":"280F14","acento":"280F14","tinta":"FFE0E0","papel":"FFE0E0","painel_baixo":"FFE0E0","bloco":"000000","menu_grande":"FFE0E0","regua":"280F14"},"aviso_por_papel":{"fundo":"F7D6D0","painel":"F7D6D0","painel_alto":"F7D6D0","painel_baixo":"F7D6D0","papel":"F7D6D0","menu_grande":"F7D6D0","tinta":"F7D6D0","acento":"AF341E"}}
  },
  "Crepúsculo": {
    "claro": {"fundo":"FFFBF0","painel":"FFF2D1","painel_alto":"FFE8AD","linha":"96576D","texto":"270C1E","texto_fraco":"280F18","acento":"DB5757","tinta":"FFF6E0","papel":"FFF9EA","painel_baixo":"FFF7E4","bloco":"AB4266","menu_grande":"FFEAB6","regua":"CC9300","barra":"968364","osso_por_papel":{"fundo":"270C1E","painel":"270C1E","painel_alto":"270C1E","linha":"FFF6E0","texto":"FFF6E0","texto_fraco":"FFF6E0","acento":"270C1E","tinta":"270C1E","papel":"270C1E","painel_baixo":"270C1E","bloco":"FFF6E0","menu_grande":"270C1E","regua":"270C1E"},"aviso_por_papel":{"fundo":"D53A3A","painel":"D22D2D","painel_alto":"C52A2A","painel_baixo":"D43535","papel":"D43535","menu_grande":"CA2B2B","tinta":"D33131","acento":"370C0C"}},
    "escuro": {"fundo":"230B1B","painel":"3F1330","painel_alto":"5E1C47","linha":"A96C81","texto":"FFF6E0","texto_fraco":"E9C6D2","acento":"EA9D9D","tinta":"180712","papel":"300E24","painel_baixo":"3E132F","bloco":"BE577B","menu_grande":"5F0F43","regua":"E052AF","barra":"D6B1C6","osso_por_papel":{"fundo":"FFF6E0","painel":"FFF6E0","painel_alto":"FFF6E0","linha":"000000","texto":"270C1E","texto_fraco":"270C1E","acento":"270C1E","tinta":"FFF6E0","papel":"FFF6E0","painel_baixo":"FFF6E0","bloco":"000000","menu_grande":"FFF6E0","regua":"270C1E"},"aviso_por_papel":{"fundo":"EA9D9D","painel":"EA9D9D","painel_alto":"EA9D9D","painel_baixo":"EA9D9D","papel":"EA9D9D","menu_grande":"EA9D9D","tinta":"EA9D9D","acento":"811C1C"}}
  },
  "Alfazema": {
    "claro": {"fundo":"FEFBF0","painel":"FDF4D3","painel_alto":"FCECB1","linha":"A68C29","texto":"1D1616","texto_fraco":"1B1621","acento":"4489C4","tinta":"FEF8E2","papel":"FEFAEB","painel_baixo":"FEF9E5","bloco":"A07E00","menu_grande":"FFEFB6","regua":"CCA100","barra":"4489C4","osso_por_papel":{"fundo":"1D1616","painel":"1D1616","painel_alto":"1D1616","linha":"1D1616","texto":"FEF8E2","texto_fraco":"FEF8E2","acento":"1D1616","tinta":"1D1616","papel":"1D1616","painel_baixo":"1D1616","bloco":"1D1616","menu_grande":"1D1616","regua":"1D1616"},"aviso_por_papel":{"fundo":"3777AE","painel":"3572A7","painel_alto":"336EA1","painel_baixo":"3777AE","papel":"3777AE","menu_grande":"3470A4","tinta":"3675AB","acento":"0E1E2B"}},
    "escuro": {"fundo":"1A1313","painel":"2F2323","painel_alto":"473434","linha":"987D7D","texto":"FEF8E2","texto_fraco":"D7CFE0","acento":"B0CDE6","tinta":"170808","papel":"241A1A","painel_baixo":"2E2222","bloco":"A17474","menu_grande":"432C2C","regua":"AD8585","barra":"DCB1B1","osso_por_papel":{"fundo":"FEF8E2","painel":"FEF8E2","painel_alto":"FEF8E2","linha":"1D1616","texto":"1D1616","texto_fraco":"1D1616","acento":"1D1616","tinta":"FEF8E2","papel":"FEF8E2","painel_baixo":"FEF8E2","bloco":"000000","menu_grande":"FEF8E2","regua":"1D1616"},"aviso_por_papel":{"fundo":"B0CDE6","painel":"B0CDE6","painel_alto":"B0CDE6","painel_baixo":"B0CDE6","papel":"B0CDE6","menu_grande":"B0CDE6","tinta":"B0CDE6","acento":"295881"}}
  },
  "Meia-Noite": {
    "claro": {"fundo":"F1F7FE","painel":"D4E8FC","painel_alto":"B2D6FA","linha":"414CAC","texto":"060F2D","texto_fraco":"070B30","acento":"4A6FFF","tinta":"E2F0FD","papel":"ECF5FE","painel_baixo":"E6F1FD","bloco":"1D2FD0","menu_grande":"B6DAFF","regua":"0065CC","barra":"1D2FD0","osso_por_papel":{"fundo":"070B30","painel":"070B30","painel_alto":"070B30","linha":"E2F0FD","texto":"E2F0FD","texto_fraco":"E2F0FD","acento":"070B30","tinta":"070B30","papel":"070B30","painel_baixo":"070B30","bloco":"E2F0FD","menu_grande":"070B30","regua":"E2F0FD"},"aviso_por_papel":{"fundo":"345EFF","painel":"2450FF","painel_alto":"083BFF","painel_baixo":"2F59FF","papel":"345EFF","menu_grande":"0E3FFF","tinta":"2F59FF","acento":"000B37"}},
    "escuro": {"fundo":"060D28","painel":"0A1748","painel_alto":"0F236B","linha":"5661BF","texto":"E2F0FD","texto_fraco":"BAC0F5","acento":"7692FF","tinta":"04091B","papel":"081236","painel_baixo":"0A1746","bloco":"4F5FE6","menu_grande":"00186E","regua":"3561FD","barra":"4F5FE6","osso_por_papel":{"fundo":"E2F0FD","painel":"E2F0FD","painel_alto":"E2F0FD","linha":"E2F0FD","texto":"070B30","texto_fraco":"070B30","acento":"070B30","tinta":"E2F0FD","papel":"E2F0FD","painel_baixo":"E2F0FD","bloco":"FFFFFF","menu_grande":"E2F0FD","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"7692FF","painel":"7692FF","painel_alto":"7692FF","painel_baixo":"7692FF","papel":"7692FF","menu_grande":"7692FF","tinta":"7692FF","acento":"001E95"}}
  },
  "Pôr do Sol": {
    "claro": {"fundo":"FFFBF0","painel":"FFF3D1","painel_alto":"FFEAAD","linha":"B2892C","texto":"330000","texto_fraco":"372600","acento":"DA6000","tinta":"FFF7E0","papel":"FFFAEA","painel_baixo":"FFF8E4","bloco":"AF7900","menu_grande":"FFECB6","regua":"CC9800","barra":"958464","osso_por_papel":{"fundo":"330000","painel":"330000","painel_alto":"330000","linha":"330000","texto":"FFF7E0","texto_fraco":"FFF7E0","acento":"330000","tinta":"330000","papel":"330000","painel_baixo":"330000","bloco":"330000","menu_grande":"330000","regua":"330000"},"aviso_por_papel":{"fundo":"BD5300","painel":"B65000","painel_alto":"AE4D00","painel_baixo":"B95200","papel":"BD5300","menu_grande":"B24E00","tinta":"B95200","acento":"331600"}},
    "escuro": {"fundo":"2E0000","painel":"520000","painel_alto":"7A0000","linha":"D0A545","texto":"FFF7E0","texto_fraco":"FFE7B0","acento":"FFA259","tinta":"1F0000","papel":"3E0000","painel_baixo":"500000","bloco":"FFB716","menu_grande":"6E0000","regua":"FF3333","barra":"DCB2AD","osso_por_papel":{"fundo":"FFF7E0","painel":"FFF7E0","painel_alto":"FFF7E0","linha":"330000","texto":"330000","texto_fraco":"330000","acento":"330000","tinta":"FFF7E0","papel":"FFF7E0","painel_baixo":"FFF7E0","bloco":"330000","menu_grande":"FFF7E0","regua":"330000"},"aviso_por_papel":{"fundo":"FFA259","painel":"FFA259","painel_alto":"FFA259","painel_baixo":"FFA259","papel":"FFA259","menu_grande":"FFA259","tinta":"FFA259","acento":"783500"}}
  },
  "Sálvia": {
    "claro": {"fundo":"FBF8F4","painel":"F2EADE","painel_alto":"E8D9C5","linha":"9E7D4F","texto":"1B1E15","texto_fraco":"1F1818","acento":"997B4E","tinta":"F8F1E7","papel":"F9F5F0","painel_baixo":"F7F3EC","bloco":"A9762F","menu_grande":"F0DDC5","regua":"9F6F2D","barra":"937C5F","osso_por_papel":{"fundo":"1F1818","painel":"1F1818","painel_alto":"1F1818","linha":"1F1818","texto":"F6F1E9","texto_fraco":"F6F1E9","acento":"000000","tinta":"1F1818","papel":"1F1818","painel_baixo":"1F1818","bloco":"000000","menu_grande":"1F1818","regua":"000000"},"aviso_por_papel":{"fundo":"876D45","painel":"7F6641","painel_alto":"735C3A","painel_baixo":"856B44","papel":"856B44","menu_grande":"755E3C","tinta":"826942","acento":"19140D"}},
    "escuro": {"fundo":"181B13","painel":"2B3022","painel_alto":"414832","linha":"909B7A","texto":"F6F1E9","texto_fraco":"DCD3D3","acento":"EAE2D6","tinta":"121708","papel":"212519","painel_baixo":"2A2F21","bloco":"94A66F","menu_grande":"3C442A","regua":"A1B181","barra":"B7C4A0","osso_por_papel":{"fundo":"F6F1E9","painel":"F6F1E9","painel_alto":"F6F1E9","linha":"1F1818","texto":"1F1818","texto_fraco":"1F1818","acento":"1F1818","tinta":"F6F1E9","papel":"F6F1E9","painel_baixo":"F6F1E9","bloco":"1F1818","menu_grande":"F6F1E9","regua":"1F1818"},"aviso_por_papel":{"fundo":"EAE2D6","painel":"EAE2D6","painel_alto":"EAE2D6","painel_baixo":"EAE2D6","papel":"EAE2D6","menu_grande":"EAE2D6","tinta":"EAE2D6","acento":"775F3D"}}
  },
  "Recife": {
    "claro": {"fundo":"F1FEFE","painel":"D4FCFB","painel_alto":"B3F9F8","linha":"529A9B","texto":"2E0505","texto_fraco":"0D292A","acento":"ED4747","tinta":"E3FDFC","papel":"ECFDFD","painel_baixo":"E6FDFD","bloco":"2F9092","menu_grande":"B6FFFE","regua":"00CCC8","barra":"2F9092","osso_por_papel":{"fundo":"2E0505","painel":"2E0505","painel_alto":"2E0505","linha":"2E0505","texto":"E3FDFC","texto_fraco":"E3FDFC","acento":"2E0505","tinta":"2E0505","papel":"2E0505","painel_baixo":"2E0505","bloco":"2E0505","menu_grande":"2E0505","regua":"2E0505"},"aviso_por_papel":{"fundo":"E51616","painel":"DC1515","painel_alto":"D21515","painel_baixo":"E01616","papel":"E01616","menu_grande":"D71515","tinta":"E01616","acento":"3D0606"}},
    "escuro": {"fundo":"290505","painel":"490909","painel_alto":"6D0D0D","linha":"66ADAE","texto":"E3FDFC","texto_fraco":"C4EBEC","acento":"F7ADAD","tinta":"1B0303","papel":"370707","painel_baixo":"480808","bloco":"4FC4C6","menu_grande":"6E0000","regua":"FF3333","barra":"4FC4C6","osso_por_papel":{"fundo":"E3FDFC","painel":"E3FDFC","painel_alto":"E3FDFC","linha":"2E0505","texto":"2E0505","texto_fraco":"2E0505","acento":"2E0505","tinta":"E3FDFC","papel":"E3FDFC","painel_baixo":"E3FDFC","bloco":"2E0505","menu_grande":"E3FDFC","regua":"2E0505"},"aviso_por_papel":{"fundo":"F7ADAD","painel":"F7ADAD","painel_alto":"F7ADAD","painel_baixo":"F7ADAD","papel":"F7ADAD","menu_grande":"F7ADAD","tinta":"F7ADAD","acento":"9F1010"}}
  },
  "Vinho": {
    "claro": {"fundo":"FFF8F0","painel":"FFEAD1","painel_alto":"FFD9AD","linha":"9E7C4F","texto":"33000D","texto_fraco":"2B1E0C","acento":"D45060","tinta":"FFF1E0","papel":"FFF5EA","painel_baixo":"FFF3E4","bloco":"AA7531","menu_grande":"FFDDB6","regua":"CC6E00","barra":"9B7C66","osso_por_papel":{"fundo":"33000D","painel":"33000D","painel_alto":"33000D","linha":"33000D","texto":"FFF1E0","texto_fraco":"FFF1E0","acento":"000000","tinta":"33000D","papel":"33000D","painel_baixo":"33000D","bloco":"33000D","menu_grande":"33000D","regua":"33000D"},"aviso_por_papel":{"fundo":"CF3C4E","painel":"C73143","painel_alto":"B82D3E","painel_baixo":"CD3547","papel":"CE394B","menu_grande":"BC2E3F","tinta":"CD3547","acento":"270A0D"}},
    "escuro": {"fundo":"2E000B","painel":"520014","painel_alto":"7A001F","linha":"B19064","texto":"FFF1E0","texto_fraco":"EEDBC2","acento":"D45060","tinta":"1F0008","papel":"3E000F","painel_baixo":"500014","bloco":"CB934A","menu_grande":"6E001C","regua":"FF3366","barra":"DCB1B4","osso_por_papel":{"fundo":"FFF1E0","painel":"FFF1E0","painel_alto":"FFF1E0","linha":"33000D","texto":"33000D","texto_fraco":"33000D","acento":"000000","tinta":"FFF1E0","papel":"FFF1E0","painel_baixo":"FFF1E0","bloco":"33000D","menu_grande":"FFF1E0","regua":"33000D"},"aviso_por_papel":{"fundo":"D45060","painel":"DA6775","painel_alto":"E38D98","painel_baixo":"DA6775","papel":"D65968","menu_grande":"E0828D","tinta":"D45060","acento":"270A0D"}}
  },
  "Neon": {
    "claro": {"fundo":"FFFCF0","painel":"FFF6D1","painel_alto":"FFF0AD","linha":"BB32BA","texto":"150132","texto_fraco":"360135","acento":"FF2B67","tinta":"FFF9E0","papel":"FFFBEA","painel_baixo":"FFFAE4","bloco":"E904E6","menu_grande":"FFF2B6","regua":"CCA600","barra":"E904E6","osso_por_papel":{"fundo":"150132","painel":"150132","painel_alto":"150132","linha":"FFF9E0","texto":"FFF9E0","texto_fraco":"FFF9E0","acento":"150132","tinta":"150132","papel":"150132","painel_baixo":"150132","bloco":"150132","menu_grande":"150132","regua":"150132"},"aviso_por_papel":{"fundo":"E40041","painel":"E0003F","painel_alto":"D6003C","painel_baixo":"E40041","papel":"E40041","menu_grande":"DB003E","tinta":"E40041","acento":"460014"}},
    "escuro": {"fundo":"13012D","painel":"210150","painel_alto":"320279","linha":"CE47CC","texto":"FFF9E0","texto_fraco":"FEB2FD","acento":"FF467A","tinta":"0D001E","papel":"19013D","painel_baixo":"21014F","bloco":"FB1AF8","menu_grande":"2C006E","regua":"8633FF","barra":"FB1AF8","osso_por_papel":{"fundo":"FFF9E0","painel":"FFF9E0","painel_alto":"FFF9E0","linha":"150132","texto":"150132","texto_fraco":"150132","acento":"150132","tinta":"FFF9E0","papel":"FFF9E0","painel_baixo":"FFF9E0","bloco":"150132","menu_grande":"FFF9E0","regua":"FFF9E0"},"aviso_por_papel":{"fundo":"FF467A","painel":"FF467A","painel_alto":"FF467A","painel_baixo":"FF467A","papel":"FF467A","menu_grande":"FF467A","tinta":"FF467A","acento":"570018"}}
  },
  "Oceano Profundo": {
    "claro": {"fundo":"F1FEFB","painel":"D5FBF4","painel_alto":"B5F8EB","linha":"568A97","texto":"0B0D28","texto_fraco":"0F2328","acento":"2E6FA0","tinta":"E3FCF8","papel":"ECFDFA","painel_baixo":"E7FDF8","bloco":"3C8CA0","menu_grande":"B6FFF1","regua":"00CCA5","barra":"3C8CA0","osso_por_papel":{"fundo":"0B0D28","painel":"0B0D28","painel_alto":"0B0D28","linha":"0B0D28","texto":"E3FCF8","texto_fraco":"E3FCF8","acento":"E3FCF8","tinta":"0B0D28","papel":"0B0D28","painel_baixo":"0B0D28","bloco":"0B0D28","menu_grande":"0B0D28","regua":"0B0D28"},"aviso_por_papel":{"fundo":"2E6FA0","painel":"2E6FA0","painel_alto":"2E6FA0","painel_baixo":"2E6FA0","papel":"2E6FA0","menu_grande":"2E6FA0","tinta":"2E6FA0","acento":"E3EFF7"}},
    "escuro": {"fundo":"0A0C24","painel":"121640","painel_alto":"1B2060","linha":"6B9DAA","texto":"E3FCF8","texto_fraco":"C6E2EA","acento":"2F72A4","tinta":"070818","papel":"0D1030","painel_baixo":"11153F","bloco":"55AAC0","menu_grande":"0D1361","regua":"4E5AE4","barra":"55AAC0","osso_por_papel":{"fundo":"E3FCF8","painel":"E3FCF8","painel_alto":"E3FCF8","linha":"0B0D28","texto":"0B0D28","texto_fraco":"0B0D28","acento":"E3FCF8","tinta":"E3FCF8","papel":"E3FCF8","painel_baixo":"E3FCF8","bloco":"0B0D28","menu_grande":"E3FCF8","regua":"E3FCF8"},"aviso_por_papel":{"fundo":"3682BB","painel":"3888C3","painel_alto":"4D96CC","painel_baixo":"3888C3","papel":"3785BF","menu_grande":"3D8CC7","tinta":"357FB7","acento":"E8F1F8"}}
  },
  "Tropical": {
    "claro": {"fundo":"FFFAF0","painel":"FFF1D1","painel_alto":"FFE6AD","linha":"2CA082","texto":"04242F","texto_fraco":"023628","acento":"F04000","tinta":"FFF6E0","papel":"FFF9EA","painel_baixo":"FFF7E4","bloco":"04936E","menu_grande":"FFE9B6","regua":"CC8F00","barra":"04936E","osso_por_papel":{"fundo":"04242F","painel":"04242F","painel_alto":"04242F","linha":"04242F","texto":"FFF6E0","texto_fraco":"FFF6E0","acento":"000000","tinta":"04242F","papel":"04242F","painel_baixo":"04242F","bloco":"000000","menu_grande":"04242F","regua":"04242F"},"aviso_por_papel":{"fundo":"D43900","painel":"CC3600","painel_alto":"C03300","painel_baixo":"D03700","papel":"D43900","menu_grande":"C43400","tinta":"D03700","acento":"300D00"}},
    "escuro": {"fundo":"04202A","painel":"073A4A","painel_alto":"0B5770","linha":"48CDAA","texto":"FFF6E0","texto_fraco":"B3FDEA","acento":"FF7F50","tinta":"03161C","papel":"052C39","painel_baixo":"073949","bloco":"1CF9BF","menu_grande":"00536E","regua":"33CCFF","barra":"1CF9BF","osso_por_papel":{"fundo":"FFF6E0","painel":"FFF6E0","painel_alto":"FFF6E0","linha":"04242F","texto":"04242F","texto_fraco":"04242F","acento":"04242F","tinta":"FFF6E0","papel":"FFF6E0","painel_baixo":"FFF6E0","bloco":"04242F","menu_grande":"FFF6E0","regua":"04242F"},"aviso_por_papel":{"fundo":"FF7F50","painel":"FF7F50","painel_alto":"FFB093","painel_baixo":"FF7F50","papel":"FF7F50","menu_grande":"FFA887","tinta":"FF7F50","acento":"6A1C00"}}
  },
  "Obsidiana": {
    "claro": {"fundo":"FAF9F5","painel":"EFECE1","painel_alto":"E2DDCB","linha":"967557","texto":"1D1616","texto_fraco":"281B0F","acento":"412D15","tinta":"F8F5E7","papel":"F8F6F2","painel_baixo":"F5F4EE","bloco":"AB7442","menu_grande":"E8E2CC","regua":"8C7C40","barra":"8A805E","osso_por_papel":{"fundo":"1D1616","painel":"1D1616","painel_alto":"1D1616","linha":"000000","texto":"F4F2EB","texto_fraco":"F4F2EB","acento":"F4F2EB","tinta":"1D1616","papel":"1D1616","painel_baixo":"1D1616","bloco":"1D1616","menu_grande":"1D1616","regua":"000000"},"aviso_por_papel":{"fundo":"412D15","painel":"412D15","painel_alto":"412D15","painel_baixo":"412D15","papel":"412D15","menu_grande":"412D15","tinta":"412D15","acento":"C6904F"}},
    "escuro": {"fundo":"1A1414","painel":"2E2424","painel_alto":"453636","linha":"A9896C","texto":"F4F2EB","texto_fraco":"E9D7C6","acento":"9C6C32","tinta":"170808","papel":"231B1B","painel_baixo":"2D2323","bloco":"BE8857","menu_grande":"402E2E","regua":"A58D8D","barra":"DCB1B2","osso_por_papel":{"fundo":"F4F2EB","painel":"F4F2EB","painel_alto":"F4F2EB","linha":"1D1616","texto":"1D1616","texto_fraco":"1D1616","acento":"000000","tinta":"F4F2EB","papel":"F4F2EB","painel_baixo":"F4F2EB","bloco":"1D1616","menu_grande":"F4F2EB","regua":"1D1616"},"aviso_por_papel":{"fundo":"A87436","painel":"BB813C","painel_alto":"CB9A5E","painel_baixo":"BB813C","papel":"AF7938","menu_grande":"C6904F","tinta":"A47134","acento":"000000"}}
  },
  "Brasa": {
    "claro": {"fundo":"FDF4F1","painel":"FADFD6","painel_alto":"F7C7B5","linha":"B53B38","texto":"2D0A06","texto_fraco":"340503","acento":"740A03","tinta":"FCEAE3","papel":"FDF1EC","painel_baixo":"FCECE7","bloco":"DF130E","menu_grande":"FFCAB6","regua":"CC3500","barra":"987369","osso_por_papel":{"fundo":"2D0A06","painel":"2D0A06","painel_alto":"2D0A06","linha":"FCEAE3","texto":"FCEAE3","texto_fraco":"FCEAE3","acento":"FCEAE3","tinta":"2D0A06","papel":"2D0A06","painel_baixo":"2D0A06","bloco":"FFFFFF","menu_grande":"2D0A06","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"740A03","painel":"740A03","painel_alto":"740A03","painel_baixo":"740A03","papel":"740A03","menu_grande":"740A03","tinta":"740A03","acento":"FB7C73"}},
    "escuro": {"fundo":"290905","painel":"491009","painel_alto":"6D180E","linha":"C8504D","texto":"FCEAE3","texto_fraco":"FAB7B5","acento":"ED1406","tinta":"1B0603","papel":"370C07","painel_baixo":"471009","bloco":"F12923","menu_grande":"6E0C00","regua":"FF4A33","barra":"DCB2AB","osso_por_papel":{"fundo":"FCEAE3","painel":"FCEAE3","painel_alto":"FCEAE3","linha":"000000","texto":"2D0A06","texto_fraco":"2D0A06","acento":"000000","tinta":"FCEAE3","papel":"FCEAE3","painel_baixo":"FCEAE3","bloco":"000000","menu_grande":"FCEAE3","regua":"2D0A06"},"aviso_por_papel":{"fundo":"F91608","painel":"FA4B40","painel_alto":"FB7C74","painel_baixo":"FA4B40","papel":"FA3326","menu_grande":"FB746B","tinta":"F11406","acento":"140201"}}
  },
  "Sangue": {
    "claro": {"fundo":"FFF0F0","painel":"FFD1D1","painel_alto":"FFADAD","linha":"866767","texto":"000033","texto_fraco":"221515","acento":"9E2A3A","tinta":"FFE0E0","papel":"FFEAEA","painel_baixo":"FFE4E4","bloco":"915C5C","menu_grande":"FFB6B6","regua":"CC0000","barra":"936D66","osso_por_papel":{"fundo":"000033","painel":"000033","painel_alto":"000033","linha":"FFFFFF","texto":"FFE0E0","texto_fraco":"FFE0E0","acento":"FFE0E0","tinta":"000033","papel":"000033","painel_baixo":"000033","bloco":"FFFFFF","menu_grande":"000033","regua":"FFE0E0"},"aviso_por_papel":{"fundo":"9E2A3A","painel":"9E2A3A","painel_alto":"932736","painel_baixo":"9E2A3A","papel":"9E2A3A","menu_grande":"9B2939","tinta":"9E2A3A","acento":"EFC2C8"}},
    "escuro": {"fundo":"00002E","painel":"000052","painel_alto":"00007A","linha":"9A7B7B","texto":"FFE0E0","texto_fraco":"E0CFCF","acento":"BF3346","tinta":"00001F","papel":"00003E","painel_baixo":"000050","bloco":"A47171","menu_grande":"00006E","regua":"3333FF","barra":"4040FF","osso_por_papel":{"fundo":"FFE0E0","painel":"FFE0E0","painel_alto":"FFE0E0","linha":"000033","texto":"000033","texto_fraco":"000033","acento":"FFFFFF","tinta":"FFE0E0","papel":"FFE0E0","painel_baixo":"FFE0E0","bloco":"000033","menu_grande":"FFE0E0","regua":"FFE0E0"},"aviso_por_papel":{"fundo":"CE485A","painel":"D15263","painel_alto":"D66473","painel_baixo":"D15263","papel":"CF4B5D","menu_grande":"D45D6D","tinta":"CE485A","acento":"F7E3E6"}}
  },
  "Abismo": {
    "claro": {"fundo":"F5FAF9","painel":"E1EFEE","painel_alto":"C9E3E2","linha":"389AA3","texto":"16042F","texto_fraco":"052E32","acento":"065084","tinta":"E7F8F7","papel":"F1F8F8","painel_baixo":"EDF6F5","bloco":"108E98","menu_grande":"CBEAE9","regua":"3C908B","barra":"108E98","osso_por_papel":{"fundo":"16042F","painel":"16042F","painel_alto":"16042F","linha":"16042F","texto":"EBF5F4","texto_fraco":"EBF5F4","acento":"EBF5F4","tinta":"16042F","papel":"16042F","painel_baixo":"16042F","bloco":"16042F","menu_grande":"16042F","regua":"16042F"},"aviso_por_papel":{"fundo":"065084","painel":"065084","painel_alto":"065084","painel_baixo":"065084","papel":"065084","menu_grande":"065084","tinta":"065084","acento":"7DC6F9"}},
    "escuro": {"fundo":"14042A","painel":"23074B","painel_alto":"340A70","linha":"52BAC3","texto":"EBF5F4","texto_fraco":"B8F2F7","acento":"0870B9","tinta":"0D031C","papel":"1A0539","painel_baixo":"220749","bloco":"2CD9E8","menu_grande":"2D006E","regua":"8733FF","barra":"2CD9E8","osso_por_papel":{"fundo":"EBF5F4","painel":"EBF5F4","painel_alto":"EBF5F4","linha":"16042F","texto":"16042F","texto_fraco":"16042F","acento":"EBF5F4","tinta":"EBF5F4","papel":"EBF5F4","painel_baixo":"EBF5F4","bloco":"16042F","menu_grande":"EBF5F4","regua":"EBF5F4"},"aviso_por_papel":{"fundo":"097FD2","painel":"0A89E2","painel_alto":"0C95F4","painel_baixo":"0A85DC","papel":"0982D7","menu_grande":"0A8FEC","tinta":"097CCD","acento":"E1F2FE"}}
  },
  "Arcano": {
    "claro": {"fundo":"FFFCF0","painel":"FFF6D1","painel_alto":"FFEFAD","linha":"6B3FAE","texto":"070033","texto_fraco":"170631","acento":"B13BFF","tinta":"FFF9E0","papel":"FFFBEA","painel_baixo":"FFFAE4","bloco":"641BD2","menu_grande":"FFF1B6","regua":"CCA300","barra":"641BD2","osso_por_papel":{"fundo":"070033","painel":"070033","painel_alto":"070033","linha":"FFF9E0","texto":"FFF9E0","texto_fraco":"FFF9E0","acento":"070033","tinta":"070033","papel":"070033","painel_baixo":"070033","bloco":"FFF9E0","menu_grande":"070033","regua":"070033"},"aviso_por_papel":{"fundo":"AB2BFF","painel":"A51CFF","painel_alto":"A011FF","painel_baixo":"A926FF","papel":"A926FF","menu_grande":"A216FF","tinta":"A926FF","acento":"1C002F"}},
    "escuro": {"fundo":"06002E","painel":"0B0052","painel_alto":"11007A","linha":"7F54C1","texto":"FFF9E0","texto_fraco":"D1B9F6","acento":"B13BFF","tinta":"04001F","papel":"09003E","painel_baixo":"0B0050","bloco":"8240E7","menu_grande":"0F006E","regua":"5033FF","barra":"8240E7","osso_por_papel":{"fundo":"FFF9E0","painel":"FFF9E0","painel_alto":"FFF9E0","linha":"FFF9E0","texto":"070033","texto_fraco":"070033","acento":"070033","tinta":"FFF9E0","papel":"FFF9E0","painel_baixo":"FFF9E0","bloco":"FFF9E0","menu_grande":"FFF9E0","regua":"FFF9E0"},"aviso_por_papel":{"fundo":"B13BFF","painel":"B442FF","painel_alto":"BD58FF","painel_baixo":"B442FF","papel":"B13BFF","menu_grande":"B94FFF","tinta":"B13BFF","acento":"1C002F"}}
  },
  "Rubi": {
    "claro": {"fundo":"FDF2F6","painel":"FAD7E3","painel_alto":"F5B7CD","linha":"9A536D","texto":"2F0414","texto_fraco":"290E18","acento":"670D2F","tinta":"FBE4EC","papel":"FDEDF2","painel_baixo":"FCE7EF","bloco":"B13C67","menu_grande":"FFB6D0","regua":"CB014A","barra":"966E72","osso_por_papel":{"fundo":"2F0414","painel":"2F0414","painel_alto":"2F0414","linha":"FBE4EC","texto":"FBE4EC","texto_fraco":"FBE4EC","acento":"FBE4EC","tinta":"2F0414","papel":"2F0414","painel_baixo":"2F0414","bloco":"FBE4EC","menu_grande":"2F0414","regua":"FBE4EC"},"aviso_por_papel":{"fundo":"670D2F","painel":"670D2F","painel_alto":"670D2F","painel_baixo":"670D2F","papel":"670D2F","menu_grande":"670D2F","tinta":"670D2F","acento":"ED73A1"}},
    "escuro": {"fundo":"2A0412","painel":"4B0620","painel_alto":"710A31","linha":"AD6881","texto":"FBE4EC","texto_fraco":"EBC4D3","acento":"E11C67","tinta":"1C020C","papel":"390519","painel_baixo":"4A0620","bloco":"C4517B","menu_grande":"6E002A","regua":"FF3380","barra":"DBB1B9","osso_por_papel":{"fundo":"FBE4EC","painel":"FBE4EC","painel_alto":"FBE4EC","linha":"000000","texto":"2F0414","texto_fraco":"2F0414","acento":"FFFFFF","tinta":"FBE4EC","papel":"FBE4EC","painel_baixo":"FBE4EC","bloco":"000000","menu_grande":"FBE4EC","regua":"2F0414"},"aviso_por_papel":{"fundo":"E63578","painel":"EA548D","painel_alto":"EF7DA9","painel_baixo":"EA548D","papel":"E74180","menu_grande":"EE76A4","tinta":"E4266E","acento":"FFFFFF"}}
  },
  "Ardósia": {
    "claro": {"fundo":"FAF8F4","painel":"F1EADF","painel_alto":"E6DAC7","linha":"997F54","texto":"15191E","texto_fraco":"181B1F","acento":"897E6D","tinta":"F8F2E7","papel":"F9F6F1","painel_baixo":"F7F3ED","bloco":"A27937","menu_grande":"EDDFC7","regua":"987234","barra":"917D5F","osso_por_papel":{"fundo":"15191E","painel":"15191E","painel_alto":"15191E","linha":"15191E","texto":"F5F1EA","texto_fraco":"F5F1EA","acento":"000000","tinta":"15191E","papel":"15191E","painel_baixo":"15191E","bloco":"000000","menu_grande":"15191E","regua":"000000"},"aviso_por_papel":{"fundo":"7B7162","painel":"72695B","painel_alto":"675E52","painel_baixo":"776D5E","papel":"796F60","menu_grande":"6B6355","tinta":"776D5E","acento":"171512"}},
    "escuro": {"fundo":"13161B","painel":"212730","painel_alto":"323B48","linha":"7F8896","texto":"F5F1EA","texto_fraco":"D3D7DC","acento":"948979","tinta":"080E17","papel":"191E25","painel_baixo":"21272F","bloco":"7C8798","menu_grande":"2A3544","regua":"8194B1","barra":"ABBFDF","osso_por_papel":{"fundo":"F5F1EA","painel":"F5F1EA","painel_alto":"F5F1EA","linha":"15191E","texto":"15191E","texto_fraco":"15191E","acento":"15191E","tinta":"F5F1EA","papel":"F5F1EA","painel_baixo":"F5F1EA","bloco":"15191E","menu_grande":"F5F1EA","regua":"15191E"},"aviso_por_papel":{"fundo":"948979","painel":"988D7D","painel_alto":"ABA396","painel_baixo":"988D7D","papel":"948979","menu_grande":"A49B8D","tinta":"948979","acento":"25221E"}}
  },
  "Musgo": {
    "claro": {"fundo":"F3FCF8","painel":"DAF6EA","painel_alto":"BEEFD9","linha":"718F5E","texto":"18240F","texto_fraco":"192512","acento":"255F38","tinta":"E6F9F1","papel":"EEFBF5","painel_baixo":"EAFAF2","bloco":"618D45","menu_grande":"BCF8DD","regua":"16B66F","barra":"618D45","osso_por_papel":{"fundo":"18240F","painel":"18240F","painel_alto":"18240F","linha":"000000","texto":"E6F9F1","texto_fraco":"E6F9F1","acento":"E6F9F1","tinta":"18240F","papel":"18240F","painel_baixo":"18240F","bloco":"000000","menu_grande":"18240F","regua":"18240F"},"aviso_por_papel":{"fundo":"255F38","painel":"255F38","painel_alto":"255F38","painel_baixo":"255F38","papel":"255F38","menu_grande":"255F38","tinta":"255F38","acento":"97D6AC"}},
    "escuro": {"fundo":"16200E","painel":"273918","painel_alto":"3B5625","linha":"85A273","texto":"E6F9F1","texto_fraco":"D4E5CA","acento":"3A9558","tinta":"0F1708","papel":"1E2B13","painel_baixo":"273818","bloco":"81B263","menu_grande":"345519","regua":"94CE64","barra":"81B263","osso_por_papel":{"fundo":"E6F9F1","painel":"E6F9F1","painel_alto":"E6F9F1","linha":"18240F","texto":"18240F","texto_fraco":"18240F","acento":"000000","tinta":"E6F9F1","papel":"E6F9F1","painel_baixo":"E6F9F1","bloco":"18240F","menu_grande":"E6F9F1","regua":"18240F"},"aviso_por_papel":{"fundo":"3A9558","painel":"45B269","painel_alto":"87D09F","painel_baixo":"44AE67","papel":"3EA05E","menu_grande":"80CD99","tinta":"3A9558","acento":"0D2013"}}
  },
  "Terra": {
    "claro": {"fundo":"F9F8F6","painel":"EDEAE3","painel_alto":"DFDACD","linha":"8A8063","texto":"161D18","texto_fraco":"181F1A","acento":"9D7759","tinta":"F8F4E7","papel":"F7F6F2","painel_baixo":"F4F3EF","bloco":"8F7F52","menu_grande":"E5DFCF","regua":"82734A","barra":"8C7F5E","osso_por_papel":{"fundo":"161D18","painel":"161D18","painel_alto":"161D18","linha":"000000","texto":"F3F1EC","texto_fraco":"F3F1EC","acento":"000000","tinta":"161D18","papel":"161D18","painel_baixo":"161D18","bloco":"000000","menu_grande":"161D18","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"8D6B50","painel":"83634A","painel_alto":"765943","painel_baixo":"88674D","papel":"8B694F","menu_grande":"7B5D46","tinta":"8B694F","acento":"1A140F"}},
    "escuro": {"fundo":"141A16","painel":"242E27","painel_alto":"35453A","linha":"7F9686","texto":"F3F1EC","texto_fraco":"D3DCD6","acento":"A27B5C","tinta":"08170C","papel":"1B231D","painel_baixo":"232D26","bloco":"7C9885","menu_grande":"2D4133","regua":"88AA92","barra":"A6C8AF","osso_por_papel":{"fundo":"F3F1EC","painel":"F3F1EC","painel_alto":"F3F1EC","linha":"161D18","texto":"161D18","texto_fraco":"161D18","acento":"161D18","tinta":"F3F1EC","papel":"F3F1EC","painel_baixo":"F3F1EC","bloco":"161D18","menu_grande":"F3F1EC","regua":"161D18"},"aviso_por_papel":{"fundo":"A27B5C","painel":"AF8D71","painel_alto":"C3A995","painel_baixo":"AD8A6F","papel":"A78264","menu_grande":"BEA38D","tinta":"A27B5C","acento":"201912"}}
  },
  "Eclipse": {
    "claro": {"fundo":"FFF6F0","painel":"FFE3D1","painel_alto":"FFCEAD","linha":"51749C","texto":"1D1616","texto_fraco":"0D1B2A","acento":"0B192C","tinta":"FFEDE0","papel":"FFF3EA","painel_baixo":"FFEFE4","bloco":"3873B6","menu_grande":"FFD3B6","regua":"CC5100","barra":"3873B6","osso_por_papel":{"fundo":"1D1616","painel":"1D1616","painel_alto":"1D1616","linha":"FFFFFF","texto":"FFEDE0","texto_fraco":"FFEDE0","acento":"FFEDE0","tinta":"1D1616","papel":"1D1616","painel_baixo":"1D1616","bloco":"FFFFFF","menu_grande":"1D1616","regua":"000000"},"aviso_por_papel":{"fundo":"0B192C","painel":"0B192C","painel_alto":"0B192C","painel_baixo":"0B192C","papel":"0B192C","menu_grande":"0B192C","tinta":"0B192C","acento":"4983D2"}},
    "escuro": {"fundo":"1A1414","painel":"2E2424","painel_alto":"453636","linha":"6588B0","texto":"FFEDE0","texto_fraco":"C3D7ED","acento":"3776CD","tinta":"170808","papel":"231B1B","painel_baixo":"2D2323","bloco":"4D87C8","menu_grande":"402E2E","regua":"A58D8D","barra":"4D87C8","osso_por_papel":{"fundo":"FFEDE0","painel":"FFEDE0","painel_alto":"FFEDE0","linha":"1D1616","texto":"1D1616","texto_fraco":"1D1616","acento":"000000","tinta":"FFEDE0","papel":"FFEDE0","painel_baixo":"FFEDE0","bloco":"1D1616","menu_grande":"FFEDE0","regua":"1D1616"},"aviso_por_papel":{"fundo":"4881D1","painel":"5C8FD6","painel_alto":"7DA6DE","painel_baixo":"5C8FD6","papel":"4E86D3","menu_grande":"709DDB","tinta":"3E7BCF","acento":"020508"}}
  },
  "Oliva": {
    "claro": {"fundo":"FBF8F4","painel":"F3EADE","painel_alto":"E9DAC4","linha":"7E826B","texto":"1A1E15","texto_fraco":"1E1F18","acento":"697565","tinta":"F8F1E7","papel":"F9F6F0","painel_baixo":"F8F3EB","bloco":"7E8367","menu_grande":"F1DFC4","regua":"A37129","barra":"967F62","osso_por_papel":{"fundo":"1A1E15","painel":"1A1E15","painel_alto":"1A1E15","linha":"000000","texto":"F7F1E9","texto_fraco":"F7F1E9","acento":"FFFFFF","tinta":"1A1E15","papel":"1A1E15","painel_baixo":"1A1E15","bloco":"000000","menu_grande":"1A1E15","regua":"000000"},"aviso_por_papel":{"fundo":"697565","painel":"626D5E","painel_alto":"596356","painel_baixo":"677363","papel":"677363","menu_grande":"5D6759","tinta":"667162","acento":"F7F8F7"}},
    "escuro": {"fundo":"171B13","painel":"293022","painel_alto":"3D4733","linha":"92967F","texto":"F7F1E9","texto_fraco":"DBDCD3","acento":"758270","tinta":"0F1708","papel":"1F241A","painel_baixo":"282F21","bloco":"94987C","menu_grande":"37432B","regua":"99AF83","barra":"B3C5A3","osso_por_papel":{"fundo":"F7F1E9","painel":"F7F1E9","painel_alto":"F7F1E9","linha":"1A1E15","texto":"1A1E15","texto_fraco":"1A1E15","acento":"000000","tinta":"F7F1E9","papel":"F7F1E9","painel_baixo":"F7F1E9","bloco":"1A1E15","menu_grande":"F7F1E9","regua":"1A1E15"},"aviso_por_papel":{"fundo":"798774","painel":"8C9887","painel_alto":"AAB3A6","painel_baixo":"8C9887","papel":"808D7B","menu_grande":"A5AEA1","tinta":"758270","acento":"131613"}}
  },
  "Púrpura Real": {
    "claro": {"fundo":"F9F2FD","painel":"EDD7F9","painel_alto":"DFB9F4","linha":"8744AA","texto":"22052E","texto_fraco":"22082F","acento":"7A1CAC","tinta":"F3E5FB","papel":"F7EDFC","painel_baixo":"F4E8FB","bloco":"9122CC","menu_grande":"E5B6FE","regua":"8306C6","barra":"9122CC","osso_por_papel":{"fundo":"22052E","painel":"22052E","painel_alto":"22052E","linha":"F3E5FB","texto":"F3E5FB","texto_fraco":"F3E5FB","acento":"F3E5FB","tinta":"22052E","papel":"22052E","painel_baixo":"22052E","bloco":"F3E5FB","menu_grande":"22052E","regua":"F3E5FB"},"aviso_por_papel":{"fundo":"7A1CAC","painel":"7A1CAC","painel_alto":"7A1CAC","painel_baixo":"7A1CAC","papel":"7A1CAC","menu_grande":"7A1CAC","tinta":"7A1CAC","acento":"DDB3F3"}},
    "escuro": {"fundo":"1E0529","painel":"360849","painel_alto":"500C6E","linha":"9A58BD","texto":"F3E5FB","texto_fraco":"E1BCF4","acento":"A63BDF","tinta":"14031C","papel":"290638","painel_baixo":"350848","bloco":"A537DE","menu_grande":"4C006E","regua":"C133FF","barra":"A537DE","osso_por_papel":{"fundo":"F3E5FB","painel":"F3E5FB","painel_alto":"F3E5FB","linha":"FFFFFF","texto":"22052E","texto_fraco":"22052E","acento":"FFFFFF","tinta":"F3E5FB","papel":"F3E5FB","painel_baixo":"F3E5FB","bloco":"FFFFFF","menu_grande":"F3E5FB","regua":"22052E"},"aviso_por_papel":{"fundo":"AF4FE2","painel":"B862E5","painel_alto":"C47CEA","painel_baixo":"B862E5","papel":"B255E3","menu_grande":"C176E9","tinta":"AC48E1","acento":"FBF5FD"}}
  },
  "Céu de Verão": {
    "claro": {"fundo":"FAF8F5","painel":"EFEBE1","painel_alto":"E2DCCA","linha":"92835B","texto":"0C1927","texto_fraco":"142320","acento":"4587A5","tinta":"F8F4E7","papel":"F8F6F2","painel_baixo":"F6F3EE","bloco":"967F43","menu_grande":"E9E2CC","regua":"8D783F","barra":"4587A5","osso_por_papel":{"fundo":"0C1927","painel":"0C1927","painel_alto":"0C1927","linha":"0C1927","texto":"F4F2EB","texto_fraco":"F4F2EB","acento":"000000","tinta":"0C1927","papel":"0C1927","painel_baixo":"0C1927","bloco":"0C1927","menu_grande":"0C1927","regua":"000000"},"aviso_por_papel":{"fundo":"3D7792","painel":"3A718A","painel_alto":"34657C","painel_baixo":"3C758F","papel":"3D7792","menu_grande":"366A81","tinta":"3C758F","acento":"0C171C"}},
    "escuro": {"fundo":"0B1723","painel":"14283E","painel_alto":"1E3C5D","linha":"5C89B9","texto":"F4F2EB","texto_fraco":"CDE2DF","acento":"66A3BF","tinta":"070F17","papel":"0F1F2F","painel_baixo":"13283D","bloco":"3D88D8","menu_grande":"11355D","regua":"5597DD","barra":"3D88D8","osso_por_papel":{"fundo":"F4F2EB","painel":"F4F2EB","painel_alto":"F4F2EB","linha":"0C1927","texto":"0C1927","texto_fraco":"0C1927","acento":"0C1927","tinta":"F4F2EB","papel":"F4F2EB","painel_baixo":"F4F2EB","bloco":"0C1927","menu_grande":"F4F2EB","regua":"0C1927"},"aviso_por_papel":{"fundo":"66A3BF","painel":"66A3BF","painel_alto":"75ACC5","painel_baixo":"66A3BF","papel":"66A3BF","menu_grande":"69A5C0","tinta":"66A3BF","acento":"1B3541"}}
  },
  "Cerâmica": {
    "claro": {"fundo":"FEFAF0","painel":"FDEFD3","painel_alto":"FBE3B1","linha":"A98B41","texto":"0A2926","texto_fraco":"302407","acento":"E2512C","tinta":"FEF5E2","papel":"FEF8EB","painel_baixo":"FEF6E5","bloco":"A67C19","menu_grande":"FFE7B6","regua":"CC8A00","barra":"988265","osso_por_papel":{"fundo":"0A2926","painel":"0A2926","painel_alto":"0A2926","linha":"0A2926","texto":"FEF5E2","texto_fraco":"FEF5E2","acento":"000000","tinta":"0A2926","papel":"0A2926","painel_baixo":"0A2926","bloco":"000000","menu_grande":"0A2926","regua":"0A2926"},"aviso_por_papel":{"fundo":"CE401C","painel":"C23D1B","painel_alto":"BA3A1A","painel_baixo":"CA3F1C","papel":"CE401C","menu_grande":"BE3B1A","tinta":"CA3F1C","acento":"2F0F07"}},
    "escuro": {"fundo":"092522","painel":"0F423C","painel_alto":"17645B","linha":"BEA057","texto":"FEF5E2","texto_fraco":"F5E4BB","acento":"E76F51","tinta":"061917","papel":"0C322E","painel_baixo":"0F413C","bloco":"E1AF34","menu_grande":"09665B","regua":"46ECD9","barra":"46ECD9","osso_por_papel":{"fundo":"FEF5E2","painel":"FEF5E2","painel_alto":"FEF5E2","linha":"0A2926","texto":"0A2926","texto_fraco":"0A2926","acento":"0A2926","tinta":"FEF5E2","papel":"FEF5E2","painel_baixo":"FEF5E2","bloco":"0A2926","menu_grande":"FEF5E2","regua":"0A2926"},"aviso_por_papel":{"fundo":"E76F51","painel":"EC8C74","painel_alto":"F5C5B9","painel_baixo":"EB8971","papel":"E77154","menu_grande":"F6C8BC","tinta":"E76F51","acento":"4E180B"}}
  },
  "Algodão-Doce": {
    "claro": {"fundo":"FCF3F3","painel":"F6DADA","painel_alto":"EFBEBE","linha":"A74646","texto":"1A1320","texto_fraco":"2E0909","acento":"F10000","tinta":"F9E7E7","papel":"FBEEEE","painel_baixo":"FAEAEA","bloco":"C72626","menu_grande":"F8BCBC","regua":"B61616","barra":"99726D","osso_por_papel":{"fundo":"1A1320","painel":"1A1320","painel_alto":"1A1320","linha":"F9E7E7","texto":"F9E7E7","texto_fraco":"F9E7E7","acento":"000000","tinta":"1A1320","papel":"1A1320","painel_baixo":"1A1320","bloco":"F9E7E7","menu_grande":"1A1320","regua":"F9E7E7"},"aviso_por_papel":{"fundo":"E10000","painel":"C90000","painel_alto":"AD0000","painel_baixo":"D90000","papel":"DD0000","menu_grande":"AD0000","tinta":"D50000","acento":"1C0000"}},
    "escuro": {"fundo":"18111D","painel":"2A1E34","painel_alto":"3F2D4E","linha":"BA5B5B","texto":"F9E7E7","texto_fraco":"F2BDBD","acento":"FFE2E2","tinta":"100817","papel":"201727","painel_baixo":"2A1D33","bloco":"D93C3C","menu_grande":"39234B","regua":"9D76BC","barra":"9D76BC","osso_por_papel":{"fundo":"F9E7E7","painel":"F9E7E7","painel_alto":"F9E7E7","linha":"000000","texto":"1A1320","texto_fraco":"1A1320","acento":"1A1320","tinta":"F9E7E7","papel":"F9E7E7","painel_baixo":"F9E7E7","bloco":"000000","menu_grande":"F9E7E7","regua":"1A1320"},"aviso_por_papel":{"fundo":"FFE2E2","painel":"FFE2E2","painel_alto":"FFE2E2","painel_baixo":"FFE2E2","papel":"FFE2E2","menu_grande":"FFE2E2","tinta":"FFE2E2","acento":"D00000"}}
  },
  "Eucalipto": {
    "claro": {"fundo":"F7FBF4","painel":"E7F2DE","painel_alto":"D4E8C4","linha":"638A6C","texto":"151E1C","texto_fraco":"142317","acento":"4F8F71","tinta":"EEF8E7","papel":"F4F9F0","painel_baixo":"F1F8EC","bloco":"518E5F","menu_grande":"D8F0C5","regua":"5EA12B","barra":"518E5F","osso_por_papel":{"fundo":"151E1C","painel":"151E1C","painel_alto":"151E1C","linha":"000000","texto":"EFF7E9","texto_fraco":"EFF7E9","acento":"000000","tinta":"151E1C","papel":"151E1C","painel_baixo":"151E1C","bloco":"000000","menu_grande":"151E1C","regua":"151E1C"},"aviso_por_papel":{"fundo":"467E64","painel":"42775E","painel_alto":"3D6E57","painel_baixo":"447C62","papel":"447C62","menu_grande":"3F725A","tinta":"437A60","acento":"101D17"}},
    "escuro": {"fundo":"131B19","painel":"21302D","painel_alto":"324843","linha":"779E80","texto":"EFF7E9","texto_fraco":"CDE3D2","acento":"88BDA4","tinta":"081713","papel":"192522","painel_baixo":"212F2C","bloco":"6AAB79","menu_grande":"2A443E","regua":"81B1A5","barra":"6AAB79","osso_por_papel":{"fundo":"EFF7E9","painel":"EFF7E9","painel_alto":"EFF7E9","linha":"151E1C","texto":"151E1C","texto_fraco":"151E1C","acento":"151E1C","tinta":"EFF7E9","papel":"EFF7E9","painel_baixo":"EFF7E9","bloco":"151E1C","menu_grande":"EFF7E9","regua":"151E1C"},"aviso_por_papel":{"fundo":"88BDA4","painel":"88BDA4","painel_alto":"88BDA4","painel_baixo":"88BDA4","papel":"88BDA4","menu_grande":"88BDA4","tinta":"88BDA4","acento":"29493A"}}
  },
  "Pêssego": {
    "claro": {"fundo":"FFFBF0","painel":"FFF4D1","painel_alto":"FFECAD","linha":"BE7C2F","texto":"330800","texto_fraco":"371E00","acento":"F53E00","tinta":"FFF8E0","papel":"FFFAEA","painel_baixo":"FFF9E4","bloco":"C66B00","menu_grande":"FFEEB6","regua":"CC9D00","barra":"938564","osso_por_papel":{"fundo":"330800","painel":"330800","painel_alto":"330800","linha":"330800","texto":"FFF8E0","texto_fraco":"FFF8E0","acento":"330800","tinta":"330800","papel":"330800","painel_baixo":"330800","bloco":"330800","menu_grande":"330800","regua":"330800"},"aviso_por_papel":{"fundo":"D83700","painel":"D03500","painel_alto":"C83300","painel_baixo":"D43600","papel":"D83700","menu_grande":"C83300","tinta":"D43600","acento":"390E00"}},
    "escuro": {"fundo":"2E0800","painel":"520D00","painel_alto":"7A1400","linha":"D09045","texto":"FFF8E0","texto_fraco":"FFDBB0","acento":"FFB399","tinta":"1F0500","papel":"3E0A00","painel_baixo":"500D00","bloco":"FF9416","menu_grande":"6E1200","regua":"FF5533","barra":"DCB3A9","osso_por_papel":{"fundo":"FFF8E0","painel":"FFF8E0","painel_alto":"FFF8E0","linha":"330800","texto":"330800","texto_fraco":"330800","acento":"330800","tinta":"FFF8E0","papel":"FFF8E0","painel_baixo":"FFF8E0","bloco":"330800","menu_grande":"FFF8E0","regua":"330800"},"aviso_por_papel":{"fundo":"FFB399","painel":"FFB399","painel_alto":"FFB399","painel_baixo":"FFB399","papel":"FFB399","menu_grande":"FFB399","tinta":"FFB399","acento":"962600"}}
  },
  "Outono": {
    "claro": {"fundo":"FFFCF0","painel":"FFF5D1","painel_alto":"FFEEAD","linha":"3E48AF","texto":"131820","texto_fraco":"060A32","acento":"F84000","tinta":"FFF9E0","papel":"FFFBEA","painel_baixo":"FFF9E4","bloco":"182AD5","menu_grande":"FFF0B6","regua":"CCA100","barra":"182AD5","osso_por_papel":{"fundo":"060A32","painel":"060A32","painel_alto":"060A32","linha":"FFF9E0","texto":"FFF9E0","texto_fraco":"FFF9E0","acento":"060A32","tinta":"060A32","papel":"060A32","painel_baixo":"060A32","bloco":"FFF9E0","menu_grande":"060A32","regua":"060A32"},"aviso_por_papel":{"fundo":"D73700","painel":"CF3500","painel_alto":"C63300","painel_baixo":"D33600","papel":"D73700","menu_grande":"CB3400","tinta":"D33600","acento":"3A0F00"}},
    "escuro": {"fundo":"11151D","painel":"1F2633","painel_alto":"2E384C","linha":"555FC3","texto":"FFF9E0","texto_fraco":"B8BEF7","acento":"FF7444","tinta":"080D17","papel":"171D27","painel_baixo":"1E2532","bloco":"5463EC","menu_grande":"253149","regua":"798FB9","barra":"5463EC","osso_por_papel":{"fundo":"FFF9E0","painel":"FFF9E0","painel_alto":"FFF9E0","linha":"FFF9E0","texto":"060A32","texto_fraco":"060A32","acento":"060A32","tinta":"FFF9E0","papel":"FFF9E0","painel_baixo":"FFF9E0","bloco":"FFF9E0","menu_grande":"FFF9E0","regua":"060A32"},"aviso_por_papel":{"fundo":"FF7444","painel":"FF7444","painel_alto":"FF794A","painel_baixo":"FF7444","papel":"FF7444","menu_grande":"FF7444","tinta":"FF7444","acento":"661A00"}}
  },
  "Aquarela": {
    "claro": {"fundo":"F2FDF4","painel":"D7F9DE","painel_alto":"B9F4C4","linha":"2F8BBE","texto":"000133","texto_fraco":"002337","acento":"656FFF","tinta":"E5FBE9","papel":"EDFCF0","painel_baixo":"E8FBEC","bloco":"0087D2","menu_grande":"B6FEC4","regua":"06C62A","barra":"0087D2","osso_por_papel":{"fundo":"000133","painel":"000133","painel_alto":"000133","linha":"000133","texto":"E5FBE9","texto_fraco":"E5FBE9","acento":"000133","tinta":"000133","papel":"000133","painel_baixo":"000133","bloco":"000133","menu_grande":"000133","regua":"000133"},"aviso_por_papel":{"fundo":"535EFF","painel":"4753FF","painel_alto":"3B48FF","painel_baixo":"4D59FF","papel":"4D59FF","menu_grande":"4753FF","tinta":"4D59FF","acento":"000659"}},
    "escuro": {"fundo":"00012E","painel":"000252","painel_alto":"00037A","linha":"459ED0","texto":"E5FBE9","texto_fraco":"B0E3FF","acento":"B5BAFF","tinta":"00011F","papel":"00013E","painel_baixo":"000250","bloco":"16ACFF","menu_grande":"00036E","regua":"3337FF","barra":"16ACFF","osso_por_papel":{"fundo":"E5FBE9","painel":"E5FBE9","painel_alto":"E5FBE9","linha":"000133","texto":"000133","texto_fraco":"000133","acento":"000133","tinta":"E5FBE9","papel":"E5FBE9","painel_baixo":"E5FBE9","bloco":"000133","menu_grande":"E5FBE9","regua":"E5FBE9"},"aviso_por_papel":{"fundo":"B5BAFF","painel":"B5BAFF","painel_alto":"B5BAFF","painel_baixo":"B5BAFF","papel":"B5BAFF","menu_grande":"B5BAFF","tinta":"B5BAFF","acento":"0011FE"}}
  },
  "Natal": {
    "claro": {"fundo":"FFFCF0","painel":"FEF6D3","painel_alto":"FCEFB0","linha":"9C8051","texto":"270C0C","texto_fraco":"2A1F0D","acento":"A31D1D","tinta":"FEF9E1","papel":"FEFBEB","painel_baixo":"FEFAE5","bloco":"A77D35","menu_grande":"FFF2B6","regua":"CCA900","barra":"938967","osso_por_papel":{"fundo":"270C0C","painel":"270C0C","painel_alto":"270C0C","linha":"270C0C","texto":"FEF9E1","texto_fraco":"FEF9E1","acento":"FEF9E1","tinta":"270C0C","papel":"270C0C","painel_baixo":"270C0C","bloco":"270C0C","menu_grande":"270C0C","regua":"270C0C"},"aviso_por_papel":{"fundo":"A31D1D","painel":"A31D1D","painel_alto":"A31D1D","painel_baixo":"A31D1D","papel":"A31D1D","menu_grande":"A31D1D","tinta":"A31D1D","acento":"F3BCBC"}},
    "escuro": {"fundo":"230B0B","painel":"3E1414","painel_alto":"5D1E1E","linha":"AF9466","texto":"FEF9E1","texto_fraco":"ECDDC3","acento":"D92C2C","tinta":"170707","papel":"2F0F0F","painel_baixo":"3D1414","bloco":"C79B4E","menu_grande":"5D1111","regua":"DD5555","barra":"DCB2AF","osso_por_papel":{"fundo":"FEF9E1","painel":"FEF9E1","painel_alto":"FEF9E1","linha":"270C0C","texto":"270C0C","texto_fraco":"270C0C","acento":"FEF9E1","tinta":"FEF9E1","papel":"FEF9E1","painel_baixo":"FEF9E1","bloco":"270C0C","menu_grande":"FEF9E1","regua":"270C0C"},"aviso_por_papel":{"fundo":"DE4848","painel":"E25D5D","painel_alto":"E87D7D","painel_baixo":"E25D5D","papel":"E05353","menu_grande":"E67272","tinta":"DD4141","acento":"FDF6F6"}}
  },
  "Halloween": {
    "claro": {"fundo":"FEF7F1","painel":"FCE7D4","painel_alto":"F9D3B3","linha":"955864","texto":"121023","texto_fraco":"271015","acento":"441752","tinta":"FDEFE3","papel":"FEF4EC","painel_baixo":"FDF1E6","bloco":"AA4358","menu_grande":"FFD7B6","regua":"CC5E00","barra":"441752","osso_por_papel":{"fundo":"121023","painel":"121023","painel_alto":"121023","linha":"FDEFE3","texto":"FDEFE3","texto_fraco":"FDEFE3","acento":"FDEFE3","tinta":"121023","papel":"121023","painel_baixo":"121023","bloco":"FDEFE3","menu_grande":"121023","regua":"121023"},"aviso_por_papel":{"fundo":"441752","painel":"441752","painel_alto":"441752","painel_baixo":"441752","papel":"441752","menu_grande":"441752","tinta":"441752","acento":"C176D9"}},
    "escuro": {"fundo":"110F1F","painel":"1D1A37","painel_alto":"2C2753","linha":"A96C79","texto":"FDEFE3","texto_fraco":"E9C7CE","acento":"A941CA","tinta":"090817","papel":"16142A","painel_baixo":"1D1A37","bloco":"BD586D","menu_grande":"221C52","regua":"7469C9","barra":"7469C9","osso_por_papel":{"fundo":"FDEFE3","painel":"FDEFE3","painel_alto":"FDEFE3","linha":"121023","texto":"121023","texto_fraco":"121023","acento":"FFFFFF","tinta":"FDEFE3","papel":"FDEFE3","painel_baixo":"FDEFE3","bloco":"000000","menu_grande":"FDEFE3","regua":"000000"},"aviso_por_papel":{"fundo":"B254CF","painel":"B761D3","painel_alto":"C177D9","painel_baixo":"B761D3","papel":"B45AD1","menu_grande":"BC6AD5","tinta":"AF4ECE","acento":"FBF5FC"}}
  },
  "Páscoa": {
    "claro": {"fundo":"FBFFF0","painel":"F3FFD1","painel_alto":"EAFFAD","linha":"4C91A1","texto":"2F041A","texto_fraco":"0B262C","acento":"199A2A","tinta":"F7FFE0","papel":"FAFFEA","painel_baixo":"F8FFE4","bloco":"2A92AB","menu_grande":"ECFFB6","regua":"98CC00","barra":"2A92AB","osso_por_papel":{"fundo":"2F041A","painel":"2F041A","painel_alto":"2F041A","linha":"2F041A","texto":"F7FFE0","texto_fraco":"F7FFE0","acento":"2F041A","tinta":"2F041A","papel":"2F041A","painel_baixo":"2F041A","bloco":"2F041A","menu_grande":"2F041A","regua":"2F041A"},"aviso_por_papel":{"fundo":"168825","painel":"168524","painel_alto":"158324","painel_baixo":"168524","papel":"168524","menu_grande":"158324","tinta":"168524","acento":"06240A"}},
    "escuro": {"fundo":"2B0318","painel":"4C062A","painel_alto":"72093F","linha":"61A4B4","texto":"F7FFE0","texto_fraco":"C0E6EF","acento":"DAF9DE","tinta":"1C0210","papel":"390420","painel_baixo":"4B062A","bloco":"45B5D0","menu_grande":"6E0039","regua":"FF339D","barra":"45B5D0","osso_por_papel":{"fundo":"F7FFE0","painel":"F7FFE0","painel_alto":"F7FFE0","linha":"2F041A","texto":"2F041A","texto_fraco":"2F041A","acento":"2F041A","tinta":"F7FFE0","papel":"F7FFE0","painel_baixo":"F7FFE0","bloco":"2F041A","menu_grande":"F7FFE0","regua":"2F041A"},"aviso_por_papel":{"fundo":"DAF9DE","painel":"DAF9DE","painel_alto":"DAF9DE","painel_baixo":"DAF9DE","papel":"DAF9DE","menu_grande":"DAF9DE","tinta":"DAF9DE","acento":"157F22"}}
  },
  "Réveillon": {
    "claro": {"fundo":"FCFAF2","painel":"F7F1D9","painel_alto":"F1E7BB","linha":"968F57","texto":"1D1616","texto_fraco":"28250F","acento":"E43636","tinta":"FAF6E5","papel":"FCF9EE","painel_baixo":"FBF7E9","bloco":"8D8436","menu_grande":"FBEFBA","regua":"BE9C0E","barra":"908664","osso_por_papel":{"fundo":"1D1616","painel":"1D1616","painel_alto":"1D1616","linha":"1D1616","texto":"FAF6E5","texto_fraco":"FAF6E5","acento":"000000","tinta":"1D1616","papel":"1D1616","painel_baixo":"1D1616","bloco":"1D1616","menu_grande":"1D1616","regua":"1D1616"},"aviso_por_papel":{"fundo":"E12121","painel":"D71D1D","painel_alto":"CB1B1B","painel_baixo":"DC1D1D","papel":"E01E1E","menu_grande":"D31C1C","tinta":"DC1D1D","acento":"210404"}},
    "escuro": {"fundo":"1A1414","painel":"2E2424","painel_alto":"453636","linha":"A9A36C","texto":"FAF6E5","texto_fraco":"E9E5C6","acento":"E43636","tinta":"170808","papel":"231B1B","painel_baixo":"2D2323","bloco":"BEB357","menu_grande":"402E2E","regua":"A58D8D","barra":"DCB1B2","osso_por_papel":{"fundo":"FAF6E5","painel":"FAF6E5","painel_alto":"FAF6E5","linha":"1D1616","texto":"1D1616","texto_fraco":"1D1616","acento":"000000","tinta":"FAF6E5","papel":"FAF6E5","painel_baixo":"FAF6E5","bloco":"1D1616","menu_grande":"FAF6E5","regua":"1D1616"},"aviso_por_papel":{"fundo":"E64343","painel":"EA6262","painel_alto":"EF8686","painel_baixo":"E95E5E","papel":"E85151","menu_grande":"ED7676","tinta":"E43636","acento":"210404"}}
  },
  "Carnaval": {
    "claro": {"fundo":"FFFCF0","painel":"FFF7D1","painel_alto":"FFF1AD","linha":"58967D","texto":"131920","texto_fraco":"10281E","acento":"ED4497","tinta":"FFFAE0","papel":"FFFBEA","painel_baixo":"FFFAE4","bloco":"3A9370","menu_grande":"FFF2B6","regua":"CCA800","barra":"3A9370","osso_por_papel":{"fundo":"131920","painel":"131920","painel_alto":"131920","linha":"131920","texto":"FFFAE0","texto_fraco":"FFFAE0","acento":"131920","tinta":"131920","papel":"131920","painel_baixo":"131920","bloco":"131920","menu_grande":"131920","regua":"131920"},"aviso_por_papel":{"fundo":"DF1578","painel":"D51573","painel_alto":"D11471","painel_baixo":"DA1576","papel":"DA1576","menu_grande":"D11471","tinta":"DA1576","acento":"410623"}},
    "escuro": {"fundo":"11161D","painel":"1E2834","painel_alto":"2C3B4E","linha":"6CA991","texto":"FFFAE0","texto_fraco":"C7E9DB","acento":"F599C6","tinta":"080F17","papel":"171E27","painel_baixo":"1D2733","bloco":"58BD95","menu_grande":"22354C","regua":"7595BD","barra":"58BD95","osso_por_papel":{"fundo":"FFFAE0","painel":"FFFAE0","painel_alto":"FFFAE0","linha":"131920","texto":"131920","texto_fraco":"131920","acento":"131920","tinta":"FFFAE0","papel":"FFFAE0","painel_baixo":"FFFAE0","bloco":"131920","menu_grande":"FFFAE0","regua":"131920"},"aviso_por_papel":{"fundo":"F599C6","painel":"F599C6","painel_alto":"F599C6","painel_baixo":"F599C6","papel":"F599C6","menu_grande":"F599C6","tinta":"F599C6","acento":"8B0E4B"}}
  },
  "Ano Novo Chinês": {
    "claro": {"fundo":"FFF9F0","painel":"FEECD2","painel_alto":"FEDEAF","linha":"AC4F41","texto":"280B0B","texto_fraco":"300C07","acento":"CF6314","tinta":"FFF3E1","papel":"FFF7EB","painel_baixo":"FFF4E5","bloco":"D0351E","menu_grande":"FFE1B6","regua":"CC7A00","barra":"997D64","osso_por_papel":{"fundo":"280B0B","painel":"280B0B","painel_alto":"280B0B","linha":"FFF3E1","texto":"FFF3E1","texto_fraco":"FFF3E1","acento":"280B0B","tinta":"280B0B","papel":"280B0B","painel_baixo":"280B0B","bloco":"FFF3E1","menu_grande":"280B0B","regua":"280B0B"},"aviso_por_papel":{"fundo":"B75712","painel":"AC5211","painel_alto":"9F4C0F","painel_baixo":"B35611","papel":"B75712","menu_grande":"A24E10","tinta":"B35611","acento":"291404"}},
    "escuro": {"fundo":"240A0A","painel":"411111","painel_alto":"611A1A","linha":"BF6456","texto":"FFF3E1","texto_fraco":"F5C2BA","acento":"EB7F31","tinta":"180606","papel":"310D0D","painel_baixo":"401111","bloco":"E24A33","menu_grande":"620C0C","regua":"E64C4C","barra":"DCB2AE","osso_por_papel":{"fundo":"FFF3E1","painel":"FFF3E1","painel_alto":"FFF3E1","linha":"280B0B","texto":"280B0B","texto_fraco":"280B0B","acento":"280B0B","tinta":"FFF3E1","papel":"FFF3E1","painel_baixo":"FFF3E1","bloco":"280B0B","menu_grande":"FFF3E1","regua":"280B0B"},"aviso_por_papel":{"fundo":"EB7F31","painel":"EB7F31","painel_alto":"EB7F31","painel_baixo":"EB7F31","papel":"EB7F31","menu_grande":"EB7F31","tinta":"EB7F31","acento":"522708"}}
  },
  "Tanabata": {
    "claro": {"fundo":"FFFDF0","painel":"FFF8D1","painel_alto":"FFF3AD","linha":"279F9C","texto":"000633","texto_fraco":"003736","acento":"003161","tinta":"FFFAE0","papel":"FFFCEA","painel_baixo":"FFFBE4","bloco":"009490","menu_grande":"FFF4B6","regua":"CCAD00","barra":"009490","osso_por_papel":{"fundo":"000633","painel":"000633","painel_alto":"000633","linha":"000633","texto":"FFFAE0","texto_fraco":"FFFAE0","acento":"FFFAE0","tinta":"000633","papel":"000633","painel_baixo":"000633","bloco":"000633","menu_grande":"000633","regua":"000633"},"aviso_por_papel":{"fundo":"003161","painel":"003161","painel_alto":"003161","painel_baixo":"003161","papel":"003161","menu_grande":"003161","tinta":"003161","acento":"379CFF"}},
    "escuro": {"fundo":"00062E","painel":"000A52","painel_alto":"000F7A","linha":"45D0CC","texto":"FFFAE0","texto_fraco":"B0FFFD","acento":"0069CF","tinta":"00041F","papel":"00083E","painel_baixo":"000A50","bloco":"16FFF8","menu_grande":"000E6E","regua":"334CFF","barra":"16FFF8","osso_por_papel":{"fundo":"FFFAE0","painel":"FFFAE0","painel_alto":"FFFAE0","linha":"000633","texto":"000633","texto_fraco":"000633","acento":"FFFAE0","tinta":"FFFAE0","papel":"FFFAE0","painel_baixo":"FFFAE0","bloco":"000633","menu_grande":"FFFAE0","regua":"FFFAE0"},"aviso_por_papel":{"fundo":"0078ED","painel":"007DF7","painel_alto":"128AFF","painel_baixo":"007DF7","papel":"007BF2","menu_grande":"0885FF","tinta":"0076E8","acento":"DCEEFF"}}
  },
  "Hanami": {
    "claro": {"fundo":"FBFAF4","painel":"F2EFDE","painel_alto":"E8E3C4","linha":"6A8766","texto":"260D0D","texto_fraco":"172215","acento":"438D6C","tinta":"F8F6E7","papel":"F9F8F0","painel_baixo":"F7F6EC","bloco":"5F8E5A","menu_grande":"F0EAC5","regua":"A08F2C","barra":"5F8E5A","osso_por_papel":{"fundo":"260D0D","painel":"260D0D","painel_alto":"260D0D","linha":"260D0D","texto":"F6F4E9","texto_fraco":"F6F4E9","acento":"260D0D","tinta":"260D0D","papel":"260D0D","painel_baixo":"260D0D","bloco":"260D0D","menu_grande":"260D0D","regua":"260D0D"},"aviso_por_papel":{"fundo":"3C7F61","painel":"39785C","painel_alto":"346E55","painel_baixo":"3B7D5F","papel":"3B7D5F","menu_grande":"377358","tinta":"3B7D5F","acento":"0B1812"}},
    "escuro": {"fundo":"220C0C","painel":"3C1515","painel_alto":"5B2020","linha":"7E9A7B","texto":"F6F4E9","texto_fraco":"D1E1CF","acento":"C0E1D2","tinta":"170808","papel":"2E1010","painel_baixo":"3C1515","bloco":"75A570","menu_grande":"5B1313","regua":"D95959","barra":"75A570","osso_por_papel":{"fundo":"F6F4E9","painel":"F6F4E9","painel_alto":"F6F4E9","linha":"260D0D","texto":"260D0D","texto_fraco":"260D0D","acento":"260D0D","tinta":"F6F4E9","papel":"F6F4E9","painel_baixo":"F6F4E9","bloco":"260D0D","menu_grande":"F6F4E9","regua":"260D0D"},"aviso_por_papel":{"fundo":"C0E1D2","painel":"C0E1D2","painel_alto":"C0E1D2","painel_baixo":"C0E1D2","papel":"C0E1D2","menu_grande":"C0E1D2","tinta":"C0E1D2","acento":"31684F"}}
  },
  "Obon": {
    "claro": {"fundo":"FCFAF3","painel":"F5EFDC","painel_alto":"ECE3C0","linha":"AF5E3F","texto":"11240F","texto_fraco":"311206","acento":"E3530D","tinta":"F8F5E7","papel":"FAF8EF","painel_baixo":"F9F6EA","bloco":"D44D19","menu_grande":"F5EAC0","regua":"AE901E","barra":"8D8361","osso_por_papel":{"fundo":"311206","painel":"311206","painel_alto":"311206","linha":"FFFFFF","texto":"F8F5E7","texto_fraco":"F8F5E7","acento":"311206","tinta":"311206","papel":"311206","painel_baixo":"311206","bloco":"000000","menu_grande":"311206","regua":"311206"},"aviso_por_papel":{"fundo":"C9490B","painel":"BD450B","painel_alto":"AE400A","painel_baixo":"C5480B","papel":"C5480B","menu_grande":"B6420A","tinta":"C1470B","acento":"311203"}},
    "escuro": {"fundo":"0F200E","painel":"1B3919","painel_alto":"285625","linha":"C27253","texto":"F8F5E7","texto_fraco":"F7CAB9","acento":"F5824A","tinta":"091708","papel":"142B13","painel_baixo":"1A3818","bloco":"E6612F","menu_grande":"1D5519","regua":"6BCE64","barra":"6BCE64","osso_por_papel":{"fundo":"F8F5E7","painel":"F8F5E7","painel_alto":"F8F5E7","linha":"311206","texto":"311206","texto_fraco":"311206","acento":"311206","tinta":"F8F5E7","papel":"F8F5E7","painel_baixo":"F8F5E7","bloco":"311206","menu_grande":"F8F5E7","regua":"311206"},"aviso_por_papel":{"fundo":"F5824A","painel":"F5824A","painel_alto":"F8AA83","painel_baixo":"F5824A","papel":"F5824A","menu_grande":"F8A57D","tinta":"F5824A","acento":"602305"}}
  },
  "Setsubun": {
    "claro": {"fundo":"FFFCF0","painel":"FFF6D1","painel_alto":"FFEFAD","linha":"BE672F","texto":"2D062B","texto_fraco":"371500","acento":"B12C00","tinta":"FFF9E0","papel":"FFFBEA","painel_baixo":"FFFAE4","bloco":"E15700","menu_grande":"FFF1B6","regua":"CCA300","barra":"958867","osso_por_papel":{"fundo":"2D062B","painel":"2D062B","painel_alto":"2D062B","linha":"000000","texto":"FFF9E0","texto_fraco":"FFF9E0","acento":"FFF9E0","tinta":"2D062B","papel":"2D062B","painel_baixo":"2D062B","bloco":"2D062B","menu_grande":"2D062B","regua":"2D062B"},"aviso_por_papel":{"fundo":"B12C00","painel":"B12C00","painel_alto":"B12C00","painel_baixo":"B12C00","papel":"B12C00","menu_grande":"B12C00","tinta":"B12C00","acento":"FFCDBC"}},
    "escuro": {"fundo":"290527","painel":"480945","painel_alto":"6C0E67","linha":"D07B45","texto":"FFF9E0","texto_fraco":"FFCFB0","acento":"E33800","tinta":"1B041A","papel":"370734","painel_baixo":"470944","bloco":"FF7016","menu_grande":"6E0068","regua":"FF33F3","barra":"FF33F3","osso_por_papel":{"fundo":"FFF9E0","painel":"FFF9E0","painel_alto":"FFF9E0","linha":"2D062B","texto":"2D062B","texto_fraco":"2D062B","acento":"000000","tinta":"FFF9E0","papel":"FFF9E0","painel_baixo":"FFF9E0","bloco":"2D062B","menu_grande":"FFF9E0","regua":"2D062B"},"aviso_por_papel":{"fundo":"EC3A00","painel":"FF4D13","painel_alto":"FF835A","painel_baixo":"FF4D13","papel":"FB3E00","menu_grande":"FF7F55","tinta":"E83900","acento":"170600"}}
  },
  "Kitsune": {
    "claro": {"fundo":"FFFCF0","painel":"FFF7D1","painel_alto":"FFF1AD","linha":"AB8C2A","texto":"331300","texto_fraco":"372A00","acento":"CC7000","tinta":"FFFAE0","papel":"FFFCEA","painel_baixo":"FFFAE4","bloco":"A67F00","menu_grande":"FFF2B6","regua":"CCAA00","barra":"938967","osso_por_papel":{"fundo":"331300","painel":"331300","painel_alto":"331300","linha":"331300","texto":"FFFAE0","texto_fraco":"FFFAE0","acento":"331300","tinta":"331300","papel":"331300","painel_baixo":"331300","bloco":"331300","menu_grande":"331300","regua":"331300"},"aviso_por_papel":{"fundo":"AD5F00","painel":"AA5D00","painel_alto":"A35A00","painel_baixo":"AD5F00","papel":"AD5F00","menu_grande":"A75B00","tinta":"AD5F00","acento":"331C00"}},
    "escuro": {"fundo":"2E1100","painel":"521E00","painel_alto":"7A2E00","linha":"D0AF45","texto":"FFFAE0","texto_fraco":"FFEDB0","acento":"FF8C00","tinta":"1F0B00","papel":"3E1700","painel_baixo":"501E00","bloco":"FFC816","menu_grande":"6E2A00","regua":"FF7F33","barra":"DAB5A3","osso_por_papel":{"fundo":"FFFAE0","painel":"FFFAE0","painel_alto":"FFFAE0","linha":"331300","texto":"331300","texto_fraco":"331300","acento":"331300","tinta":"FFFAE0","papel":"FFFAE0","painel_baixo":"FFFAE0","bloco":"331300","menu_grande":"FFFAE0","regua":"331300"},"aviso_por_papel":{"fundo":"FF8C00","painel":"FF8C00","painel_alto":"FF9D26","painel_baixo":"FF8C00","papel":"FF8C00","menu_grande":"FF8C00","tinta":"FF8C00","acento":"5D3300"}}
  },
  "Tengu": {
    "claro": {"fundo":"FAF9F4","painel":"F1EEDF","painel_alto":"E7E1C6","linha":"75826B","texto":"330000","texto_fraco":"1B1F18","acento":"6D0808","tinta":"F8F5E7","papel":"F9F7F1","painel_baixo":"F7F5EC","bloco":"758568","menu_grande":"EEE7C6","regua":"9C8930","barra":"8B8461","osso_por_papel":{"fundo":"330000","painel":"330000","painel_alto":"330000","linha":"330000","texto":"F6F4EA","texto_fraco":"F6F4EA","acento":"F6F4EA","tinta":"330000","papel":"330000","painel_baixo":"330000","bloco":"330000","menu_grande":"330000","regua":"330000"},"aviso_por_papel":{"fundo":"6D0808","painel":"6D0808","painel_alto":"6D0808","painel_baixo":"6D0808","papel":"6D0808","menu_grande":"6D0808","tinta":"6D0808","acento":"F57979"}},
    "escuro": {"fundo":"2E0000","painel":"520000","painel_alto":"7A0000","linha":"D04545","texto":"F6F4EA","texto_fraco":"D7DCD3","acento":"E71111","tinta":"1F0000","papel":"3E0000","painel_baixo":"500000","bloco":"FF1616","menu_grande":"6E0000","regua":"FF3333","barra":"DCB2AD","osso_por_papel":{"fundo":"F6F4EA","painel":"F6F4EA","painel_alto":"F6F4EA","linha":"000000","texto":"330000","texto_fraco":"330000","acento":"FFFFFF","tinta":"F6F4EA","papel":"F6F4EA","painel_baixo":"F6F4EA","bloco":"330000","menu_grande":"F6F4EA","regua":"330000"},"aviso_por_papel":{"fundo":"EF2B2B","painel":"F25454","painel_alto":"F68181","painel_baixo":"F25050","papel":"F13C3C","menu_grande":"F57575","tinta":"EE1717","acento":"FFFFFF"}}
  },
  "Yuki-Onna": {
    "claro": {"fundo":"F1F8FE","painel":"D4EBFC","painel_alto":"B3DCFA","linha":"377EB6","texto":"04152F","texto_fraco":"031E34","acento":"0C7DD9","tinta":"E2F2FD","papel":"ECF6FE","painel_baixo":"E6F3FD","bloco":"0C81DE","menu_grande":"B6E0FF","regua":"0076CC","barra":"0C81DE","osso_por_papel":{"fundo":"04152F","painel":"04152F","painel_alto":"04152F","linha":"000000","texto":"E2F2FD","texto_fraco":"E2F2FD","acento":"000000","tinta":"04152F","papel":"04152F","painel_baixo":"04152F","bloco":"04152F","menu_grande":"04152F","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"0B73C7","painel":"0A6AB8","painel_alto":"095EA3","painel_baixo":"0B70C3","papel":"0B70C3","menu_grande":"0962AA","tinta":"0B6EC0","acento":"010F19"}},
    "escuro": {"fundo":"03132A","painel":"06214C","painel_alto":"093271","linha":"4C92C9","texto":"E2F2FD","texto_fraco":"B4DCFB","acento":"90CAF9","tinta":"020C1C","papel":"051939","painel_baixo":"06214A","bloco":"2296F3","menu_grande":"002B6E","regua":"3383FF","barra":"2296F3","osso_por_papel":{"fundo":"E2F2FD","painel":"E2F2FD","painel_alto":"E2F2FD","linha":"04152F","texto":"04152F","texto_fraco":"04152F","acento":"04152F","tinta":"E2F2FD","papel":"E2F2FD","painel_baixo":"E2F2FD","bloco":"04152F","menu_grande":"E2F2FD","regua":"04152F"},"aviso_por_papel":{"fundo":"90CAF9","painel":"90CAF9","painel_alto":"90CAF9","painel_baixo":"90CAF9","papel":"90CAF9","menu_grande":"90CAF9","tinta":"90CAF9","acento":"08528F"}}
  },
  "Kappa": {
    "claro": {"fundo":"F3FBFB","painel":"DCF4F2","painel_alto":"C1ECE8","linha":"54729A","texto":"09092A","texto_fraco":"0E1A29","acento":"232F72","tinta":"E7F8F7","papel":"EFFAF9","painel_baixo":"EBF9F7","bloco":"3C70B1","menu_grande":"C0F5F0","regua":"20ACA0","barra":"3C70B1","osso_por_papel":{"fundo":"09092A","painel":"09092A","painel_alto":"09092A","linha":"E8F8F6","texto":"E8F8F6","texto_fraco":"E8F8F6","acento":"E8F8F6","tinta":"09092A","papel":"09092A","painel_baixo":"09092A","bloco":"E8F8F6","menu_grande":"09092A","regua":"09092A"},"aviso_por_papel":{"fundo":"232F72","painel":"232F72","painel_alto":"232F72","painel_baixo":"232F72","papel":"232F72","menu_grande":"232F72","tinta":"232F72","acento":"919CDD"}},
    "escuro": {"fundo":"080826","painel":"0E0F44","painel_alto":"151666","linha":"6886AD","texto":"E8F8F6","texto_fraco":"C4D5EB","acento":"5062C9","tinta":"050519","papel":"0B0B33","painel_baixo":"0E0E43","bloco":"5184C4","menu_grande":"060768","regua":"4144F1","barra":"5184C4","osso_por_papel":{"fundo":"E8F8F6","painel":"E8F8F6","painel_alto":"E8F8F6","linha":"09092A","texto":"09092A","texto_fraco":"09092A","acento":"E8F8F6","tinta":"E8F8F6","papel":"E8F8F6","painel_baixo":"E8F8F6","bloco":"09092A","menu_grande":"E8F8F6","regua":"E8F8F6"},"aviso_por_papel":{"fundo":"6474CF","painel":"6A7AD1","painel_alto":"7684D5","painel_baixo":"6A7AD1","papel":"6777D0","menu_grande":"707FD3","tinta":"6272CE","acento":"EBEDF9"}}
  },
  "Nekomata": {
    "claro": {"fundo":"F9F9F6","painel":"EDECE3","painel_alto":"E0DDCD","linha":"827A6B","texto":"32012F","texto_fraco":"1F1C18","acento":"D06000","tinta":"F8F5E7","papel":"F7F6F2","painel_baixo":"F5F4EE","bloco":"857A68","menu_grande":"E6E2CF","regua":"857B47","barra":"88815E","osso_por_papel":{"fundo":"32012F","painel":"32012F","painel_alto":"32012F","linha":"000000","texto":"F3F2EC","texto_fraco":"F3F2EC","acento":"32012F","tinta":"32012F","papel":"32012F","painel_baixo":"32012F","bloco":"000000","menu_grande":"32012F","regua":"000000"},"aviso_por_papel":{"fundo":"B85500","painel":"AD5000","painel_alto":"9C4800","painel_baixo":"B45300","papel":"B45300","menu_grande":"A34B00","tinta":"B45300","acento":"261200"}},
    "escuro": {"fundo":"2D012A","painel":"50024B","painel_alto":"780271","linha":"968D7F","texto":"F3F2EC","texto_fraco":"DCD9D3","acento":"F97300","tinta":"1E011C","papel":"3D0139","painel_baixo":"4F024A","bloco":"988E7C","menu_grande":"6E0068","regua":"FF33F3","barra":"FF33F3","osso_por_papel":{"fundo":"F3F2EC","painel":"F3F2EC","painel_alto":"F3F2EC","linha":"32012F","texto":"32012F","texto_fraco":"32012F","acento":"32012F","tinta":"F3F2EC","papel":"F3F2EC","painel_baixo":"F3F2EC","bloco":"32012F","menu_grande":"F3F2EC","regua":"32012F"},"aviso_por_papel":{"fundo":"F97300","painel":"F97300","painel_alto":"FF8F2E","painel_baixo":"F97300","papel":"F97300","menu_grande":"FF8114","tinta":"F97300","acento":"532600"}}
  },
  "Ryu": {
    "claro": {"fundo":"FBFAF3","painel":"F4EFDC","painel_alto":"ECE3C1","linha":"A0874E","texto":"15171E","texto_fraco":"2B220C","acento":"B4752B","tinta":"F8F5E7","papel":"FAF8EF","painel_baixo":"F9F6EB","bloco":"9F7C2A","menu_grande":"F5EAC0","regua":"AC8F20","barra":"8D8361","osso_por_papel":{"fundo":"15171E","painel":"15171E","painel_alto":"15171E","linha":"15171E","texto":"F8F4E8","texto_fraco":"F8F4E8","acento":"15171E","tinta":"15171E","papel":"15171E","painel_baixo":"15171E","bloco":"15171E","menu_grande":"15171E","regua":"15171E"},"aviso_por_papel":{"fundo":"9F6726","painel":"936023","painel_alto":"8A5A21","painel_baixo":"9C6525","papel":"9C6525","menu_grande":"905E22","tinta":"996325","acento":"241709"}},
    "escuro": {"fundo":"13151B","painel":"222530","painel_alto":"333748","linha":"B39B62","texto":"F8F4E8","texto_fraco":"EEE1C1","acento":"DAA464","tinta":"080B17","papel":"1A1C24","painel_baixo":"21242F","bloco":"CEA547","menu_grande":"2A2F44","regua":"828DB0","barra":"B2BDDF","osso_por_papel":{"fundo":"F8F4E8","painel":"F8F4E8","painel_alto":"F8F4E8","linha":"15171E","texto":"15171E","texto_fraco":"15171E","acento":"15171E","tinta":"F8F4E8","papel":"F8F4E8","painel_baixo":"F8F4E8","bloco":"15171E","menu_grande":"F8F4E8","regua":"15171E"},"aviso_por_papel":{"fundo":"DAA464","painel":"DAA464","painel_alto":"DAA464","painel_baixo":"DAA464","papel":"DAA464","menu_grande":"DAA464","tinta":"DAA464","acento":"5A3B15"}}
  },
  "Kirin": {
    "claro": {"fundo":"FFFDF0","painel":"FFF9D1","painel_alto":"FFF5AD","linha":"BB8032","texto":"2F0404","texto_fraco":"361F01","acento":"C77100","tinta":"FFFBE0","papel":"FFFCEA","painel_baixo":"FFFCE4","bloco":"C37103","menu_grande":"FFF6B6","regua":"CCB300","barra":"908A67","osso_por_papel":{"fundo":"2F0404","painel":"2F0404","painel_alto":"2F0404","linha":"2F0404","texto":"FFFBE0","texto_fraco":"FFFBE0","acento":"2F0404","tinta":"2F0404","papel":"2F0404","painel_baixo":"2F0404","bloco":"2F0404","menu_grande":"2F0404","regua":"2F0404"},"aviso_por_papel":{"fundo":"AC6200","painel":"A96000","painel_alto":"A35C00","painel_baixo":"AC6200","papel":"AC6200","menu_grande":"A65E00","tinta":"A96000","acento":"2E1A00"}},
    "escuro": {"fundo":"2A0404","painel":"4B0707","painel_alto":"700A0A","linha":"CE9447","texto":"FFFBE0","texto_fraco":"FEDDB2","acento":"FF9B17","tinta":"1C0303","papel":"390505","painel_baixo":"4A0707","bloco":"FB9B1A","menu_grande":"6E0000","regua":"FF3333","barra":"DCB2AD","osso_por_papel":{"fundo":"FFFBE0","painel":"FFFBE0","painel_alto":"FFFBE0","linha":"2F0404","texto":"2F0404","texto_fraco":"2F0404","acento":"2F0404","tinta":"FFFBE0","papel":"FFFBE0","painel_baixo":"FFFBE0","bloco":"2F0404","menu_grande":"FFFBE0","regua":"2F0404"},"aviso_por_papel":{"fundo":"FF9B17","painel":"FF9B17","painel_alto":"FF9B17","painel_baixo":"FF9B17","papel":"FF9B17","menu_grande":"FF9B17","tinta":"FF9B17","acento":"663A00"}}
  },
  "Kyuubi": {
    "claro": {"fundo":"FFFDF0","painel":"FEF9D2","painel_alto":"FDF3B0","linha":"AF5B3E","texto":"2F0904","texto_fraco":"321106","acento":"CF6D04","tinta":"FEFBE1","papel":"FEFCEB","painel_baixo":"FEFBE5","bloco":"D54818","menu_grande":"FFF5B6","regua":"CCB300","barra":"908A67","osso_por_papel":{"fundo":"2F0904","painel":"2F0904","painel_alto":"2F0904","linha":"FEFBE1","texto":"FEFBE1","texto_fraco":"FEFBE1","acento":"2F0904","tinta":"2F0904","papel":"2F0904","painel_baixo":"2F0904","bloco":"000000","menu_grande":"2F0904","regua":"2F0904"},"aviso_por_papel":{"fundo":"B35E03","painel":"AC5B03","painel_alto":"A95903","painel_baixo":"B05D03","papel":"B35E03","menu_grande":"A95903","tinta":"B05D03","acento":"301901"}},
    "escuro": {"fundo":"2A0804","painel":"4B0F06","painel_alto":"71170A","linha":"C26F53","texto":"FEFBE1","texto_fraco":"F7C8B8","acento":"FB9E3A","tinta":"1C0602","papel":"390B05","painel_baixo":"4A0F06","bloco":"E85D2D","menu_grande":"6E0E00","regua":"FF4D33","barra":"DCB3AA","osso_por_papel":{"fundo":"FEFBE1","painel":"FEFBE1","painel_alto":"FEFBE1","linha":"2F0904","texto":"2F0904","texto_fraco":"2F0904","acento":"2F0904","tinta":"FEFBE1","papel":"FEFBE1","painel_baixo":"FEFBE1","bloco":"2F0904","menu_grande":"FEFBE1","regua":"2F0904"},"aviso_por_papel":{"fundo":"FB9E3A","painel":"FB9E3A","painel_alto":"FB9E3A","painel_baixo":"FB9E3A","papel":"FB9E3A","menu_grande":"FB9E3A","tinta":"FB9E3A","acento":"6A3802"}}
  },
  "Baku": {
    "claro": {"fundo":"F5F5FA","painel":"E2E1EF","painel_alto":"CBCAE2","linha":"63698A","texto":"070F2C","texto_fraco":"141623","acento":"1B1A55","tinta":"E8E7F8","papel":"F2F2F8","painel_baixo":"EEEEF6","bloco":"566097","menu_grande":"CDCCE9","regua":"423E8E","barra":"566097","osso_por_papel":{"fundo":"070F2C","painel":"070F2C","painel_alto":"070F2C","linha":"EBEBF4","texto":"EBEBF4","texto_fraco":"EBEBF4","acento":"EBEBF4","tinta":"070F2C","papel":"070F2C","painel_baixo":"070F2C","bloco":"EBEBF4","menu_grande":"070F2C","regua":"EBEBF4"},"aviso_por_papel":{"fundo":"1B1A55","painel":"1B1A55","painel_alto":"1B1A55","painel_baixo":"1B1A55","papel":"1B1A55","menu_grande":"1B1A55","tinta":"1B1A55","acento":"8180D8"}},
    "escuro": {"fundo":"060E27","painel":"0B1846","painel_alto":"112569","linha":"777D9D","texto":"EBEBF4","texto_fraco":"CDD0E2","acento":"6361CF","tinta":"04091A","papel":"091335","painel_baixo":"0B1845","bloco":"6B74AA","menu_grande":"011A6D","regua":"3A64F8","barra":"6B74AA","osso_por_papel":{"fundo":"EBEBF4","painel":"EBEBF4","painel_alto":"EBEBF4","linha":"070F2C","texto":"070F2C","texto_fraco":"070F2C","acento":"FFFFFF","tinta":"EBEBF4","papel":"EBEBF4","painel_baixo":"EBEBF4","bloco":"000000","menu_grande":"EBEBF4","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"7371D4","painel":"7D7BD7","painel_alto":"8D8BDC","painel_baixo":"7D7BD7","papel":"7876D5","menu_grande":"8583D9","tinta":"706ED3","acento":"F2F2FB"}}
  },
  "Jorogumo": {
    "claro": {"fundo":"FEF1FA","painel":"FCD4F0","painel_alto":"FAB3E4","linha":"8E3AB3","texto":"030530","texto_fraco":"250433","acento":"720455","tinta":"FDE2F5","papel":"FEECF8","painel_baixo":"FDE6F6","bloco":"9E12DB","menu_grande":"FFB6E8","regua":"CC008D","barra":"9E12DB","osso_por_papel":{"fundo":"030530","painel":"030530","painel_alto":"030530","linha":"FDE2F5","texto":"FDE2F5","texto_fraco":"FDE2F5","acento":"FDE2F5","tinta":"030530","papel":"030530","painel_baixo":"030530","bloco":"FDE2F5","menu_grande":"030530","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"720455","painel":"720455","painel_alto":"720455","painel_baixo":"720455","papel":"720455","menu_grande":"720455","tinta":"720455","acento":"FA74D7"}},
    "escuro": {"fundo":"02052C","painel":"04084D","painel_alto":"060D74","linha":"A24FC6","texto":"FDE2F5","texto_fraco":"E5B7F9","acento":"C40792","tinta":"02031D","papel":"03063B","painel_baixo":"04084C","bloco":"B128ED","menu_grande":"00076E","regua":"333FFF","barra":"B128ED","osso_por_papel":{"fundo":"FDE2F5","painel":"FDE2F5","painel_alto":"FDE2F5","linha":"FFFFFF","texto":"030530","texto_fraco":"030530","acento":"FDE2F5","tinta":"FDE2F5","papel":"FDE2F5","painel_baixo":"FDE2F5","bloco":"FFFFFF","menu_grande":"FDE2F5","regua":"FDE2F5"},"aviso_por_papel":{"fundo":"E208A8","painel":"EC08AF","painel_alto":"F726C0","painel_baixo":"EC08AF","papel":"E708AC","menu_grande":"F60DB9","tinta":"E208A8","acento":"FEE1F6"}}
  },
  "Tanuki": {
    "claro": {"fundo":"FBF6F3","painel":"F4E3DC","painel_alto":"ECCEC0","linha":"A96444","texto":"0A1F29","texto_fraco":"18191F","acento":"A56F63","tinta":"F8EDE7","papel":"FAF3EF","painel_baixo":"F9EFEA","bloco":"CA5723","menu_grande":"F5D1C0","regua":"AE4B1E","barra":"9B7769","osso_por_papel":{"fundo":"18191F","painel":"18191F","painel_alto":"18191F","linha":"000000","texto":"F8EDE7","texto_fraco":"F8EDE7","acento":"000000","tinta":"18191F","papel":"18191F","painel_baixo":"18191F","bloco":"000000","menu_grande":"18191F","regua":"F8EDE7"},"aviso_por_papel":{"fundo":"996459","painel":"8C5B50","painel_alto":"7B5047","painel_baixo":"946155","papel":"976357","menu_grande":"7E5248","tinta":"915F54","acento":"19100E"}},
    "escuro": {"fundo":"091C25","painel":"0F3242","painel_alto":"174A63","linha":"529EC3","texto":"F8EDE7","texto_fraco":"D3D4DC","acento":"A77166","tinta":"061319","papel":"0C2632","painel_baixo":"0F3141","bloco":"2DACE8","menu_grande":"094765","regua":"47B6EB","barra":"2DACE8","osso_por_papel":{"fundo":"F8EDE7","painel":"F8EDE7","painel_alto":"F8EDE7","linha":"18191F","texto":"18191F","texto_fraco":"18191F","acento":"000000","tinta":"F8EDE7","papel":"F8EDE7","painel_baixo":"F8EDE7","bloco":"18191F","menu_grande":"F8EDE7","regua":"18191F"},"aviso_por_papel":{"fundo":"AA766B","painel":"B78B82","painel_alto":"CCACA6","painel_baixo":"B78B82","papel":"B07F75","menu_grande":"C9A7A1","tinta":"A77166","acento":"1C1210"}}
  },
  "Nurarihyon": {
    "claro": {"fundo":"F8F6F6","painel":"EBE5E5","painel_alto":"DBD1D1","linha":"956659","texto":"1D1616","texto_fraco":"271510","acento":"AE6F00","tinta":"F8E7E7","papel":"F6F3F3","painel_baixo":"F3F0F0","bloco":"A95B44","menu_grande":"E0D4D4","regua":"725A5A","barra":"9C7575","osso_por_papel":{"fundo":"1D1616","painel":"1D1616","painel_alto":"1D1616","linha":"FFFFFF","texto":"F2EEEE","texto_fraco":"F2EEEE","acento":"000000","tinta":"1D1616","papel":"1D1616","painel_baixo":"1D1616","bloco":"FFFFFF","menu_grande":"1D1616","regua":"F2EEEE"},"aviso_por_papel":{"fundo":"9D6400","painel":"8E5B00","painel_alto":"805100","painel_baixo":"976000","papel":"9A6200","menu_grande":"835300","tinta":"945E00","acento":"1A1100"}},
    "escuro": {"fundo":"1A1414","painel":"2E2424","painel_alto":"453636","linha":"A87A6D","texto":"F2EEEE","texto_fraco":"E8CFC7","acento":"FFB22C","tinta":"170808","papel":"231B1B","painel_baixo":"2D2323","bloco":"BC7059","menu_grande":"402E2E","regua":"A58D8D","barra":"DCB1B2","osso_por_papel":{"fundo":"F2EEEE","painel":"F2EEEE","painel_alto":"F2EEEE","linha":"1D1616","texto":"1D1616","texto_fraco":"1D1616","acento":"1D1616","tinta":"F2EEEE","papel":"F2EEEE","painel_baixo":"F2EEEE","bloco":"1D1616","menu_grande":"F2EEEE","regua":"1D1616"},"aviso_por_papel":{"fundo":"FFB22C","painel":"FFB22C","painel_alto":"FFB22C","painel_baixo":"FFB22C","papel":"FFB22C","menu_grande":"FFB22C","tinta":"FFB22C","acento":"6E4600"}}
  },
  "Momotaro": {
    "claro": {"fundo":"FFFEF0","painel":"FFFBD1","painel_alto":"FFF7AD","linha":"7B8964","texto":"2B1608","texto_fraco":"1D2314","acento":"D86B04","tinta":"FFFCE0","papel":"FFFDEA","painel_baixo":"FFFCE4","bloco":"758D52","menu_grande":"FFF8B6","regua":"CCB800","barra":"758D52","osso_por_papel":{"fundo":"2B1608","painel":"2B1608","painel_alto":"2B1608","linha":"2B1608","texto":"FFFCE0","texto_fraco":"FFFCE0","acento":"2B1608","tinta":"2B1608","papel":"2B1608","painel_baixo":"2B1608","bloco":"2B1608","menu_grande":"2B1608","regua":"2B1608"},"aviso_por_papel":{"fundo":"B85B03","painel":"B45903","painel_alto":"B05703","painel_baixo":"B45903","papel":"B85B03","menu_grande":"B05703","tinta":"B45903","acento":"361B01"}},
    "escuro": {"fundo":"271407","painel":"45240C","painel_alto":"683612","linha":"CA7F4B","texto":"FFFCE0","texto_fraco":"DAE2CD","acento":"FDC086","tinta":"1A0D05","papel":"351B09","painel_baixo":"44230C","bloco":"F57720","menu_grande":"6B2F03","regua":"F6883C","barra":"D9B5A1","osso_por_papel":{"fundo":"FFFCE0","painel":"FFFCE0","painel_alto":"FFFCE0","linha":"2B1608","texto":"2B1608","texto_fraco":"2B1608","acento":"2B1608","tinta":"FFFCE0","papel":"FFFCE0","painel_baixo":"FFFCE0","bloco":"2B1608","menu_grande":"FFFCE0","regua":"2B1608"},"aviso_por_papel":{"fundo":"FDC086","painel":"FDC086","painel_alto":"FDC086","painel_baixo":"FDC086","papel":"FDC086","menu_grande":"FDC086","tinta":"FDC086","acento":"854202"}}
  },
  "Urashima Tarō": {
    "claro": {"fundo":"F9F9F6","painel":"ECECE4","painel_alto":"DDDDD0","linha":"529B90","texto":"14151F","texto_fraco":"0D2A25","acento":"118AB2","tinta":"F8F8E7","papel":"F6F6F3","painel_baixo":"F4F4EF","bloco":"2E9080","menu_grande":"E2E2D2","regua":"7B7B51","barra":"2E9080","osso_por_papel":{"fundo":"14151F","painel":"14151F","painel_alto":"14151F","linha":"14151F","texto":"F2F2ED","texto_fraco":"F2F2ED","acento":"14151F","tinta":"14151F","papel":"14151F","painel_baixo":"14151F","bloco":"14151F","menu_grande":"14151F","regua":"000000"},"aviso_por_papel":{"fundo":"0F7CA0","painel":"0E7394","painel_alto":"0D6886","painel_baixo":"0F789A","papel":"0F7A9D","menu_grande":"0D6C8B","tinta":"0F7A9D","acento":"031921"}},
    "escuro": {"fundo":"12131C","painel":"1F2132","painel_alto":"2F324C","linha":"66AEA3","texto":"F2F2ED","texto_fraco":"C4ECE6","acento":"118AB2","tinta":"080917","papel":"181926","painel_baixo":"1F2132","bloco":"4FC6B4","menu_grande":"262949","regua":"7A81B8","barra":"4FC6B4","osso_por_papel":{"fundo":"F2F2ED","painel":"F2F2ED","painel_alto":"F2F2ED","linha":"14151F","texto":"14151F","texto_fraco":"14151F","acento":"14151F","tinta":"F2F2ED","papel":"F2F2ED","painel_baixo":"F2F2ED","bloco":"14151F","menu_grande":"F2F2ED","regua":"14151F"},"aviso_por_papel":{"fundo":"118AB2","painel":"1295C0","painel_alto":"15A8D8","painel_baixo":"1295C0","papel":"118EB7","menu_grande":"14A0CF","tinta":"118AB2","acento":"031921"}}
  },
  "Kaguya-Hime": {
    "claro": {"fundo":"FAF8F4","painel":"F1EADF","painel_alto":"E6DAC6","linha":"63718A","texto":"0A0E29","texto_fraco":"141A23","acento":"4B5694","tinta":"F8F2E7","papel":"F9F6F1","painel_baixo":"F7F3EC","bloco":"576E97","menu_grande":"EEDFC7","regua":"9A7332","barra":"4B5694","osso_por_papel":{"fundo":"0A0E29","painel":"0A0E29","painel_alto":"0A0E29","linha":"FFFFFF","texto":"F6F1EA","texto_fraco":"F6F1EA","acento":"F6F1EA","tinta":"0A0E29","papel":"0A0E29","painel_baixo":"0A0E29","bloco":"F6F1EA","menu_grande":"0A0E29","regua":"000000"},"aviso_por_papel":{"fundo":"4B5694","painel":"4B5694","painel_alto":"4B5694","painel_baixo":"4B5694","papel":"4B5694","menu_grande":"4B5694","tinta":"4B5694","acento":"CFD3E7"}},
    "escuro": {"fundo":"090D25","painel":"101741","painel_alto":"182362","linha":"78859D","texto":"F6F1EA","texto_fraco":"CDD5E2","acento":"5D69AD","tinta":"060918","papel":"0C1132","painel_baixo":"101740","bloco":"6B82AA","menu_grande":"0A1764","regua":"495FE9","barra":"495FE9","osso_por_papel":{"fundo":"F6F1EA","painel":"F6F1EA","painel_alto":"F6F1EA","linha":"0A0E29","texto":"0A0E29","texto_fraco":"0A0E29","acento":"F6F1EA","tinta":"F6F1EA","papel":"F6F1EA","painel_baixo":"F6F1EA","bloco":"0A0E29","menu_grande":"F6F1EA","regua":"F6F1EA"},"aviso_por_papel":{"fundo":"6D78B5","painel":"7580B9","painel_alto":"868FC2","painel_baixo":"7580B9","papel":"707BB7","menu_grande":"7D87BD","tinta":"6B76B4","acento":"EFF0F7"}}
  },
  "Amaterasu": {
    "claro": {"fundo":"FEFAF1","painel":"FCF0D4","painel_alto":"FAE5B2","linha":"AB6442","texto":"300303","texto_fraco":"301407","acento":"DD5800","tinta":"FDF5E2","papel":"FEF8EC","painel_baixo":"FDF6E6","bloco":"CF571E","menu_grande":"FFEAB6","regua":"CC8F00","barra":"978364","osso_por_papel":{"fundo":"300303","painel":"300303","painel_alto":"300303","linha":"000000","texto":"FDF5E2","texto_fraco":"FDF5E2","acento":"300303","tinta":"300303","papel":"300303","painel_baixo":"300303","bloco":"000000","menu_grande":"300303","regua":"300303"},"aviso_por_papel":{"fundo":"C34E00","painel":"B84900","painel_alto":"B14600","painel_baixo":"C04C00","papel":"C34E00","menu_grande":"B44800","tinta":"C04C00","acento":"2C1200"}},
    "escuro": {"fundo":"2B0303","painel":"4D0505","painel_alto":"730707","linha":"BE7856","texto":"FDF5E2","texto_fraco":"F5CDBB","acento":"FF6500","tinta":"1D0202","papel":"3A0404","painel_baixo":"4C0505","bloco":"E16C34","menu_grande":"6E0000","regua":"FF3333","barra":"DCB2AD","osso_por_papel":{"fundo":"FDF5E2","painel":"FDF5E2","painel_alto":"FDF5E2","linha":"300303","texto":"300303","texto_fraco":"300303","acento":"300303","tinta":"FDF5E2","papel":"FDF5E2","painel_baixo":"FDF5E2","bloco":"300303","menu_grande":"FDF5E2","regua":"300303"},"aviso_por_papel":{"fundo":"FF6500","painel":"FF6500","painel_alto":"FF7A22","painel_baixo":"FF6500","papel":"FF6500","menu_grande":"FF6F11","tinta":"FF6500","acento":"512000"}}
  },
  "Vazio Infinito": {
    "claro": {"fundo":"F1F1FD","painel":"D6D6FA","painel_alto":"B7B7F6","linha":"52509D","texto":"0F0B28","texto_fraco":"0D0D2A","acento":"162E93","tinta":"E4E4FB","papel":"EDEDFD","painel_baixo":"E7E7FC","bloco":"3937B6","menu_grande":"B6B6FF","regua":"0000CC","barra":"3937B6","osso_por_papel":{"fundo":"0F0B28","painel":"0F0B28","painel_alto":"0F0B28","linha":"E4E4FB","texto":"E4E4FB","texto_fraco":"E4E4FB","acento":"E4E4FB","tinta":"0F0B28","papel":"0F0B28","painel_baixo":"0F0B28","bloco":"E4E4FB","menu_grande":"0F0B28","regua":"E4E4FB"},"aviso_por_papel":{"fundo":"162E93","painel":"162E93","painel_alto":"162E93","painel_baixo":"162E93","papel":"162E93","menu_grande":"162E93","tinta":"162E93","acento":"8DA0EE"}},
    "escuro": {"fundo":"0D0A24","painel":"171140","painel_alto":"231A60","linha":"6665B0","texto":"E4E4FB","texto_fraco":"C3C3ED","acento":"4362E3","tinta":"090718","papel":"120D31","painel_baixo":"17113F","bloco":"605ECE","menu_grande":"170C62","regua":"604DE5","barra":"605ECE","osso_por_papel":{"fundo":"E4E4FB","painel":"E4E4FB","painel_alto":"E4E4FB","linha":"FFFFFF","texto":"0F0B28","texto_fraco":"0F0B28","acento":"FFFFFF","tinta":"E4E4FB","papel":"E4E4FB","painel_baixo":"E4E4FB","bloco":"FFFFFF","menu_grande":"E4E4FB","regua":"E4E4FB"},"aviso_por_papel":{"fundo":"5672E6","painel":"5F7AE7","painel_alto":"6F87EA","painel_baixo":"5F7AE7","papel":"5C77E7","menu_grande":"657FE8","tinta":"536FE5","acento":"EFF2FD"}}
  },
  "Santuário Malévolo": {
    "claro": {"fundo":"FFF4F0","painel":"FFDFD1","painel_alto":"FFC6AD","linha":"BE492F","texto":"1B0033","texto_fraco":"370A00","acento":"500073","tinta":"FFEAE0","papel":"FFF1EA","painel_baixo":"FFECE4","bloco":"ED2A00","menu_grande":"FFCCB6","regua":"CC3F00","barra":"500073","osso_por_papel":{"fundo":"1B0033","painel":"1B0033","painel_alto":"1B0033","linha":"FFFFFF","texto":"FFEAE0","texto_fraco":"FFEAE0","acento":"FFEAE0","tinta":"1B0033","papel":"1B0033","painel_baixo":"1B0033","bloco":"1B0033","menu_grande":"1B0033","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"500073","painel":"500073","painel_alto":"500073","painel_baixo":"500073","papel":"500073","menu_grande":"500073","tinta":"500073","acento":"D36EFF"}},
    "escuro": {"fundo":"19002E","painel":"2C0052","painel_alto":"42007A","linha":"D05D45","texto":"FFEAE0","texto_fraco":"FFBEB0","acento":"AC00F7","tinta":"10001F","papel":"21003E","painel_baixo":"2B0050","bloco":"FF3F16","menu_grande":"3C006E","regua":"A133FF","barra":"A133FF","osso_por_papel":{"fundo":"FFEAE0","painel":"FFEAE0","painel_alto":"FFEAE0","linha":"1B0033","texto":"1B0033","texto_fraco":"1B0033","acento":"FFFFFF","tinta":"FFEAE0","papel":"FFEAE0","painel_baixo":"FFEAE0","bloco":"1B0033","menu_grande":"FFEAE0","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"BE28FF","painel":"C643FF","painel_alto":"D066FF","painel_baixo":"C643FF","papel":"C031FF","menu_grande":"CC58FF","tinta":"BA1BFF","acento":"FAEDFF"}}
  },
  "Dez Sombras": {
    "claro": {"fundo":"FEF5F0","painel":"FDE1D3","painel_alto":"FBC9B2","linha":"6E5994","texto":"171122","texto_fraco":"181027","acento":"412B6B","tinta":"FDEBE2","papel":"FEF1EB","painel_baixo":"FEEDE6","bloco":"6846A7","menu_grande":"FFCDB6","regua":"CC4100","barra":"6846A7","osso_por_papel":{"fundo":"171122","painel":"171122","painel_alto":"171122","linha":"FDEBE2","texto":"FDEBE2","texto_fraco":"FDEBE2","acento":"FDEBE2","tinta":"171122","papel":"171122","painel_baixo":"171122","bloco":"FDEBE2","menu_grande":"171122","regua":"FFFFFF"},"aviso_por_papel":{"fundo":"412B6B","painel":"412B6B","painel_alto":"412B6B","painel_baixo":"412B6B","papel":"412B6B","menu_grande":"412B6B","tinta":"412B6B","acento":"AD98D6"}},
    "escuro": {"fundo":"140F1F","painel":"241A37","painel_alto":"372853","linha":"826EA7","texto":"FDEBE2","texto_fraco":"D3C8E8","acento":"8161BF","tinta":"0D0817","papel":"1C142A","painel_baixo":"241A36","bloco":"7E5DBB","menu_grande":"2F1D51","regua":"8B6AC8","barra":"7E5DBB","osso_por_papel":{"fundo":"FDEBE2","painel":"FDEBE2","painel_alto":"FDEBE2","linha":"000000","texto":"171122","texto_fraco":"171122","acento":"FFFFFF","tinta":"FDEBE2","papel":"FDEBE2","painel_baixo":"FDEBE2","bloco":"FFFFFF","menu_grande":"FDEBE2","regua":"000000"},"aviso_por_papel":{"fundo":"8B6EC4","painel":"9479C9","painel_alto":"A38BD0","painel_baixo":"9479C9","papel":"9073C6","menu_grande":"9A81CC","tinta":"8769C2","acento":"F9F8FC"}}
  }
};

var PALETA_DE_FABRICA_ = {
  fundo: '120F1D', painel: '1E1733', painel_alto: '3D2E78', linha: '493F54',
  texto: 'F4F1F7', texto_fraco: '998BA9', tinta: '0A0810', papel: '17131F',
  painel_baixo: '1B142F', bloco: '756588', acento: '211940',
  menu_grande: '3B3360', regua: '8A7EC4',
};

var NOME_CEL_PALETA_ = 'PALETA_ESCOLHIDA';
// O rótulo tem intervalo nomeado próprio desde que rótulo e valor passaram a ter larguras
// diferentes (18/09/2026) — sem isso, repintarBordas_ não tinha como reconstruir a largura do
// rótulo a partir da do valor, porque não são mais a mesma.
var NOME_CEL_PALETA_ROTULO_ = 'PALETA_ROTULO';
// A caixinha de aviso embaixo do valor, com o mesmo problema do rótulo: a borda dela só se repinta se
// o repintarBordas_ souber onde ela mora.
var NOME_CEL_PALETA_AVISO_ = 'PALETA_AVISO';
// Até 25/09/2026 dizia "Aguarde de 30 a 40 segundos para ver o tema inteiro". A troca passou a entrar em
// passos (ver convergirPaleta_), aba por aba, sem pedir nada ao jogador.
var TEXTO_AVISO_PALETA_ = 'Veja a CARTEIRA primeiro; o restante termina enquanto você usa a ficha.\n' +
  'Durante a troca de cores, não feche nem recarregue esta página.';

/**
 * O valor que a caixa nasce mostrando, antes de qualquer escolha.
 *
 * NÃO é "Noite · Escuro": o `Noite` do catálogo (a paleta "roxa atual") saiu
 * do `derivar.py`, que ajusta cada tema pro contraste WCAG — e por isso os
 * treze tons do `Noite · Escuro` do catálogo já não são mais, em nenhum dos
 * treze, os mesmos hex que `PALETA_DE_FABRICA_` guarda (o que a ficha usa de
 * verdade desde que nasce, em `montarAba_`). Achado testando no Sheets em
 * 18/09/2026: a cor nunca trocava porque o "antes" de todo primeiro repaint
 * vinha de `PALETAS['Noite']['escuro']` — um tema válido, então a busca por
 * hex batia contra cores que a ficha nunca teve, e `troca` saía vazio pra
 * TODA a ficha, não só pra caixa nova.
 *
 * Esta string não existe no catálogo (não tem ' · ' nem bate com nome de
 * tema), então `coresDoNome_` sempre devolve null pra ela, e o "antes" cai
 * no `|| PALETA_DE_FABRICA_` de `repintarCoresDaAba_` — o mesmo fallback que já
 * existia, só que agora alguém aciona ele.
 */
var PALETA_INICIAL_ = 'Escolha uma paleta';

/**
 * Acha a caixa da maior imagem da aba, pra ancorar a paleta embaixo dela.
 *
 * Bug do dia 1 (achado testando no Sheets em 18/09/2026): Sheet.getImages()
 * só devolve imagem SOLTA sobre a grade (OverGridImage) — e a ficha nunca
 * solta imagem, decisão do Mizuki de 15/09/2026 registrada bem aqui em cima,
 * em montarAba_ (Ficha.gs): toda foto entra DENTRO da célula, com
 * newCellImage(). Pra essa ficha, cart.getImages() sempre volta vazio, então
 * configurarPaleta_ caía direto no "sem foto pra ancorar" e a caixa nunca
 * nascia — nem no construir(), nem no onOpen. Os 16 validadores passavam
 * porque nenhum deles roda a função de verdade contra um Sheets, só leem o
 * texto do arquivo.
 *
 * A troca: varrer os VALORES da área usada (getValues(), uma leitura só) até
 * achar um que seja imagem (a CellImage tem a propriedade valueType, sempre
 * igual a ValueType.IMAGE — é propriedade, não método; o verificar(), no
 * modelo.gs.js, já lia certo), e usar a mesclagem de quem achar. Mede pela
 * altura em linha da mesclagem, não em pixel — não tem pixel pra medir sem
 * OverGridImage mesmo.
 */
function acharCaixaDaFoto_(sh) {
  // 03/10/2026: a moldura saiu de dentro da caixa da foto, que ficou livre pro jogador inserir a imagem na célula (ver
  // ficha-v01/moldura_foto.py). A caixa vazia não tem imagem pra ser achada, e a imagem mais alta passaria a ser a de
  // outra arte: a CARTEIRA declara onde a caixa mora (`foto` no ABAS, [linha 1, coluna 1, linha 2, coluna 2]). A busca
  // pela imagem fica pra uma aba sem a declaração.
  var spec = ABAS.filter(function (a) { return a.nome === sh.getName(); })[0];
  if (spec && spec.foto) {
    return sh.getRange(spec.foto[0], spec.foto[1], spec.foto[2] - spec.foto[0] + 1, spec.foto[3] - spec.foto[1] + 1);
  }
  var nl = sh.getLastRow(), nc = sh.getLastColumn();
  if (nl < 1 || nc < 1) return null;
  var vals = sh.getRange(1, 1, nl, nc).getValues();
  var melhor = null, melhorAltura = 0;
  for (var r = 0; r < nl; r++) {
    for (var c = 0; c < nc; c++) {
      var v = vals[r][c];
      if (!v || v.valueType !== SpreadsheetApp.ValueType.IMAGE) continue;
      var celula = sh.getRange(r + 1, c + 1);
      var mesclas = celula.getMergedRanges();
      var caixa = mesclas.length ? mesclas[0] : celula;
      if (caixa.getNumRows() > melhorAltura) { melhorAltura = caixa.getNumRows(); melhor = caixa; }
    }
  }
  return melhor;
}

/**
 * Confere se a caixa da paleta já existe DE VERDADE — não só se o nome
 * consta na lista de intervalos nomeados, mas se ele ainda aponta pra uma
 * célula de uma aba viva.
 *
 * O Google não documenta se um intervalo nomeado preso a uma aba apagada
 * morre junto ou fica órfão apontando pra ela. Se ficar órfão, getRangeByName
 * ainda acha o NOME, mas ler algo dele (a aba que ele mora) explode.
 */
/**
 * Remove os intervalos nomeados da paleta que EXISTEM, e só eles.
 *
 * Bug achado testando no Sheets em 19/09/2026: `ss.removeNamedRange(nome)` num nome que não existe não
 * estoura na hora — o Spreadsheet Service enfileira a operação e o erro ("O intervalo "PALETA_AVISO" não
 * existe.") aparece na PRÓXIMA leitura, várias linhas depois, fora do try/catch que embrulhava a chamada.
 * O `PALETA_AVISO` era novo, então na primeira rodada do construir() depois dele nascer não existia, e o
 * construir() inteiro caía dentro do acharCaixaDaFoto_. Os dois nomes antigos só passavam porque já existiam
 * de uma rodada anterior — numa planilha nova, sem nenhum dos três, os três iam falhar. Listar os que
 * existem e remover cada um pelo próprio objeto não tem esse caminho.
 */
function removerNomesDaPaleta_(ss) {
  var meus = [NOME_CEL_PALETA_, NOME_CEL_PALETA_ROTULO_, NOME_CEL_PALETA_AVISO_];
  ss.getNamedRanges().forEach(function (nr) {
    if (meus.indexOf(nr.getName()) >= 0) nr.remove();
  });
}

function paletaJaMontada_(ss) {
  var alvo = ss.getRangeByName(NOME_CEL_PALETA_);
  if (!alvo) return false;
  try {
    alvo.getSheet().getName();
    return true;
  } catch (err) {
    removerNomesDaPaleta_(ss);
    return false;
  }
}

/**
 * A TROCA DE PALETA EM PASSOS, DENTRO DO GATILHO SIMPLES — 25/09/2026.
 *
 * O problema: numa cópia da ficha ("Arquivo › Fazer uma cópia") a cor não trocava. Desde 18/09 a troca
 * rodava num gatilho instalável, porque a ficha inteira (fundo e fonte de ~29 mil células, a arte e 22
 * chamadas de borda) não cabia nos 30 segundos de um onEdit simples. Só que gatilho instalável é de
 * quem o criou, não da planilha: a cópia não o leva, e o onOpen da cópia, sem autorização, não
 * consegue criar outro. O Mizuki não quer que o jogador tenha de ativar nada: "queria q só de copiar
 * já funcionasse". O código antigo dele, de outra ficha, funcionava em toda cópia porque trocava tudo
 * dentro do onEdit simples — e cabia, porque só mexia em fundo e fonte.
 *
 * A saída é caber em passos. Cada aba é um passo de cor, a arte é um passo, e a régua de cada aba é um
 * passo (e cada imagem da arte), na ordem em que o jogador vê (CARTEIRA e FICHA primeiro, que é a ordem do ABAS). Antes de
 * começar um passo, confere se ele cabe no que sobra do orçamento, pelo tempo que o mesmo passo levou
 * da última vez; se não cabe, para, e o próximo gatilho simples continua de onde parou. O primeiro
 * passo de uma chamada fresca sempre roda, pra nenhum passo lento ficar parado pra sempre.
 *
 * Quem continua: o onSelectionChange (clicar em qualquer célula), que é gatilho simples e viaja na
 * cópia, e o onOpen. Nenhum dos dois pede autorização.
 *
 * O estado mora em propriedades do documento: `paleta_feito` diz, passo a passo, qual paleta está
 * pintada ali. Por isso a troca é sempre "levar cada passo até a paleta da caixa", sem fila: se o
 * jogador escolhe outro tema no meio, os passos que já estavam na primeira vão da primeira pra segunda,
 * e os que não tinham saído vão direto. Um passo que morre no meio não grava, e é refeito; a busca de
 * resgate (papelPorHexGlobal_) acha a cor de qualquer paleta.
 *
 * Com os tempos medidos pelo Mizuki em 25/09/2026 (cores 15 a 18 s, régua 6 a 7 s, arte 6 a 9 s) a troca
 * não cabia numa execução. O pedido dele: a execução da troca faz as cores e a régua e termina; a arte
 * vai por último e, quando não cabe, entra na próxima vez que alguém mexer na ficha, sem aviso.
 */
var ORCAMENTO_SIMPLES_ = 25000;   // o gatilho simples morre aos 30 s; a folga cobre um passo mais lento que da última vez
var ESTIMATIVA_PASSO_ = 6000;     // passo desconhecido (ver estimativaDoPasso_)
var PROP_FEITO_ = 'paleta_feito', PROP_TEMPOS_ = 'paleta_tempos', PROP_PENDENTE_ = 'paleta_pendente';
var PROP_ULTIMA_ = 'paleta_ultima_troca', PROP_DETALHE_ = 'paleta_detalhe';
var PROP_BASE_ = 'paleta_base';
// Sai no verTemposDaPaleta, pra saber qual Codigo.gs está colado na planilha que mediu.
var VERSAO_PALETA_ = '17/10/2026-paleta-base';

/**
 * 02/10/2026: o menu rápido levou a FICHA de 150 para 345 linhas, 16 mil células, e o passo de cor dela sozinho passou
 * dos 30 segundos num Sheets lento (o teste 8 da regressao-paleta.js, com o Sheets três vezes mais lento: 33 s). A
 * aba grande vira passos de linhas, de até CELULAS_POR_PASSO_ células cada: o tamanho que a FICHA tinha antes, e que
 * cabia. A conta de cada célula não muda; só o trecho lido e gravado de cada vez.
 */
// A R53 tem recálculos mais caros: o bloco de 7.500 ainda excedeu 30 s no
// Sheets nativo. Blocos menores permitem gravar progresso antes do limite.
var CELULAS_POR_PASSO_ = 3500;
function trechosDaAba_(spec) {
  var limite = CELULAS_POR_PASSO_;
  var n = spec.rows * spec.cols;
  if (n <= limite) return null;
  var k = Math.ceil(n / limite), por = Math.ceil(spec.rows / k), out = [];
  for (var r = 1; r <= spec.rows; r += por) out.push([r, Math.min(spec.rows, r + por - 1)]);
  return out;
}

function passosDaPaleta_(primeira) {
  // As abas ocultas (DADOS, DADOS_INV) ficam de fora desde 25/09/2026: ninguém as vê, e cada aba lida e
  // reescrita é tempo que falta pra troca caber nos 30 segundos do gatilho simples.
  var abas = ABAS.filter(function (spec) { return !spec.oculta && !spec.paleta_fixa; });
  // Aba por aba, cor e régua juntas, começando pela que o jogador está olhando (a CARTEIRA, na troca,
  // porque a caixa mora lá; a aba em que ele clicou, na continuação). Com os tempos do Mizuki, cor e régua
  // de todas somam 22 a 25 s, colado no orçamento: o que sobrar é de uma aba que ele não está vendo, e ela
  // passa pra frente assim que ele a abre (ver onSelectionChange). Ordem do ABAS no resto: FICHA em segundo.
  // 07/10/2026: a aba muito grande (a INVOCAÇÕES com doze fichas: 53 mil células, oito passos de cor e quatro de régua)
  // vai para o fim da fila, para a FICHA PESSOAL e o GLOSSÁRIO não esperarem por ela. Se é nela que o jogador está, ela
  // passa na frente como qualquer outra, na linha de baixo.
  // Prioridade da aba independe do tamanho escolhido para cada bloco.
  var muitoGrande = function (spec) { return spec.rows * spec.cols > 30000 ? 1 : 0; };
  abas.sort(function (a, b) { return muitoGrande(a) - muitoGrande(b); });
  abas.sort(function (a, b) { return (b.nome === primeira) - (a.nome === primeira); });
  // A barra cheia é uma célula na DADOS, lida pelas barras de todas as abas.
  // A prévia completa da CARTEIRA passa à frente dela no retorno, abaixo.
  var passos = ['barra'];
  abas.forEach(function (spec) {
    // a aba grande vai por trechos, e a régua vem logo depois do primeiro: a parte de cima é a que o jogador vê primeiro
    // (na FICHA, a ficha de antes do menu rápido), e o resto da cor vem depois dela
    var trechos = trechosDaAba_(spec) || [null];
    // 07/10/2026: a régua da aba grande também vai em partes (ver partesDaBorda_); a da aba pequena segue num passo só
    var nb = partesDaBorda_(spec);
    trechos.forEach(function (t, i) {
      passos.push('cor:' + spec.nome + (t ? ':' + t[0] + '-' + t[1] : ''));
      if (i === 0 && (spec.bordas || []).length) passos.push('borda:' + spec.nome + (nb ? ':0' : ''));
      if (i === 0) for (var p = 1; p < nb; p++) passos.push('borda:' + spec.nome + ':' + p);
    });
  });
  // A arte das demais abas vem por último. A da CARTEIRA será promovida junto da prévia completa.
  // O que não cabe termina quando alguém mexer na
  // ficha, sem aviso, quando não couber junto. Depois das cores também porque a cor dela é escolhida contra
  // o fundo NOVO da célula. Uma imagem por passo: reenviar imagem é a chamada mais cara da troca.
  abas.forEach(function (spec) {
    (spec.imgs || []).forEach(function (im, n) { passos.push('arte:' + spec.nome + ':' + n); });
  });
  // A prévia inclui imagens e bordas. Mantém os IDs para retomar trocas antigas.
  var carteira = passos.filter(function (p) { return p.split(':')[1] === 'CARTEIRA'; });
  return carteira.concat(passos.filter(function (p) { return p.split(':')[1] !== 'CARTEIRA'; }));
}

/**
 * Quanto um passo que esta planilha ainda não mediu deve levar, pelos tempos do Mizuki (25/09/2026): a cor
 * lê e grava fundo e fonte, ~0,7 ms por célula no total, mais o fixo das chamadas; a régua e cada imagem, ~1,5 s. Chute alto de
 * propósito, mas não tanto que a primeira troca de uma cópia pare antes da hora.
 */
function celulasDoPassoDeCor_(passo) {
  var partes = passo.split(':');
  var spec = ABAS.filter(function (a) { return a.nome === partes[1]; })[0];
  if (!spec) return 0;
  var t = partes[2] ? partes[2].split('-').map(Number) : [1, spec.rows];
  return (t[1] - t[0] + 1) * spec.cols;
}
function estimativaDoPasso_(passo, tempos) {
  var partes = passo.split(':');
  if (partes[0] === 'cor') {
    var n = celulasDoPassoDeCor_(passo);
    if (!n) return ESTIMATIVA_PASSO_;
    // 02/10/2026: num Sheets mais lento que o de fábrica, o passo de cor ainda não medido custava o triplo da conta e
    // estourava os 30 s (o teste 8). Com algum passo de cor já medido nesta planilha, a estimativa usa o mais lento
    // deles por célula, se ele passar da conta de fábrica.
    var porCelula = 0.75, fixo = 6000;
    Object.keys(tempos || {}).forEach(function (k) {
      var nk = k.indexOf('cor:') === 0 ? celulasDoPassoDeCor_(k) : 0;
      if (nk >= 1000) porCelula = Math.max(porCelula, (tempos[k] - fixo) / nk);
    });
    return Math.round(n * porCelula) + fixo;
  }
  // 01/10/2026: a régua custa por chamada, e a FICHA PESSOAL tem 550 faixas, mais que as 522 da FICHA. As caixas de
  // quatro lados vão em lotes de 400, e os lados soltos em até quatro chamadas a mais (ver repintarBordas_).
  if (partes[0] === 'borda') {
    var aba = ABAS.filter(function (a) { return a.nome === partes[1]; })[0];
    // a régua em partes: cada parte tem até CHAMADAS_DE_BORDA_POR_PASSO_ chamadas
    if (aba && partes[2] !== undefined) {
      var resto = chamadasDeBorda_(aba).length - Number(partes[2]) * CHAMADAS_DE_BORDA_POR_PASSO_;
      return Math.max(12000, Math.max(1, Math.min(CHAMADAS_DE_BORDA_POR_PASSO_, resto)) * 3500);
    }
    var faixas = {};
    ((aba && aba.bordas) || []).forEach(function (b) { b[3].forEach(function (f) { faixas[f] = true; }); });
    return Math.max(12000, (Math.ceil(Object.keys(faixas).length / 400) + 4) * 3500);
  }
  if (partes[0] === 'barra') return 600;   // lê duas colunas da DADOS e grava uma célula
  return 1500;
}

/**
 * Pra rodar no editor do Apps Script depois de uma troca de tema: mostra no registro quanto cada passo
 * levou da última vez, do mais lento pro mais rápido, e o total. É o número que diz se a troca cabe
 * inteira nos 30 segundos do gatilho simples, e onde cortar se não couber.
 */
function verTemposDaPaleta() {
  var props = PropertiesService.getDocumentProperties();
  var t = lerJson_(props.getProperty(PROP_TEMPOS_));
  var u = lerJson_(props.getProperty(PROP_ULTIMA_));
  // Só os passos que esta versão roda: tempo guardado por uma versão anterior não entra na soma.
  var chaves = passosDaPaleta_().filter(function (k) { return t[k] !== undefined; });
  chaves.sort(function (a, b) { return t[b] - t[a]; });
  var soma = chaves.reduce(function (s, k) { return s + t[k]; }, 0);
  var linhas = ['versão do Codigo.gs: ' + VERSAO_PALETA_,
                'soma dos passos: ' + soma + ' ms (' + chaves.length + ' de ' + passosDaPaleta_().length + ' medidos)'];
  if (u.alvo) {
    linhas.push('última troca: ' + u.alvo + ', em ' + u.execucoes + ' execução(ões)' +
                (u.fim ? ', do começo ao fim ' + (u.fim - u.inicio) + ' ms' : ', ainda não terminou'));
  }
  if (u.carteira) linhas.push('CARTEIRA completa em ' + (u.carteira - u.inicio) + ' ms');
  if (u.passos) linhas.push('passos desta troca: ' + Object.keys(u.passos).length + ', soma ' +
    Object.keys(u.passos).reduce(function (s, k) { return s + u.passos[k]; }, 0) + ' ms');
  var d = lerJson_(props.getProperty(PROP_DETALHE_));
  var detalhe = Object.keys(d).map(function (aba) {
    return '  ' + aba + ' (' + d[aba].celulas + ' células): lê ' + d[aba].le + ' ms, conta ' + d[aba].conta +
           ' ms, gravação confirmada ' + (d[aba].grava === undefined ? (d[aba].fundo + d[aba].fonte) : d[aba].grava) + ' ms';
  });
  Logger.log(linhas.concat(chaves.map(function (k) { return k + ': ' + t[k] + ' ms'; }),
                           ['por dentro dos passos de cor:'], detalhe).join('\n'));
}

function lerJson_(txt) {
  try { return JSON.parse(txt || '{}') || {}; } catch (err) { return {}; }
}

/**
 * Leva a ficha, passo a passo, até a paleta que está escrita na caixa. Devolve null quando terminou,
 * e o nome do passo em que parou por falta de tempo (deixando `paleta_pendente` marcado pra quem vier
 * depois). O "antes" de cada passo de cor é o que `paleta_feito` diz que está pintado ali; `dica` é o
 * valor que a caixa tinha antes da edição, e vale só pra passo nunca gravado sem `paleta_atual` — a cópia
 * cujas propriedades não vieram junto.
 */
function convergirPaleta_(inicio, orcamento, dica, primeira, estado) {
  var ss = SpreadsheetApp.getActive();
  var props = PropertiesService.getDocumentProperties();
  var estados = estado || props.getProperties();
  // A edição já traz o texto escolhido. Ler a célula novamente pode esperar
  // o recálculo da ficha inteira e consumir o gatilho antes da primeira cor.
  var novo = nomeCanonicoDaPaleta_(estados[PROP_PENDENTE_]);
  if (!coresDoNome_(novo)) {
    var alvo = ss.getRangeByName(NOME_CEL_PALETA_);
    novo = alvo ? nomeCanonicoDaPaleta_(alvo.getCell(1, 1).getValue()) : '';
  }
  var agora = coresDoNome_(novo);
  if (!agora) { props.deleteProperty(PROP_PENDENTE_); return null; }
  if (estados[PROP_PENDENTE_] !== novo) props.setProperty(PROP_PENDENTE_, novo);

  var feito = lerJson_(estados[PROP_FEITO_]);
  Object.keys(feito).forEach(function (k) { feito[k] = nomeCanonicoDaPaleta_(feito[k]); });
  var tempos = lerJson_(estados[PROP_TEMPOS_]);
  var detalhe = lerJson_(estados[PROP_DETALHE_]);
  var geral = nomeCanonicoDaPaleta_(estados.paleta_atual);   // o que o esquema de antes pintou na ficha inteira
  var velho = nomeCanonicoDaPaleta_(dica);
  if (!coresDoNome_(velho)) velho = '';
  var passos = passosDaPaleta_(primeira || 'CARTEIRA'), andou = 0;
  // 17/10/2026, a deriva da descartável D: numa cópia as propriedades não vêm, e o passo ainda sem registro tomava
  // como "antes" a `dica` de CADA edição. Trocando A→B e voltando a A antes de B terminar, o passo que ainda estava
  // em A era lido como B: o FBE4EF do Mizuki Escuro (texto) virava a tinta do Claro, e a rede de legibilidade o
  // levava ao texto fraco (F1BFD6). A base é a paleta pintada quando a primeira troca começou, gravada uma vez só:
  // passo sem registro nunca foi repintado desde então, então é nela que ele está.
  var base = estados[PROP_BASE_];
  if (!base && passos.some(function (p) { return !feito[p]; })) {
    base = geral || velho || PALETA_INICIAL_;
    props.setProperty(PROP_BASE_, base);
  }
  // O relatório da troca: quando começou, em quantas execuções, e quando acabou (ver verTemposDaPaleta).
  var ultima = lerJson_(estados[PROP_ULTIMA_]);
  if (nomeCanonicoDaPaleta_(ultima.alvo) !== novo || ultima.fim) ultima = { alvo: novo, inicio: inicio, execucoes: 0, passos: {} };
  ultima.execucoes++;

  for (var i = 0; i < passos.length; i++) {
    var passo = passos[i];
    if (feito[passo] === novo) continue;
    var gasto = Date.now() - inicio;
    var fresca = andou === 0 && gasto < 3000;
    if (!fresca && gasto + (tempos[passo] || estimativaDoPasso_(passo, tempos)) > orcamento) {
      return passo;
    }
    var t0 = Date.now();
    var partes = passo.split(':'), tipo = partes[0], nome = partes[1];
    if (tipo === 'barra') {
      try { pintarBarra_(ss, agora); } catch (err) { console.log('barra: ' + err.message); }
    } else if (tipo === 'cor') {
      var spec = ABAS.filter(function (a) { return a.nome === nome; })[0];
      var trecho = partes[2] ? partes[2].split('-').map(Number) : null;
      repintarCoresDaAba_(ss, spec, feito[passo] || base || geral || velho || PALETA_INICIAL_, novo, trecho);
    } else if (tipo === 'arte') {
      repintarArte_(ss, agora, candidatosDeFonte_(agora, coresOpostas_(novo)), nome, Number(partes[2]));
    } else {
      // A régua compara contra a de FÁBRICA (fixa), não contra o "antes": não depende do histórico.
      repintarBordas_(ss, '#' + String(agora.regua || '').toUpperCase(), nome, partes[2] === undefined ? null : Number(partes[2]));
    }
    // O Sheets guarda a escrita e só a executa na próxima leitura: sem o flush, o tempo de um passo caía
    // no seguinte (achado com os números do Mizuki em 25/09/2026), e a conta do orçamento errava junto.
    var antesFlush = Date.now();
    SpreadsheetApp.flush();
    if (tipo === 'cor') {
      var chaveDetalhe = nome + (trecho ? ' ' + trecho[0] + '-' + trecho[1] : '');
      DETALHE_COR_[chaveDetalhe].grava += Date.now() - antesFlush;
    }
    feito[passo] = novo;
    tempos[passo] = Date.now() - t0;
    andou++;
    ultima.passos = ultima.passos || {};
    ultima.passos[passo] = tempos[passo];
    if (!ultima.carteira && passos.filter(function (p) { return p.split(':')[1] === 'CARTEIRA'; })
        .every(function (p) { return feito[p] === novo; })) ultima.carteira = Date.now();
    Object.keys(DETALHE_COR_).forEach(function (k) { detalhe[k] = DETALHE_COR_[k]; });
    props.setProperties({ paleta_feito: JSON.stringify(feito), paleta_tempos: JSON.stringify(tempos),
                          paleta_ultima_troca: JSON.stringify(ultima), paleta_detalhe: JSON.stringify(detalhe) });
    console.log('paleta ' + novo + ' · ' + passo + ': ' + tempos[passo] + ' ms');
  }

  props.setProperty('paleta_atual', novo);
  if (andou) { ultima.fim = Date.now(); props.setProperty(PROP_ULTIMA_, JSON.stringify(ultima)); }
  // Se o jogador escolheu outro tema enquanto este rodava, ainda tem trabalho: não desmarca.
  // Confira a escolha real ao concluir: eventos de edição podem chegar fora
  // de ordem. Essa leitura acontece uma vez no fim, não a cada continuação.
  var escolhaFinal = ss.getRangeByName(NOME_CEL_PALETA_);
  var pedidoFinal = escolhaFinal ? nomeCanonicoDaPaleta_(escolhaFinal.getCell(1, 1).getValue()) : '';
  if (pedidoFinal !== novo) {
    props.setProperty(PROP_PENDENTE_, pedidoFinal || '1');
    return passos[0];
  }
  props.deleteProperty(PROP_PENDENTE_);
  return null;
}

/**
 * A BARRA CHEIA — 01/10/2026, pedido do Mizuki testando no Sheets: "as cores das barras do sistema não estão
 * acompanhando tão bem as paletas". A barra de vida, de energia e de integridade da FICHA, e a de carga e a de XP da
 * FICHA PESSOAL, tinham o osso de fábrica escrito dentro da SPARKLINE: um bege parado em toda paleta. Agora as cinco
 * leem a cor de uma célula da DADOS, a conta "cor da barra cheia", e a troca de tema só grava essa célula com a
 * `barra` do tema (ver o derivar.py: a tinta de enfeite, desde que não se confunda com o âmbar e o vermelho). O âmbar
 * e o vermelho de vida baixa continuam fixos, pela decisão A5. A célula é achada pelo índice da FICHA PESSOAL; numa
 * ficha de antes desta data ela não existe, e a barra fica no osso, como estava.
 */
var CAMPO_DA_BARRA_ = 'cor da barra cheia';
function pintarBarra_(ss, agora) {
  if (!agora || !agora.barra) return false;
  var a1 = indicePessoal_()[CAMPO_DA_BARRA_];
  if (!a1) return false;
  var cel = ss.getSheetByName('DADOS').getRange(a1);
  var cor = '#' + String(agora.barra).toUpperCase();
  if (String(cel.getValue()) !== cor) cel.setValue(cor);
  return true;
}

/**
 * A porta de entrada dos gatilhos simples. Barata quando não há nada pendente (lê uma propriedade e
 * volta), pra poder morar no onSelectionChange, que roda a cada clique.
 *
 * O lock serializa duas chamadas ao mesmo tempo (a edição da caixa e um clique logo depois, por
 * exemplo), e é tryLock(0): quem não pega volta na hora, e o pendente fica pra próxima. Se o
 * LockService não estiver disponível, segue sem ele — a busca de resgate conserta uma mistura.
 */
function continuarPaleta_(inicio, dica, marcar, onde, escolha) {
  try {
    var props = PropertiesService.getDocumentProperties();
    if (marcar) {
      props.setProperty(PROP_PENDENTE_, coresDoNome_(escolha) ? nomeCanonicoDaPaleta_(escolha) : '1');
    } else if (!props.getProperty(PROP_PENDENTE_)) return;
    var lock = null;
    try {
      // Só serializa as trocas deste projeto. As edições de cartões usam o
      // DocumentLock e não precisam esperar pela pintura de cores/arte.
      lock = LockService.getScriptLock();
      if (!lock.tryLock(0)) return;
    } catch (err) { lock = null; }
    try {
      // Capture o progresso sob bloqueio: um callback anterior pode ter
      // terminado entre a consulta do marcador e a aquisição do lock.
      var estados = props.getProperties();
      if (!estados[PROP_PENDENTE_]) return;
      // Sem aviso nenhum desde 25/09/2026 ("exigir isso do usuario é meio chato"): o que sobra é de aba
      // que o jogador não está vendo, ou arte, e termina na próxima vez que ele mexer na ficha.
      // `onde` é a célula que o jogador tocou: a aba dela passa na frente. Lida só aqui, depois de saber que
      // há trabalho, porque o onSelectionChange roda a cada clique.
      convergirPaleta_(inicio, ORCAMENTO_SIMPLES_, dica, onde ? onde.getSheet().getName() : null, estados);
    } finally {
      if (lock) lock.releaseLock();
    }
  } catch (err) {
    console.log('paleta: ' + err.message);
  }
}

function ehCelulaDaPaleta_(range) {
  var alvo = SpreadsheetApp.getActive().getRangeByName(NOME_CEL_PALETA_);
  return !!alvo && range.getSheet().getName() === alvo.getSheet().getName()
    && range.getA1Notation() === alvo.getCell(1, 1).getA1Notation();
}

/** Gatilho simples: cada clique continua uma troca de paleta que parou por tempo. */
function onSelectionChange(e) {
  try { abrirFichaDaInvocacao_(e); } catch (err) { console.log('invocações, abrir a ficha: ' + err.message); }
  continuarPaleta_(e && typeof e.r53Inicio_ === 'number' ? e.r53Inicio_ : Date.now(), null, false, e && e.range);
}

/**
 * 08/10/2026, do pente-fino no Sheets: "O link da segunda invocação chega ao cabeçalho, mas a ficha continua recolhida
 * e é preciso abrir o grupo pelo + lateral". A ligação é uma fórmula e não abre grupo; quem abre é este gatilho,
 * quando a seleção chega na célula em que o link cai (o número da ficha, na lombada dela): o grupo de linhas da
 * fileira e o grupo de colunas da coluna de fichas, se estiverem fechados. Clicar nesse número com a ficha fechada
 * também a abre, e clicar no número grande ou no título dela também (do teste dele: "clicar no número grande '2' em
 * I207 não abriu a invocação"; é onde o olho vai). Onde cada ficha cai e o que abrir, o ABAS diz (`abrir`). Devolve
 * true se abriu alguma coisa.
 */
function abrirFichaDaInvocacao_(e) {
  if (!e || !e.range) return false;
  var spec = ABAS.filter(function (s) { return s.nome === ABA_INVOCACOES_; })[0];
  if (!spec || !spec.abrir) return false;
  // este gatilho roda a cada clique, em toda aba: primeiro o endereço, que quase nunca bate, e só então a aba
  var onde = e.range.getA1Notation().split(':')[0];
  var a = spec.abrir.filter(function (x) { return x[0] === onde; })[0];
  if (!a) return false;
  var aba = e.range.getSheet();
  if (aba.getName() !== ABA_INVOCACOES_) return false;
  var abriu = false;
  var abre = function (grupo) { if (grupo && grupo.isCollapsed()) { grupo.expand(); abriu = true; } };
  try { abre(aba.getRowGroup(a[1], 1)); } catch (err) { console.log('invocações, o grupo da fileira: ' + err.message); }
  try { abre(aba.getColumnGroup(a[2], 1)); } catch (err) { console.log('invocações, o grupo da coluna: ' + err.message); }
  return abriu;
}

/**
 * Cria a caixa da paleta na CARTEIRA, embaixo da foto.
 *
 * Bug achado testando no Sheets em 18/09/2026: o intervalo nomeado
 * SOBREVIVE ao construir() apagar e recriar a CARTEIRA — o nome da aba é o
 * mesmo ("CARTEIRA"), e o Google parece religar o intervalo nomeado à aba
 * nova pelo nome, não por um id interno. Isso quer dizer que "já existia"
 * (paletaJaMontada_) continuava batendo depois de uma rodada de construir()
 * inteira, com uma versão MAIS NOVA do Codigo.gs — a caixa antiga (posição,
 * largura, borda) sobrevivia por baixo da ficha nova inteira, porque
 * configurarPaleta_ nunca era chamada de novo pra valer. Foi assim que a
 * borda da caixa ficou presa na régua velha mesmo com o resto da ficha
 * repintado: repintarBordas_ procurava o intervalo NOME_CEL_PALETA_ROTULO_
 * (criado só numa versão mais nova desta função), não achava, e pulava as
 * duas bordas da caixa inteira.
 *
 * O `force` existe por causa disso: o construir() (Ficha.gs) sempre chama
 * com `force=true`, porque ele MESMO já decidiu apagar tudo — a caixa da
 * paleta não é exceção. O onOpen chama sem `force`, porque aí sim precisa
 * ser idempotente: reabrir a ficha não pode apagar uma paleta que o jogador
 * já escolheu.
 */
function configurarPaleta_(ss, force) {
  var preparada = PropertiesService.getDocumentProperties();
  if (!force && preparada.getProperty('paleta_menu_versao') === VERSAO_MENU_PALETA_) return 'já existia';
  if (force) {
    removerNomesDaPaleta_(ss);
    // A ficha acabou de nascer nas cores de fábrica: o registro de passos da troca não vale mais.
    var props = PropertiesService.getDocumentProperties();
    [PROP_FEITO_, PROP_PENDENTE_, 'paleta_menu_versao'].forEach(function (k) { props.deleteProperty(k); });
  } else if (paletaJaMontada_(ss)) {
    // Ficha montada antes de o texto do aviso mudar: troca só o texto, no onOpen, sem remontar a caixa.
    atualizarMenuDaPaleta_(ss);
    return 'já existia';
  }
  var cart = ss.getSheetByName('CARTEIRA');
  if (!cart) return 'sem CARTEIRA';
  var caixaFoto = acharCaixaDaFoto_(cart);
  if (!caixaFoto) return 'sem foto pra ancorar';
  // Posição pedida pelo Mizuki em 18/09/2026, contra o Kaori.xlsx: cinco linhas abaixo da foto
  // pro rótulo (não duas — sobrava pouco ar), o valor com o dobro da altura (duas linhas, não
  // uma). E as duas larguras são DIFERENTES, não a mesma — achado numa correção depois da
  // primeira tentativa: o rótulo fica dois mais estreito que a foto (até a coluna I), e o valor
  // fica dois mais LARGO que a foto (até a M) — a caixa evasa pra baixo, não um retângulo só.
  var linhaBase = caixaFoto.getLastRow();
  var col = caixaFoto.getColumn();
  var largRotulo = caixaFoto.getNumColumns() - 2;
  var largValor = caixaFoto.getNumColumns() + 2;

  var rotulo = cart.getRange(linhaBase + 5, col, 1, largRotulo);
  var valor = cart.getRange(linhaBase + 6, col, 2, largValor);
  // 19/09/2026, pedido do Mizuki: "galera é impaciente". A troca repinta a ficha inteira, célula a
  // célula, e leva de 30 a 40 segundos conforme o tema — uma linha logo embaixo do menu, do mesmo
  // tamanho dele, avisa que é pra esperar.
  var aviso = cart.getRange(linhaBase + 8, col, 1, largValor);

  // O mesmo par rótulo/valor de toda caixa de campo da ficha (CAMINHO, NÍVEL, ...): Oswald
  // pequeno e sem negrito no rótulo, Castoro grande no valor, moldura média na cor da régua
  // fechando os dois como uma peça só — copiado célula a célula de O17:O18 (CAMINHO) no
  // Kaori.xlsx que o Mizuki testou, porque a caixa da paleta tinha nascido sem nenhuma borda e
  // com a fonte errada (Roboto em vez de Castoro) no valor.
  var BORDA_CAIXA = SpreadsheetApp.BorderStyle.SOLID_MEDIUM;

  rotulo.merge()
    .setValue('PALETA')
    .setFontFamily('Oswald').setFontSize(8).setFontWeight('normal')
    .setFontColor('#' + PALETA_DE_FABRICA_.texto_fraco)
    .setHorizontalAlignment('center').setVerticalAlignment('middle')
    .setBackground('#' + PALETA_DE_FABRICA_.painel_alto)
    .setBorder(true, true, true, true, false, false, '#' + PALETA_DE_FABRICA_.regua, BORDA_CAIXA);

  var opcoes = opcoesDaPaleta_();
  // Igual ao menu do Caminho e da Trilha (menusSuspensos_, modelo.gs.js): allowInvalid true,
  // porque o valor inicial (PALETA_INICIAL_) não é uma opção de verdade da lista, só um convite.
  var regra = SpreadsheetApp.newDataValidation()
    .requireValueInList(opcoes, true).setAllowInvalid(true).build();

  valor.merge()
    .setValue(PALETA_INICIAL_)
    .setDataValidation(regra)
    .setFontFamily('Castoro').setFontSize(11).setWrap(true)
    .setFontColor('#' + PALETA_DE_FABRICA_.texto)
    .setHorizontalAlignment('center').setVerticalAlignment('middle')
    .setBackground('#' + PALETA_DE_FABRICA_.painel)
    .setBorder(true, true, true, true, false, false, '#' + PALETA_DE_FABRICA_.regua, BORDA_CAIXA);

  aviso.merge()
    .setValue(TEXTO_AVISO_PALETA_)
    .setFontFamily('Oswald').setFontSize(8).setWrap(true).setFontWeight('normal').setFontStyle('normal')
    .setFontColor('#' + PALETA_DE_FABRICA_.texto_fraco)
    .setHorizontalAlignment('center').setVerticalAlignment('middle')
    .setBackground('#' + PALETA_DE_FABRICA_.painel)
    .setBorder(true, true, true, true, false, false, '#' + PALETA_DE_FABRICA_.regua, BORDA_CAIXA);

  aviso.getSheet().setRowHeight(aviso.getRow(), 32);

  ss.setNamedRange(NOME_CEL_PALETA_, valor);
  ss.setNamedRange(NOME_CEL_PALETA_ROTULO_, rotulo);
  ss.setNamedRange(NOME_CEL_PALETA_AVISO_, aviso);
  PropertiesService.getDocumentProperties().setProperty('paleta_atual', PALETA_INICIAL_);
  preparada.setProperty('paleta_menu_versao', VERSAO_MENU_PALETA_);
  return 'criada em CARTEIRA!' + valor.getA1Notation();
}

/**
 * Abertura simples: monta os controles e retoma uma troca pendente.
 * A revisão de ajudas e da caixa da paleta roda em revisarAbertura(), pelo
 * acionador instalável, sem disputar o limite de trinta segundos.
 */
function onOpen(e) {
  if (typeof r53CuraMenu_ === "function") r53CuraMenu_();
  var inicio = e && typeof e.r53Inicio_ === 'number' ? e.r53Inicio_ : Date.now();
  if (typeof salarioAbrir_ === 'function') salarioAbrir_();
  if (typeof r53Menu_ === 'function') r53Menu_();
  continuarPaleta_(inicio);
}

/** Revisão instalável: leituras calculadas podem exceder os 30 s do evento simples. */
function revisarAbertura() {
  var n = notasDosTipos_();
  var paleta = configurarPaleta_(SpreadsheetApp.getActive());
  console.log(JSON.stringify({revisaoAbertura:'OK',notasAtualizadas:n,paleta:paleta}));
  return {notas:n,paleta:paleta};
}

/**
 * O que sobrou do gatilho instalável (18/09 a 25/09/2026). Ele trocava a paleta com 6 minutos de
 * orçamento, mas não viajava nas cópias; a troca agora roda em passos no gatilho simples (ver
 * convergirPaleta_), igual na original e em toda cópia. A função fica porque a original do Mizuki
 * ainda tem um gatilho instalado apontando pra ela: na primeira edição depois do Codigo.gs novo, ele
 * se apaga sozinho. Sem esta função, o gatilho velho falharia a cada edição.
 *
 * Duas lições da vida dela continuam no código novo: a caixa da paleta é mesclada, e num edit numa
 * célula mesclada o e.range é só a âncora — por isso ehCelulaDaPaleta_ compara contra
 * alvo.getCell(1, 1). E duas trocas ao mesmo tempo misturavam as cores — por isso o lock em
 * continuarPaleta_.
 */
function aplicarPaleta_(e) {
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (t.getHandlerFunction() === 'aplicarPaleta_') ScriptApp.deleteTrigger(t);
    });
  } catch (err) { /* sem autorização não chega aqui: quem roda este gatilho já autorizou */ }
}

// Nomes antigos continuam válidos; a descrição é apenas a legenda do menu.
var DESCRICOES_PALETAS_ = {
  "Mizuki": [
    "rosa e magenta",
    "ameixa e rosa"
  ],
  "Noite": [
    "gelo e violeta",
    "roxo e lilás"
  ],
  "Blush": [
    "rosa e coral",
    "cinza rosado"
  ],
  "Crepúsculo": [
    "creme e coral",
    "ameixa e rosa"
  ],
  "Alfazema": [
    "creme e azul",
    "marrom e azul"
  ],
  "Meia-Noite": [
    "gelo e azul",
    "azul profundo"
  ],
  "Pôr do Sol": [
    "creme e laranja",
    "vinho e laranja"
  ],
  "Sálvia": [
    "areia e ocre",
    "verde e areia"
  ],
  "Recife": [
    "menta e coral",
    "vinho e coral"
  ],
  "Vinho": [
    "creme e vermelho",
    "vinho e carmim"
  ],
  "Neon": [
    "creme e pink",
    "roxo e pink"
  ],
  "Oceano Profundo": [
    "menta e azul",
    "marinho e azul"
  ],
  "Tropical": [
    "creme e laranja",
    "petróleo e coral"
  ],
  "Obsidiana": [
    "marfim e bronze",
    "carvão e bronze"
  ],
  "Brasa": [
    "pêssego e vinho",
    "vinho e vermelho"
  ],
  "Sangue": [
    "rosa e carmim",
    "marinho e carmim"
  ],
  "Abismo": [
    "gelo e petróleo",
    "roxo e azul"
  ],
  "Arcano": [
    "creme e violeta",
    "índigo e violeta"
  ],
  "Rubi": [
    "rosa e vinho",
    "vinho e pink"
  ],
  "Ardósia": [
    "areia e cinza",
    "azulado e taupe"
  ],
  "Musgo": [
    "menta e verde",
    "verde floresta"
  ],
  "Terra": [
    "areia e marrom",
    "verde e marrom"
  ],
  "Eclipse": [
    "pêssego e marinho",
    "carvão e azul"
  ],
  "Oliva": [
    "areia e verde",
    "verde oliva"
  ],
  "Púrpura Real": [
    "lilás e púrpura",
    "púrpura intenso"
  ],
  "Céu de Verão": [
    "areia e azul",
    "marinho e azul"
  ],
  "Cerâmica": [
    "creme e terracota",
    "petróleo e coral"
  ],
  "Algodão-Doce": [
    "rosa e vermelho",
    "ameixa e rosa"
  ],
  "Eucalipto": [
    "gelo e verde",
    "verde e menta"
  ],
  "Pêssego": [
    "creme e laranja",
    "vinho e pêssego"
  ],
  "Outono": [
    "creme e laranja",
    "marinho e coral"
  ],
  "Aquarela": [
    "menta e lavanda",
    "índigo e lavanda"
  ],
  "Natal": [
    "creme e vermelho",
    "vinho e vermelho"
  ],
  "Halloween": [
    "pêssego e roxo",
    "índigo e roxo"
  ],
  "Páscoa": [
    "creme e verde",
    "vinho e menta"
  ],
  "Réveillon": [
    "marfim e coral",
    "carvão e coral"
  ],
  "Carnaval": [
    "creme e rosa",
    "marinho e rosa"
  ],
  "Ano Novo Chinês": [
    "creme e laranja",
    "vinho e laranja"
  ],
  "Tanabata": [
    "creme e marinho",
    "marinho e azul"
  ],
  "Hanami": [
    "marfim e verde",
    "vinho e menta"
  ],
  "Obon": [
    "marfim e laranja",
    "verde e coral"
  ],
  "Setsubun": [
    "creme e ferrugem",
    "ameixa e vermelho"
  ],
  "Kitsune": [
    "creme e âmbar",
    "marrom e laranja"
  ],
  "Tengu": [
    "marfim e vinho",
    "vinho e vermelho"
  ],
  "Yuki-Onna": [
    "gelo e azul",
    "marinho e gelo"
  ],
  "Kappa": [
    "menta e índigo",
    "índigo e azul"
  ],
  "Nekomata": [
    "marfim e laranja",
    "ameixa e laranja"
  ],
  "Ryu": [
    "marfim e bronze",
    "marinho e dourado"
  ],
  "Kirin": [
    "creme e âmbar",
    "vinho e âmbar"
  ],
  "Kyuubi": [
    "creme e laranja",
    "vinho e laranja"
  ],
  "Baku": [
    "gelo e índigo",
    "marinho e lilás"
  ],
  "Jorogumo": [
    "rosa e magenta",
    "índigo e magenta"
  ],
  "Tanuki": [
    "pêssego e terracota",
    "petróleo e terracota"
  ],
  "Nurarihyon": [
    "gelo e âmbar",
    "carvão e âmbar"
  ],
  "Momotaro": [
    "creme e laranja",
    "marrom e pêssego"
  ],
  "Urashima Tarō": [
    "marfim e turquesa",
    "marinho e turquesa"
  ],
  "Kaguya-Hime": [
    "areia e índigo",
    "marinho e lavanda"
  ],
  "Amaterasu": [
    "creme e laranja",
    "vinho e laranja"
  ],
  "Vazio Infinito": [
    "gelo e azul",
    "índigo e azul"
  ],
  "Santuário Malévolo": [
    "pêssego e roxo",
    "roxo e violeta"
  ],
  "Dez Sombras": [
    "pêssego e roxo",
    "roxo e lilás"
  ]
};
var VERSAO_MENU_PALETA_ = '20/10/2026-abertura-sem-recalculo';
function nomeCanonicoDaPaleta_(nome) {
  var p = String(nome || '').trim().split(' · ');
  return PALETAS[p[0]] && (p[1] === 'Claro' || p[1] === 'Escuro') ? p[0] + ' · ' + p[1] : '';
}
function nomeExibidoDaPaleta_(nome) {
  var base = nomeCanonicoDaPaleta_(nome);
  if (!base) return String(nome || '');
  var p = base.split(' · '), descr = DESCRICOES_PALETAS_[p[0]];
  return base + (descr ? ' · ' + descr[p[1] === 'Claro' ? 0 : 1] : '');
}
function opcoesDaPaleta_() {
  var opcoes = [];
  Object.keys(PALETAS).forEach(function (nome) {
    opcoes.push(nomeExibidoDaPaleta_(nome + ' · Claro'), nomeExibidoDaPaleta_(nome + ' · Escuro'));
  });
  return opcoes;
}
function atualizarMenuDaPaleta_(ss) {
  var props = PropertiesService.getDocumentProperties();
  if (props.getProperty('paleta_menu_versao') === VERSAO_MENU_PALETA_) return;
  var alvo = ss.getRangeByName(NOME_CEL_PALETA_);
  if (!alvo) return;
  // A validação aceita os nomes antigos. Atualizar opções/aviso não exige
  // ler nem regravar a escolha, que pode esperar um recálculo demorado.
  alvo.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(opcoesDaPaleta_(), true).setAllowInvalid(true).build())
    .setFontSize(11).setWrap(true);
  var aviso = ss.getRangeByName(NOME_CEL_PALETA_AVISO_);
  if (aviso) {
    aviso.setValue(TEXTO_AVISO_PALETA_).setFontSize(8).setWrap(true);
    aviso.getSheet().setRowHeight(aviso.getRow(), 32);
  }
  props.setProperty('paleta_menu_versao', VERSAO_MENU_PALETA_);
}

function coresDoNome_(nome) {
  var p = nomeCanonicoDaPaleta_(nome).split(' · ');
  var tema = PALETAS[p[0]];
  if (!tema) return null;
  return tema[p[1] === 'Claro' ? 'claro' : 'escuro'];
}

/** A cor "vida cheia" da decisão A5 — nunca é um papel de tema, ver OSSO_POR_PAPEL_ abaixo. */
var OSSO_HEX_ = '#E8DCD4';

/**
 * O âmbar de texto PADRÃO (o "sobrou ponto" da INVOCAÇÃO, o "MORRE DE VEZ", ...) — não confundir com o
 * âmbar de ESTADO da vida/energia/integridade, que é regra condicional (corDeEstado_) e fica fixo pela
 * decisão A5. Este é a fonte de célula de verdade, e seguia amarelo em toda paleta: pedido do Mizuki em
 * 19/09/2026, testando no Sheets. Ver `aviso_por_papel` dentro de cada entrada do PALETAS, e o
 * `resolve_aviso_por_papel` no derivar.py.
 */
var AMBAR_HEX_ = '#D89B3A';

/**
 * O vermelho de ESTADO: o fundo que as regras de cor de aviso acendem (corDeEstado_ na FICHA, o "⚠" da FICHA
 * AMALDIÇOADA), com fonte branca. Achado do Mizuki em 01/10/2026, na planilha que ele exportou: o getBackgrounds()
 * e o getFontColors() devolvem a cor que a regra está mostrando, e não a da célula. A troca de paleta lia o
 * vermelho aceso, não achava papel para ele e gravava de volta: a caixa `Livres · Fechadas` nasce em "⚠ 0 de 2",
 * a troca gravou o vermelho como fundo dela, e ela continuou vermelha depois de preenchida certo. Por isso o
 * repintarCoresDaAba_ não confia nessas duas cores: quando lê o vermelho de estado no fundo, ou o âmbar de estado
 * na fonte de uma célula que não nasceu âmbar, parte da cor de fábrica da célula.
 */
var VERMELHO_DE_ESTADO_HEX_ = '#C2334D';

/**
 * As células que nasceram com o âmbar padrão, achadas no `ABAS` (o estilo delas) e não pela cor que
 * têm agora — depois da primeira troca a fonte delas já não é mais âmbar, e uma busca por cor não
 * acharia elas de novo. Achar pelo endereço faz a troca reversível: em toda paleta a fonte delas é
 * recalculada do zero, sem depender do que estava ali antes.
 */
function celulasDeAviso_(spec) {
  var mapa = {};
  (spec.vals || []).forEach(function (t) {
    var estilo = t.length > 3 ? spec.estilos[t[3]] : null;
    if (estilo && String(estilo[2] || '').toUpperCase() === AMBAR_HEX_) mapa[(t[0] - 1) + ',' + (t[1] - 1)] = true;
  });
  return mapa;
}

/**
 * As células cuja letra nasceu na tinta de enfeite (o 呪術廻戦, o número da carteira, a versão: bloco; a lombada:
 * linha), também achadas no `ABAS` e não pela cor de agora. Devolve {'linha,coluna': papel}. Até 01/10/2026 elas
 * eram achadas pelo hex, e bastava a rede de legibilidade trocar a lombada pelo acento uma vez para ela ser "acento"
 * em toda troca seguinte. Pelo endereço, cada troca dá a elas a cor do papel delas, sem depender da anterior.
 */
function celulasDeEnfeite_(spec) {
  var papel = {};
  papel['#' + PALETA_DE_FABRICA_.bloco] = 'bloco';
  papel['#' + PALETA_DE_FABRICA_.linha] = 'linha';
  var mapa = {};
  (spec.vals || []).forEach(function (t) {
    var estilo = t.length > 3 ? spec.estilos[t[3]] : null;
    var p = estilo && papel[String(estilo[2] || '').toUpperCase()];
    if (p) mapa[(t[0] - 1) + ',' + (t[1] - 1)] = p;
  });
  return mapa;
}

// ---------------------------------------------------------------------------------------------
// LEGIBILIDADE — 19/09/2026, o "problema grande" que o Mizuki apontou testando no Sheets.
//
// Trocar a fonte e o fundo cada um pelo SEU papel não garante que o par novo se leia: numa paleta
// clara o `texto` e o `texto_fraco` viram escuros, e uma célula cujo fundo é escuro em toda paleta
// (a `tinta`) ou é o `acento` escuro de um tema claro ficava com fonte escura em cima de fundo
// escuro — "9 de 23 na criação — ou 10, trocando os dois ofícios da Origem" impossível de ler. O
// derivar.py mede contraste de texto contra fundo e painel; o resto dos pares nunca foi medido.
//
// Esta é a rede de segurança que roda DEPOIS da troca de papéis, célula a célula: se o par
// fonte/fundo novo lê pior que o par de FÁBRICA da mesma célula (medido no ABAS, então sem histórico
// nenhum pra contaminar), a fonte é trocada por uma cor DA PALETA que leia — sem se obrigar ao preto
// e ao branco, que só entram por último. O critério é "pior que o desenho", e não "abaixo de 4,5":
// a lombada, o selo e os rótulos fracos nasceram de propósito com contraste baixo, e não devem
// virar texto gritante só porque ficaram abaixo de um piso que nunca foi deles.
// ---------------------------------------------------------------------------------------------
var PISO_LEGIVEL_ = 4.5;
// O texto que nasceu discreto de propósito (a lombada girada, o "caminho" embaixo do selo: contraste 2,0
// na ficha de fábrica) também tem de se ler — o Mizuki apontou que ele "se perde no fundo". Nunca cai
// abaixo disto, mesmo que o desenho tivesse menos.
var PISO_DISCRETO_ = 3.0;
var LUM_CACHE_ = {};

function luminanciaHex_(hex) {
  var h = String(hex || '').toUpperCase();
  if (LUM_CACHE_[h] !== undefined) return LUM_CACHE_[h];
  var m = /^#?([0-9A-F]{6})$/.exec(h);
  var lum = 0;
  if (m) {
    var v = m[1], k = [0.2126, 0.7152, 0.0722];
    for (var i = 0; i < 3; i++) {
      var c = parseInt(v.substr(i * 2, 2), 16) / 255;
      lum += k[i] * (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    }
  }
  LUM_CACHE_[h] = lum;
  return lum;
}

function contrasteHex_(a, b) {
  var la = luminanciaHex_(a), lb = luminanciaHex_(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** O contraste que cada célula tinha na ficha de FÁBRICA, lido do ABAS — o mesmo que o montarAba_ pintou. */
/**
 * O fundo e a fonte de cada célula como o construir() os pinta (montarAba_, no Ficha.gs): a mesma conta,
 * do mesmo ABAS. Maiúsculas, como o getBackgrounds devolve.
 */
var CACHE_FABRICA_PALETA_ = {};
function gradeDeFabrica_(spec) {
  var guardado = CACHE_FABRICA_PALETA_[spec.nome];
  if (guardado && guardado.spec === spec) return guardado.grade;
  var nl = spec.rows, nc = spec.cols;
  var bg0 = String(spec.fundo_base === undefined ? '#120F1D' : spec.fundo_base).toUpperCase();
  var fc0 = String((spec.padrao || ['Roboto', 11, '#F4F1F7'])[2]).toUpperCase();
  var bg = [], fc = [], r;
  for (r = 0; r < nl; r++) {
    bg.push(new Array(nc).fill(bg0));
    fc.push(new Array(nc).fill(fc0));
  }
  (spec.fundos || []).forEach(function (f) {
    for (var cc = f[1]; cc <= f[2]; cc++) bg[f[0] - 1][cc - 1] = String(f[3]).toUpperCase();
  });
  (spec.vals || []).forEach(function (t) {
    var e = t.length > 3 ? spec.estilos[t[3]] : null;
    if (e && e[2]) fc[t[0] - 1][t[1] - 1] = String(e[2]).toUpperCase();
  });
  var grade = { bg: bg, fc: fc };
  CACHE_FABRICA_PALETA_[spec.nome] = { spec: spec, grade: grade };
  return grade;
}

var CACHE_CONTRASTE_PALETA_ = {};
function contrasteDeFabrica_(spec) {
  var guardado = CACHE_CONTRASTE_PALETA_[spec.nome];
  if (guardado && guardado.spec === spec) return guardado.grade;
  var nl = spec.rows, nc = spec.cols, r, c;
  var g = gradeDeFabrica_(spec), bg = g.bg, fc = g.fc;
  var out = [];
  for (r = 0; r < nl; r++) {
    var linha = new Array(nc);
    for (c = 0; c < nc; c++) linha[c] = contrasteHex_(fc[r][c], bg[r][c]);
    out.push(linha);
  }
  CACHE_CONTRASTE_PALETA_[spec.nome] = { spec: spec, grade: out };
  return out;
}

/**
 * Devolve `fonte` se ela ainda lê sobre `fundo` tão bem quanto o desenho pedia (com folga de 10%);
 * senão, a cor da lista que lê no MÍNIMO o que o desenho pedia (nunca mais que 4,5) e que mais se
 * aproxima do contraste que o desenho tinha — a lombada fica discreta, o texto corrido fica firme.
 * As duas últimas da lista (branco e preto) levam uma penalidade: só ganham se a paleta não der.
 */
function fonteLegivel_(fonte, fundo, desenho, cands, cache) {
  var alvo = Math.min(PISO_LEGIVEL_, Math.max(desenho, PISO_DISCRETO_));
  var chave = fonte + '|' + fundo + '|' + Math.round(desenho * 4);
  if (cache[chave] !== undefined) return cache[chave];
  var resultado = fonte;
  if (contrasteHex_(fonte, fundo) < alvo * 0.9) {
    var desejado = Math.max(alvo, Math.min(desenho, 8));
    var melhor = null, melhorNota = Infinity, maior = fonte, maiorC = contrasteHex_(fonte, fundo);
    cands.forEach(function (cd) {
      var cc = contrasteHex_(cd.hex, fundo);
      if (cc > maiorC) { maior = cd.hex; maiorC = cc; }
      if (cc < alvo) return;
      var nota = Math.abs(Math.log(cc) - Math.log(desejado)) + (cd.extremo ? 0.5 : 0);
      if (nota < melhorNota) { melhor = cd.hex; melhorNota = nota; }
    });
    resultado = melhor || maior;
  }
  cache[chave] = resultado;
  return resultado;
}

/**
 * As cores que a rede de segurança pode oferecer: as duas de TEXTO da paleta nova, as duas da variante oposta do
 * mesmo tema, e por último branco e preto.
 *
 * Até 01/10/2026 a lista levava também a linha, o bloco, o acento e os fundos, e a rede ficava com a de contraste
 * mais parecido: o matiz saía ao acaso. Medido nas 122: a lombada caía no acento em 160 casos e numa cor da variante
 * oposta em 350, e o subtítulo do GLOSSÁRIO virava ciano num tema e vinho no outro. Era o "roxo meio nada a ver" que
 * o Mizuki apontou. Agora a rede só troca letra por cor de letra; a tinta de enfeite (bloco e linha) já sai do
 * derivar.py lendo sobre os fundos onde mora, e não passa mais por aqui.
 */
function candidatosDeFonte_(agora, oposta) {
  var lista = [];
  [agora, oposta].forEach(function (p) {
    if (!p) return;
    ['texto', 'texto_fraco'].forEach(function (k) {
      if (p[k]) lista.push({ hex: '#' + String(p[k]).toUpperCase(), extremo: false });
    });
  });
  lista.push({ hex: '#FFFFFF', extremo: true }, { hex: '#000000', extremo: true });
  return lista;
}

/**
 * A mesma cor, com a luminosidade andada até ler `alvo` sobre `fundo`: o matiz e a saturação ficam. É a regra da
 * revisão de 01/10/2026, "ajusta o valor, não troca de cor", a mesma do `le_sobre` do derivar.py. Serve à arte.
 */
function mesmaCorQueLe_(hex, fundo, alvo) {
  if (contrasteHex_(hex, fundo) >= alvo) return hex;
  var r = parseInt(hex.substr(1, 2), 16) / 255, g = parseInt(hex.substr(3, 2), 16) / 255, b = parseInt(hex.substr(5, 2), 16) / 255;
  var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, sat = 0;
  if (d) {
    sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  var canal = function (p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  var doisHex = function (v) { var x = Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).toUpperCase(); return x.length < 2 ? '0' + x : x; };
  var escurecer = luminanciaHex_(fundo) > 0.18, passo = (escurecer ? l : 1 - l) / 80, melhor = hex;
  for (var i = 0; i < 80; i++) {
    l = Math.max(0.02, Math.min(0.98, escurecer ? l - passo : l + passo));
    var q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, pp = 2 * l - q;
    melhor = '#' + doisHex(canal(pp, q, h + 1 / 3)) + doisHex(canal(pp, q, h)) + doisHex(canal(pp, q, h - 1 / 3));
    if (contrasteHex_(melhor, fundo) >= alvo) break;
  }
  return melhor;
}

/**
 * A cor de uma imagem: a do papel dela, se aparece sobre o fundo onde ela está; senão o acento do tema, que é o
 * destaque dele e já pinta as faixas de título; e se nem ele aparecer, a cor do papel no mesmo matiz, mais escura ou
 * mais clara até aparecer. Até 01/10/2026 quem falhava caía na rede das fontes, e a cor saía ao acaso: o selo ia para
 * o bloco em três temas e para uma cor da variante oposta em seis.
 */
function corDaArte_(agora, papel, fundo) {
  var cor = '#' + String(agora[papel]).toUpperCase();
  if (contrasteHex_(cor, fundo) >= PISO_ARTE_) return cor;
  var acento = '#' + String(agora.acento || '').toUpperCase();
  if (agora.acento && contrasteHex_(acento, fundo) >= PISO_ARTE_) return acento;
  return mesmaCorQueLe_(cor, fundo, PISO_ARTE_);
}

function coresOpostas_(nome) {
  var p = nomeCanonicoDaPaleta_(nome).split(' · ');
  var tema = PALETAS[p[0]];
  return tema ? tema[p[1] === 'Claro' ? 'escuro' : 'claro'] : null;
}

/**
 * O papel de um hex em QUALQUER uma das 61 paletas (as 122 entradas, claro e
 * escuro) mais a de fábrica — não só a paleta ANTERIOR. Existe pra CURAR uma
 * célula que ficou presa numa cor de mais de uma troca atrás.
 *
 * Achado testando no Sheets em 19/09/2026, depois do LockService: mesmo
 * serializado, `repintarPaleta_` só reconhecia uma célula comparando contra
 * os doze papéis da paleta IMEDIATAMENTE anterior (`papelPorHexAntes`) — uma
 * célula que, por qualquer motivo (uma corrida de ANTES deste conserto, uma
 * cor colada na mão, um F5 no meio do caminho), ficasse com o hex de uma
 * paleta de duas ou mais trocas atrás nunca mais era achada, porque a busca
 * só olhava um passo pra trás. O Mizuki descreveu isso como "nem tudo está
 * mudando", com só duas das sete abas acompanhando direito.
 *
 * Esta função é a segunda tentativa, não a primeira: `repintarPaleta_`
 * sempre confere contra a paleta anterior PRIMEIRO — isso decide sozinho,
 * sem ambiguidade, no caminho normal (sem corrupção nenhuma) — e só cai
 * aqui quando aquilo não acha nada. Nove hex, dos 1296 distintos que as 61
 * paletas usam, repetem entre PAPÉIS diferentes (ex.: "453636" é
 * painel_alto em cinco temas escuros e linha no Sálvia escuro); pra esses, o
 * primeiro tema a registrar o hex decide o papel aqui embaixo — uma escolha
 * arbitrária, mas que só entra em jogo pra uma célula que já estava presa, e
 * mesmo errando o papel por um desses nove ela sai da cor errada pra uma
 * cor VÁLIDA de algum papel, nunca mais fica parada pra sempre.
 */
var CACHE_PAPEL_HEX_PALETA_ = null;
function papelPorHexGlobal_() {
  if (CACHE_PAPEL_HEX_PALETA_) return CACHE_PAPEL_HEX_PALETA_;
  var papeis = ['fundo', 'painel', 'painel_alto', 'linha', 'texto', 'texto_fraco',
                'tinta', 'papel', 'painel_baixo', 'bloco', 'acento', 'menu_grande'];
  var mapa = {};
  function registra(tema) {
    papeis.forEach(function (papel) {
      var hex = '#' + String(tema[papel] || '').toUpperCase();
      if (!mapa[hex]) mapa[hex] = papel;
    });
  }
  registra(PALETA_DE_FABRICA_);
  Object.keys(PALETAS).forEach(function (nome) {
    registra(PALETAS[nome].claro);
    registra(PALETAS[nome].escuro);
  });
  CACHE_PAPEL_HEX_PALETA_ = mapa;
  return mapa;
}

// ---------------------------------------------------------------------------------------------
// A ARTE — 19/09/2026, pedido do Mizuki testando no Sheets: "as imagens dos símbolos, das gotinhas,
// das linhas, da foto têm cores fixas, e vai rolar o que rolou no Eucalipto" (o selo vermelho e a
// pincelada roxa numa ficha toda verde).
//
// Imagem não troca de cor sozinha. Mas toda a arte da ficha é de UMA cor — o que varia é o alfa (a
// textura do pincel, o desgaste do selo) — e o emissor a escreve como PNG de PALETA: 256 entradas
// iguais, e o índice do pixel é o próprio alfa. Recolorir é reescrever os 768 bytes da paleta e refazer
// o CRC do bloco, sem tocar em pixel nenhum: milissegundos, e nenhuma imagem extra guardada por tema.
//
// A troca só mexe na imagem que tem o título de alt "PM-ARTE:" — a que o construir() pôs. A foto que o
// jogador coloca no lugar da moldura não tem esse título, e não é tocada.
// ---------------------------------------------------------------------------------------------
var TAG_ARTE_ = 'PM-ARTE:';
var PISO_ARTE_ = 3.0;
// o papel da paleta que cada imagem segue. As duas pinceladas e a moldura da foto são discretas (bloco), a
// pincelada clara do meio é o traço que separa (texto fraco), e o selo e as gotinhas são o acento vivo
// do tema (régua, a cor mais saturada que ele tem).
var PAPEL_DA_ARTE_ = {
  'carteira-1': 'bloco', 'carteira-2': 'bloco', 'carteira-3': 'acento', 'carteira-4': 'regua',
  'ficha-1': 'bloco', 'ficha-2': 'regua', 'carteira-canto': 'regua'
};
// 03/10/2026: a arte que CONTINUA uma borda, e não fica solta. O canto chanfrado da moldura da foto (ver
// ficha-v01/moldura_foto.py) emenda nas retas, que são borda na régua, e repintarBordas_ pinta a borda com a régua
// exata, sem piso de contraste. Com o piso da arte, o canto sairia de outra cor que a borda em 30 das 122 paletas
// (nelas a régua tem menos de 3,0 contra a tinta, o fundo da CARTEIRA). Esta arte segue a régua exata, como a borda.
var ARTE_DA_BORDA_ = { 'carteira-canto': true };
var CRC_TABELA_ = null;

function crc32_(bytes, ini, fim) {
  if (!CRC_TABELA_) {
    CRC_TABELA_ = [];
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      CRC_TABELA_.push(c >>> 0);
    }
  }
  var crc = 0xFFFFFFFF;
  for (var i = ini; i < fim; i++) crc = CRC_TABELA_[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function byteAssinado_(v) { return v > 127 ? v - 256 : v; }

/** O mesmo PNG de paleta com a cor `hex` ("#RRGGBB") em todas as entradas. Devolve base64. */
function pngComCor_(b64, hex) {
  var bytes = Utilities.base64Decode(b64);
  var rgb = [parseInt(hex.substr(1, 2), 16), parseInt(hex.substr(3, 2), 16), parseInt(hex.substr(5, 2), 16)];
  var pos = 8;                                   // depois da assinatura de 8 bytes
  while (pos + 12 <= bytes.length) {
    var len = ((bytes[pos] & 255) * 16777216) + ((bytes[pos + 1] & 255) << 16) + ((bytes[pos + 2] & 255) << 8) + (bytes[pos + 3] & 255);
    var tipo = String.fromCharCode(bytes[pos + 4] & 255, bytes[pos + 5] & 255, bytes[pos + 6] & 255, bytes[pos + 7] & 255);
    if (tipo === 'PLTE') {
      for (var i = 0; i < len; i++) bytes[pos + 8 + i] = byteAssinado_(rgb[i % 3]);
      var crc = crc32_(bytes, pos + 4, pos + 8 + len);     // o CRC cobre o tipo e os dados
      bytes[pos + 8 + len] = byteAssinado_((crc >>> 24) & 255);
      bytes[pos + 9 + len] = byteAssinado_((crc >>> 16) & 255);
      bytes[pos + 10 + len] = byteAssinado_((crc >>> 8) & 255);
      bytes[pos + 11 + len] = byteAssinado_(crc & 255);
      return Utilities.base64Encode(bytes);
    }
    pos += 12 + len;
  }
  throw new Error('PNG sem bloco de paleta: a arte não foi escrita como PNG de uma cor');
}

/**
 * Recolore cada imagem NOSSA na cor do papel dela na paleta nova, escolhida pra ler contra o fundo que a
 * célula dela tem agora (corDaArte_, com piso de 3,0). Roda depois de o fundo ter sido trocado, porque é
 * dele que a cor depende. Uma imagem que falha não derruba a troca inteira.
 */
function repintarArte_(ss, agora, candidatos, soAba, soImagem) {
  var cache = {}, feitas = 0;
  ABAS.forEach(function (spec) {
    if (soAba && spec.nome !== soAba) return;   // 25/09/2026: um passo por imagem, ver convergirPaleta_
    var sh = ss.getSheetByName(spec.nome);
    if (!sh) return;
    (spec.imgs || []).forEach(function (im, n) {
      if (soImagem !== undefined && n !== soImagem) return;
      var nome = String(im[4]).replace(/-\d+x\d+\.png$/, '');
      var papel = PAPEL_DA_ARTE_[nome];
      if (!papel || !ARTE[im[4]] || agora[papel] === undefined) return;
      try {
        var cel = sh.getRange(im[0], im[1]);
        var v = cel.getValue();
        if (!v || v.valueType !== SpreadsheetApp.ValueType.IMAGE) return;
        if (String(v.getAltTextTitle()) !== TAG_ARTE_ + im[4]) return;      // a foto do jogador, por exemplo
        var fundo = String(cel.getBackground()).toUpperCase();
        var cor = ARTE_DA_BORDA_[nome] ? '#' + String(agora.regua).toUpperCase()
          : cache[papel + fundo] || (cache[papel + fundo] = corDaArte_(agora, papel, fundo));
        if (String(v.getAltTextDescription()) === cor) return;              // já está dessa cor
        cel.setValue(SpreadsheetApp.newCellImage()
          .setSourceUrl('data:image/png;base64,' + pngComCor_(ARTE[im[4]], cor))
          .setAltTextTitle(TAG_ARTE_ + im[4]).setAltTextDescription(cor).build());
        feitas++;
      } catch (err) {
        Logger.log('arte ' + spec.nome + ' ' + im[4] + ': ' + err.message);
      }
    });
  });
  return feitas;
}

/**
 * O repaint em si. Pra cada célula, acha o papel do hex que ela tem AGORA — primeiro contra a
 * paleta anterior (papelPorHexAntes, sem ambiguidade), e só se não achar, contra QUALQUER paleta
 * (papelPorHexGlobal_, a busca de resgate) —, e escreve o hex desse mesmo papel na paleta NOVA. Em
 * toda aba, no fundo (interior) e na fonte, em bloco via getBackgrounds()/setBackgrounds() e
 * getFontColors()/setFontColors(), que são rápidos mesmo em milhares de células porque cada aba
 * custa só duas idas e voltas à planilha, não uma por célula. A régua (a borda) vai à parte, em
 * repintarBordas_ — ela não é um papel de fundo/fonte.
 *
 * O OSSO (E8DCD4, "vida cheia" da decisão A5) é um caso à parte, achado
 * testando no Sheets em 18/09/2026: o gerador Python usa ele também como cor
 * PADRÃO de texto por boa parte da ficha, sem relação com vida — e numa
 * paleta clara isso ficava ilegível, porque um hex só não serve pra toda
 * célula: a mesma OSSO pode estar em cima de fundo, painel, painel_alto,
 * menu_grande ou acento, com contraste diferente em cada. Pedido do Mizuki:
 * em vez de UM substituto, um substituto POR PAPEL DE FUNDO, calculado com o
 * mesmo contraste WCAG dos outros treze — é o `osso_por_papel` que o
 * `derivar.py` grava pra cada uma das 122 entradas, e mora dentro do PALETAS.
 * Achar o papel da célula é olhar o fundo dela ANTES da troca (`f`, nesta
 * função) contra o mesmo papelDoFundo que decide o fundo — a régua/vida não
 * mudam de papel entre paletas, só de hex.
 *
 * 25/09/2026: era uma função só pra ficha inteira (repintarPaleta_), com a arte e a régua no fim. Virou
 * uma aba por chamada, porque a troca passou a rodar em passos dentro do gatilho simples (ver
 * convergirPaleta_), e cada aba é um passo. A conta de cada célula não mudou.
 */
function repintarCoresDaAba_(ss, spec, nomeAntigo, nomeNovo, trecho) {
  // 25/09/2026: a versão d tentou partir da ficha de fábrica, sem ler a planilha, pra caber numa execução
  // só. Os tempos do Mizuki desmentiram: ler custa pouco, o que pesa é gravar (~0,5 ms por célula em cada
  // gravação), e sem a leitura o passo ficou mais lento. Voltou a ler, e a cor pintada à mão pelo jogador
  // volta a ficar.
  var antes = coresDoNome_(nomeAntigo) || PALETA_DE_FABRICA_;
  var agora = coresDoNome_(nomeNovo);
  if (!agora) return;

  var papeis = ['fundo', 'painel', 'painel_alto', 'linha', 'texto', 'texto_fraco',
                'tinta', 'papel', 'painel_baixo', 'bloco', 'acento', 'menu_grande'];
  var papelPorHexAntes = {};
  papeis.forEach(function (papel) {
    papelPorHexAntes['#' + String(antes[papel] || '').toUpperCase()] = papel;
  });
  var papelPorHexGlobal = papelPorHexGlobal_();
  var ossoNovo = agora.osso_por_papel || {};
  var avisoNovo = agora.aviso_por_papel || {};
  var candidatos = candidatosDeFonte_(agora, coresOpostas_(nomeNovo));
  var cacheLegivel = {};

  var sh = ss.getSheetByName(spec.nome);
  if (!sh) return;
  // ABAS.rows/cols, não getLastRow()/getLastColumn(): achado em 18/09/2026 — essas duas só
  // contam célula com VALOR, e boa parte da tinta de fundo da ficha (a CARTEIRA sozinha tem
  // 14 linhas de fundo puro, sem valor nenhum, do fim do cartão pra baixo) não tem valor
  // nenhum, só cor. getLastRow() parava antes delas, e elas nunca eram lidas nem trocadas —
  // "as partes externas da ficha" que ficavam pretas depois da troca de tema. spec.rows e
  // spec.cols são o tamanho de verdade: o mesmo que montarAba_ pintou por inteiro.
  // `trecho` (02/10/2026): [primeira, última] linha, quando a aba é grande demais para um passo (ver trechosDaAba_).
  // As grades de fábrica, de aviso e de enfeite continuam contadas da linha 1: `de` é o deslocamento até o trecho.
  var r1 = trecho ? trecho[0] : 1, de = r1 - 1;
  var nl = trecho ? trecho[1] - trecho[0] + 1 : spec.rows, nc = spec.cols;
  var faixa = sh.getRange(r1, 1, nl, nc);

  // Medida por dentro do passo: leitura, cálculo e gravação conjunta de fundo e fonte. Sai no
  // verTemposDaPaleta.
  var t0 = Date.now();
  var fundos = faixa.getBackgrounds();
  var fontes = faixa.getFontColors();
  var tl = Date.now();
  var mudouFundo = false, mudouFonte = false;
  var avisos = celulasDeAviso_(spec);
  var enfeites = celulasDeEnfeite_(spec);
  var desenho = contrasteDeFabrica_(spec);
  var fabrica = gradeDeFabrica_(spec);

  for (var r = 0; r < nl; r++) {
    for (var c = 0; c < nc; c++) {
      var lidoF = (fundos[r][c] || '').toUpperCase(), lidoT = (fontes[r][c] || '').toUpperCase();
      var f = lidoF, t = lidoT;
      // a cor que uma regra de aviso acendeu não é da célula: a conta parte da cor de fábrica dela (ver
      // VERMELHO_DE_ESTADO_HEX_). Serve também para desfazer o vermelho que uma troca antiga deixou gravado.
      var ra = r + de;                          // a linha na aba inteira, para as grades contadas da linha 1
      if (f === VERMELHO_DE_ESTADO_HEX_ && fabrica.bg[ra][c] !== VERMELHO_DE_ESTADO_HEX_) {
        f = fabrica.bg[ra][c];
        t = fabrica.fc[ra][c];
      } else if (t === AMBAR_HEX_ && !avisos[ra + ',' + c]) {
        t = fabrica.fc[ra][c];
      }
      var papelDoFundo = papelPorHexAntes[f] || papelPorHexGlobal[f];

      var novoFundo = f;
      if (papelDoFundo && agora[papelDoFundo] !== undefined) novoFundo = '#' + String(agora[papelDoFundo]).toUpperCase();
      if (novoFundo !== lidoF) { fundos[r][c] = novoFundo; mudouFundo = true; }

      var novaFonte = t;
      if (avisos[ra + ',' + c]) {
        novaFonte = '#' + String(avisoNovo[papelDoFundo] || agora.texto).toUpperCase();
      } else if (enfeites[ra + ',' + c]) {
        novaFonte = '#' + String(agora[enfeites[ra + ',' + c]]).toUpperCase();
      } else if (t === OSSO_HEX_) {
        var novoOsso = papelDoFundo && ossoNovo[papelDoFundo];
        if (novoOsso) novaFonte = '#' + String(novoOsso).toUpperCase();
      } else {
        var papelDaFonte = papelPorHexAntes[t] || papelPorHexGlobal[t];
        if (papelDaFonte && agora[papelDaFonte] !== undefined) {
          novaFonte = '#' + String(agora[papelDaFonte]).toUpperCase();
        }
      }

      novaFonte = fonteLegivel_(novaFonte, novoFundo, desenho[ra][c], candidatos, cacheLegivel);
      if (novaFonte !== lidoT) { fontes[r][c] = novaFonte; mudouFonte = true; }
    }
  }
  var t1 = Date.now();
  // Fundo e texto entram juntos no cache de escrita. convergirPaleta_ confirma o lote
  // antes de registrar o passo como pronto; sem três flushes para o mesmo trecho.
  if (mudouFundo) faixa.setBackgrounds(fundos);
  if (mudouFonte) faixa.setFontColors(fontes);
  DETALHE_COR_[spec.nome + (trecho ? ' ' + trecho[0] + '-' + trecho[1] : '')] = { le: tl - t0, conta: t1 - tl, grava: Date.now() - t1, celulas: nl * nc }; 
}
var DETALHE_COR_ = {};

/**
 * A régua (a borda) — achado em 18/09/2026 que dava pra fazer sem varrer
 * célula a célula, ao contrário do que a versão anterior desta função
 * registrava. O motivo de pensar que precisava ler bordo a bordo era supor
 * que a cor variava célula a célula, do jeito que fundo e fonte variam — mas
 * a borda NÃO é assim aqui: a única cor de borda do script inteiro é a
 * régua ("8A7EC4") — até 19/09/2026 havia também um branco fixo de três specs,
 * que era engano de formatação da caixa ORIGEM e foi corrigido, ver
 * `ficha-v01/correcoes_borda.py` —, e ela vem inteira do `ABAS` (a mesma lista
 * global que o `Ficha.gs` usa pra montar a ficha, com o `bordas` de cada
 * aba: lado, traço, cor, faixas). Repintar é só re-desenhar essas mesmas
 * faixas com a cor nova — mas contra um alvo FIXO, não contra o "antes"
 * de cada troca.
 *
 * Bug achado testando no Sheets em 18/09/2026: a versão anterior comparava
 * `b[2]` (a cor ORIGINAL gravada no ABAS — sempre "8A7EC4", porque o
 * Ficha.gs só grava a régua de fábrica, nunca muda depois) contra `deRegua`
 * (a régua da paleta ANTERIOR, que só é "8A7EC4" na primeiríssima troca —
 * "Escolha uma paleta" para o primeiro tema escolhido). A partir da segunda
 * troca, `deRegua` já é a régua de algum tema de verdade (nunca mais
 * "8A7EC4"), a comparação nunca mais batia, e as bordas do resto da ficha
 * paravam de mudar pra sempre — só a borda da própria caixa da paleta (que
 * não faz essa comparação, sempre repinta direto) continuava acompanhando.
 * É exatamente o "só mudou a borda do botão da paleta" que o Mizuki
 * descreveu depois da segunda troca.
 *
 * O conserto: comparar contra `PALETA_DE_FABRICA_.regua` (a mesma constante
 * sempre, não o "antes" de cada chamada) — TODA faixa de régua do ABAS tem
 * essa cor gravada, sempre, então o filtro acha as mesmas ~20 faixas em
 * qualquer troca, e repinta pra régua atual sem depender de rastrear o
 * histórico. `repintarPaleta_` passou a chamar isso incondicionalmente, sem
 * comparar "mudou de verdade" antes — a régua sempre se autocorrige.
 *
 * A caixa da paleta em si também tem borda na régua, mas nasce depois de o
 * `Ficha.gs` rodar (em configurarPaleta_) e não mora no ABAS — repintada à
 * parte, no fim desta função.
 */
/**
 * As chamadas de régua de uma aba, na ordem em que são feitas: [[lado, traço, [até 400 faixas]], ...].
 *
 * 25/09/2026, pra troca caber no gatilho simples: o ABAS guarda a régua lado a lado (uma lista pro topo, uma pra
 * esquerda...), e pintar assim eram 3.420 faixas. Quase toda faixa é uma caixa com os quatro lados no mesmo traço — 308
 * das 479 da FICHA —, e essa vai numa operação só (o lado 'todos'). O resto continua lado a lado. O resultado é o
 * mesmo: setBorder com null deixa o lado como está.
 *
 * 07/10/2026, a INVOCAÇÕES com doze fichas: são 7.810 faixas e 25 chamadas, contra 8 da FICHA AMALDIÇOADA, e o passo
 * de régua dela sozinho passava dos 30 segundos num Sheets lento (o teste 8 da regressao-paleta.js). A aba com mais de
 * CHAMADAS_DE_BORDA_POR_PASSO_ chamadas vai em partes ('borda:INVOCAÇÕES:0', ':1'...), cada uma com até esse tanto; a
 * aba que cabe continua num passo só, com o nome de sempre ('borda:FICHA').
 */
var CHAMADAS_DE_BORDA_POR_PASSO_ = 8;
var CHAMADAS_DE_BORDA_ = {};      // por aba, para não refazer a conta a cada passo da mesma execução
function chamadasDeBorda_(spec) {
  if (CHAMADAS_DE_BORDA_[spec.nome]) return CHAMADAS_DE_BORDA_[spec.nome];
  var deRegua = '#' + PALETA_DE_FABRICA_.regua.toUpperCase();
  var ladosDa = {};
  (spec.bordas || []).forEach(function (b) {
    if (String(b[2]).toUpperCase() !== deRegua) return;
    b[3].forEach(function (f) { (ladosDa[f] = ladosDa[f] || {})[b[0]] = b[1]; });
  });
  var grupos = {};   // 'lado|traço' -> faixas; o lado 'todos' é a caixa inteira
  Object.keys(ladosDa).forEach(function (f) {
    var l = ladosDa[f];
    if (l.top && l.top === l.left && l.top === l.bottom && l.top === l.right) {
      (grupos['todos|' + l.top] = grupos['todos|' + l.top] || []).push(f);
    } else {
      Object.keys(l).forEach(function (lado) {
        (grupos[lado + '|' + l[lado]] = grupos[lado + '|' + l[lado]] || []).push(f);
      });
    }
  });
  var chamadas = [];
  Object.keys(grupos).forEach(function (k) {
    var faixas = grupos[k];
    for (var i = 0; i < faixas.length; i += 400) chamadas.push([k.split('|')[0], k.split('|')[1], faixas.slice(i, i + 400)]);
  });
  CHAMADAS_DE_BORDA_[spec.nome] = chamadas;
  return chamadas;
}
/** Em quantas partes a régua da aba vai: 0 se ela cabe num passo só. */
function partesDaBorda_(spec) {
  var n = chamadasDeBorda_(spec).length;
  return n <= CHAMADAS_DE_BORDA_POR_PASSO_ ? 0 : Math.ceil(n / CHAMADAS_DE_BORDA_POR_PASSO_);
}

function repintarBordas_(ss, paraRegua, soAba, parte) {
  var TRACO = { thin: 'SOLID', medium: 'SOLID_MEDIUM', thick: 'SOLID_THICK', dashed: 'DASHED',
                mediumDashed: 'DASHED', dotted: 'DOTTED', hair: 'DOTTED', double: 'DOUBLE' };
  ABAS.forEach(function (spec) {
    if (soAba && spec.nome !== soAba) return;   // 25/09/2026: um passo por aba, ver convergirPaleta_
    var aba = ss.getSheetByName(spec.nome);
    if (!aba) return;
    var chamadas = chamadasDeBorda_(spec);
    if (parte !== null && parte !== undefined) {
      chamadas = chamadas.slice(parte * CHAMADAS_DE_BORDA_POR_PASSO_, (parte + 1) * CHAMADAS_DE_BORDA_POR_PASSO_);
    }
    chamadas.forEach(function (ch) {
      var lado = ch[0], traco = SpreadsheetApp.BorderStyle[TRACO[ch[1]] || 'SOLID'], todos = lado === 'todos';
      aba.getRangeList(ch[2]).setBorder(
        todos || lado === 'top' ? true : null, todos || lado === 'left' ? true : null,
        todos || lado === 'bottom' ? true : null, todos || lado === 'right' ? true : null,
        null, null, paraRegua, traco);
    });
  });

  var BORDA_CAIXA = SpreadsheetApp.BorderStyle.SOLID_MEDIUM;
  var valorPaleta = ss.getRangeByName(NOME_CEL_PALETA_);
  var rotuloPaleta = ss.getRangeByName(NOME_CEL_PALETA_ROTULO_);
  var avisoPaleta = ss.getRangeByName(NOME_CEL_PALETA_AVISO_);
  if (valorPaleta && rotuloPaleta && (!soAba || soAba === valorPaleta.getSheet().getName())) {
    [rotuloPaleta, valorPaleta, avisoPaleta].forEach(function (r) {
      if (r) r.setBorder(true, true, true, true, false, false, paraRegua, BORDA_CAIXA);
    });
  }
}

/** Rótulos públicos estáveis; não altera a edição interna da ANALISE. */
var R53_VERSAO_PUBLICA_ = [{"aba":"CARTEIRA","linha":2,"coluna":34,"antes":"=\"Nº M-\"&DADOS!$B$1&\"-\"&IF(TRIM(FICHA!$AB$2)=\"\",\"····\",UPPER(LEFT(TRIM(FICHA!$AB$2),4)))","depois":"=\"Nº M-\"&\"1.0\"&\"-\"&IF(TRIM(FICHA!$AB$2)=\"\",\"····\",UPPER(LEFT(TRIM(FICHA!$AB$2),4)))","aceita":["=\"Nº M-\"&DADOS!$B$1&\"-\"&IF(FICHA!$AB$2=\"\",\"····\",UPPER(LEFT(FICHA!$AB$2,4)))","=\"Nº M-\"&\"1.0\"&\"-\"&IF(FICHA!$AB$2=\"\",\"····\",UPPER(LEFT(FICHA!$AB$2,4)))"]},{"aba":"FICHA","linha":4,"coluna":8,"antes":"=DADOS!$F$1&\" · \"&IF(DADOS!$B$1=DADOS!$D$1,\"v\"&DADOS!$B$1&\" · em dia\",\"⚠ v\"&DADOS!$B$1&\" · a atual é a v\"&DADOS!$D$1)","depois":"=DADOS!$F$1&\" · v1.0\""}];
function r53AjustarVersaoPublica_(abas) {
 var plano=R53_VERSAO_PUBLICA_.map(function(p){
  var a=abas.filter(function(a){return a.nome===p.aba;})[0];
  var rows=a&&a.vals.filter(function(v){return v[0]===p.linha&&v[1]===p.coluna;});
  // 28/11/2026 (L.4): o número da CARTEIRA passou a usar TRIM; o módulo antigo das oficiais ainda traz a forma de antes.
  if(!rows||rows.length!==1||[p.antes,p.depois].concat(p.aceita||[]).indexOf(rows[0][2])<0)throw Error('Versão pública: molde divergente em '+p.aba);
  return {row:rows[0],novo:p.depois};
 });
 var n=0;plano.forEach(function(p){if(p.row[2]!==p.novo){p.row[2]=p.novo;n++;}});return n;
}

/** Somente os rótulos mesclados; colagens que incluem outros campos seguem o editor original. */
function r53RestaurarVersaoPublica_(e) {
 if(!e||!e.range)return false;
 var r=e.range,n=r.getSheet().getName(),row=r.getRow(),col=r.getColumn(),nr=r.getNumRows(),nc=r.getNumColumns();
 var p=R53_VERSAO_PUBLICA_.filter(function(p){return p.aba===n&&p.linha===row&&p.coluna===col;})[0];
 if(!p||nr!==1||nc>(n==='FICHA'?26:46)-col+1)return false;
 r.getSheet().getRange(row,col).setFormula(r53Formula_(p.depois,e.source||SpreadsheetApp.getActive()));return true;
}
