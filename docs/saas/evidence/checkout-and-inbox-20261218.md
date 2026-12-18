# Arcovya · Contratação e processamento financeiro em 18/12/2026

O lançamento continua em 5 de 8. O controle de homologação L12 foi verificado. São três controles técnicos confirmados em 13 decisões da etapa 6. Os preços permaneceram iguais. Nenhum contrato foi emitido, cancelado ou alterado no provedor. As minutas seguem sem publicação e as vendas permanecem pausadas.

## Cadastro, documentos e oferta

O [CI da revisão 321](https://github.com/GustavoFboz/dtfipo/actions/runs/50310942884) executou o teste no Chrome com o código f1af29a359c4d2325dfe750b9dfa3dc36a78dc7c. A [integração 321](https://github.com/GustavoFboz/dtfipo/pull/321) resultou em a1343af22ae5194416de55c19eb6fb789e9a20d3. O teste usou a tela de cadastro, o painel de contratação, a verificação de integridade e os componentes do produto. As chamadas de cadastro, catálogo, aceite e faturamento foram isoladas por adaptadores locais. A opção de exibir as minutas foi ligada apenas na compilação de teste.

- Os três documentos estavam acessíveis antes do botão de cadastro. A leitura não gerou recibo. Cada link de cópia forneceu o texto integral com o SHA-256 do manifesto das minutas.
- Havia dois campos de aceite inicialmente vazios, para Termos e Tratamento de Dados. O aviso era informativo. Um único aceite manteve o avanço bloqueado. A troca de versão dos Termos invalidou a seleção anterior sem gerar recibo, pedido ou link. Foi exigida nova revisão.
- Nos três planos, um clique duplo gerou um único pedido simulado. Cada pedido teve dois recibos simulados. O vencimento, o estado pendente e as cópias das versões revisadas ficaram visíveis. Quatro cenários bloquearam o uso de dados divergentes ou antigos, incluindo troca de empresa com pedido em andamento.
- A conferência de 18/12 do catálogo comercial encontrou R$ 279, R$ 449 e R$ 749 mensais. O teste do envio ao adaptador verificou os valores e o ciclo mensal, com o meio de pagamento a escolher na página do provedor. Nenhuma opção de pagamento foi selecionada no Asaas. Confirmar as condições na versão hospedada e a contratação no provedor antes de atestar a oferta completa.

O ensaio L12 verifica a interface em homologação. A prova de persistência é separada. Não houve autenticação de cliente, assinatura de termos, acesso a dados clínicos ou homologação financeira externa.

## Atualização de banco

Antes da [revisão 320](https://github.com/GustavoFboz/dtfipo/pull/320), o teste de QA encontrou a passagem sem Aviso de Privacidade vigente. A atualização e a reversão foram ensaiadas em transação no QA. Após o [CI](https://github.com/GustavoFboz/dtfipo/actions/runs/50225654192), a correção foi aplicada primeiro no QA, depois no comercial restrito, com o nome arcovya_current_contracts_and_required_privacy_notice. As versões registradas são 20261218043746 e 20261218043837, respectivamente. A leitura posterior confirmou definições iguais e concessões preservadas. O controle de aceite continua desligado até a publicação de documentos aprovados.

As três tentativas negativas impediram avançar sem o aviso, aceitar o aviso como contrato e aceitar versão substituída. O teste de [preço e versão](../../../ops/independent/review/qa-offer-and-notice.sql) validou três preços, três repetições e três recusas de divergência de um centavo. O plano inicial usou uma cópia temporária em QA. O teste de convites confirmou seis verificações de recibos, dois avanços e sete recusas. O teste de versões registrou oito recusas. Dois casos sintéticos foram criados, abertos e editados e dez operações entre empresas foram impedidas. Todos os ensaios usaram reversão no banco de QA.

## Processamento financeiro no QA

O [ensaio integrado](../../../ops/independent/review/qa-inbox-cycle.mjs) usa as funções de recebimento e processamento do aplicativo. O provedor, a concessão de tarefas, a telemetria e o transporte são locais e simulados. Não lê chaves nem faz requisições de rede. Para reproduzir a parte local, executar `bun ops/independent/review/qa-inbox-cycle.mjs`. A opção `--qa-sql` gera uma transação para revisão e execução integral exclusiva em QA no mesmo dia UTC. O gerador confere o resumo da [base de teste](../../../ops/independent/review/qa-financial-cycle.sql). Nunca dividir a transação, usar em produção, reprocessar a fila externa ou guardar os dados intermediários no histórico.

| Verificação | Resultado |
| --- | --- |
| Contratos isolados de R$ 5, R$ 279, R$ 449 e R$ 749 | 4 |
| Entregas com segredo incorreto recusadas antes da gravação | 28 |
| Comandos com ambiente divergente recusados antes de buscar tarefas | 28 |
| Eventos válidos processados a partir da consulta simulada ao provedor | 28 |
| Repetições barradas pelo banco de QA | 28 |
| Operações inválidas recusadas pelo banco de QA | 32 |
| Registros de teste preservados | 0 |

As notificações de pagamento levavam valor e estado divergentes. O processador usou a consulta independente simulada. A saída do processador alimentou o ensaio no banco hospedado de QA. A primeira geração trouxe um prefixo de renovação diferente do definido no teste de referência. A guarda interrompeu a execução. Após corrigir o gerador, o resultado foi QA_INBOX_CYCLE_OK. Foram testados pagamento inicial, carência, suspensão, renovação com reativação, cancelamento com preservação do período pago e estorno. A passagem do tempo ocorreu apenas nas linhas sintéticas. O relógio da VPS permaneceu intacto.

A conferência posterior encontrou as mesmas seis intenções, cinco lançamentos e 24 eventos em QA. Um aviso avulso antigo continuou isolado para revisão. No comercial, zero intenções, pagamentos, eventos, recibos e documentos efetivos. O último ciclo saudável observado do processador comercial continuava sendo o de 15/12 às 20h11 de Manaus. Faltam a entrega autêntica do provedor no novo destino, a operação agendada e a conciliação comercial.

## Reversão

Preservar a pausa. Em regressão no aplicativo, reverter a integração por novo commit e testar novamente. No banco, a [reversão específica](../../../ops/independent/review/restore-contracts.sql) contém as definições anteriores das duas funções, verifica resumos e privilégios e deve rodar em transação única apenas se a revisão corresponder. Ela retiraria a proteção nova e exige revisão antes de qualquer publicação. Não alterar histórico, recibos, filas ou contratos.

| Arquivo | SHA-256 |
| --- | --- |
| current-contracts.sql | 7600befd3cb16cfa66863f542ce24d3161bb28dde68fece1729f1e3b2777e8ed |
| restore-contracts.sql | 0c413c4ef59e098c5369b582b7652451777e429078578512cd8a85c1e3056e0c |
| qa-offer-and-notice.sql | 4c046dcf53cc0c367b172d71f4fa48ef31d54868b0ee9bfa5c217e96ef9bf16c |
| qa-inbox-cycle.mjs | e7bb0c22615bd9906d3b9d04d6780946b3b3da8dec0d45fb557a6a3e19b4a8e4 |
