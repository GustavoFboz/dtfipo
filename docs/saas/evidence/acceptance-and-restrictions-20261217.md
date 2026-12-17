# Arcovya · conferência de 17/12/2026

A versão Web restrita com publicação documentada é 76fc20c. As correções da [entrada e do catálogo](https://github.com/GustavoFboz/dtfipo/pull/314) e dos [documentos por versão](https://github.com/GustavoFboz/dtfipo/pull/315) foram integradas na linha independente. A sessão administrativa da VPS expirou. A resposta do marcador de pré-lançamento confirma apenas esse endereço. A revisão nova ainda precisa de publicação e verificação no servidor. Antes da troca, conferir o ponto de recuperação, preservar a unidade e a pasta anteriores, comparar os artefatos em instância isolada e manter o receptor e o QA em seus destinos atuais. Na falha do teste da Web, restaurar o apontamento anterior e validar as mesmas rotas.

## Controle L11 do banco

Foi executado o [ensaio de homologação](../../../ops/independent/review/qa-legal-versions.sql) no projeto separado de QA em uma única transação. Foram verificados previamente os gatilhos de inserção, as funções e a ausência de documentos e recibos. O ensaio usa usuários fictícios, sem chamar a API de cadastro, enviar convites ou preparar cobranças. O teste retorna somente contagens. A reversão dentro do bloco e o ROLLBACK final foram seguidos por outra consulta.

| Verificação | Resultado |
| --- | --- |
| Empresas sintéticas | 2 |
| Repetição para mesmo titular, empresa, documento e conteúdo | Mesmo recibo e instante |
| Publicação sintética de versão seguinte | Zero aceites herdados |
| Aceite explícito das duas versões | 2 recibos distintos, com preservação do primeiro |
| Operações recusadas | 8 |
| Empresas, usuários, documentos e recibos do teste remanescentes | 0 |

As recusas cobrem outra empresa, hash errado, minuta, versão futura, inserção direta, usuário sem titularidade, alteração de recibo e alteração de documento. A projeção pública retornou apenas a versão vigente em cada consulta. A nova versão foi aceita explicitamente pelo titular simulado. O teste não ativou o bloqueio contratual de checkout nem comprovou uma compra.

Em produção houve somente leitura. As duas tabelas têm RLS e gatilhos de imutabilidade ativos. As definições de restrições, corpos das funções de aceite e listagem e permissões examinadas coincidiram entre ambientes. Os papéis anônimo e autenticado não têm gravação direta. A função de registro está disponível ao papel autenticado. O banco comercial continua sem documentos efetivos nem recibos. A exigência de aceite permanece desativada.

O controle L11 cobre a instalação e o ensaio técnico por versão. L12 continua pendente da validação das telas na versão hospedada. A [execução da interface](https://github.com/GustavoFboz/dtfipo/actions/runs/49975560767) passou em 15 testes do módulo de documentos, 35 de acesso e cadastro e 16 da página de planos. Os testes usam conteúdo fictício. Conferir a cópia em dispositivo, as versões vigentes e a nova revisão antes de contratar. Nenhum texto foi aprovado, publicado ou aceito por cliente.

## Situação financeira e capacidade

A [consulta de leitura](../../../ops/independent/review/launch-check.sql) foi executada em cada projeto separadamente. O comercial mantém convite obrigatório, checkouts pausados, três planos ativos e zero pagamentos, eventos e checkouts. Não houve emissão de Pix, agendamento do processador, mudança do contrato anterior ou alteração de preço. O último ciclo saudável registrado no comercial é de 15/12 às 20h11 de Manaus.

No QA, o Sandbox tem 5 pagamentos e 24 eventos. Foram 14 processados, 9 ignorados e 1 em revisão após seis tentativas. O evento de atraso não traz assinatura e não teve correspondência nos vínculos verificados de cliente, pagamento, checkout, operação, contrato ou evento já processado. O registro foi preservado. Não tratar a ausência de correspondência como confirmação de origem. Conferir a cobrança no provedor antes de decidir sobre a exceção. A [prova de concorrência](https://github.com/GustavoFboz/dtfipo/actions/runs/49975560767) isolou 12 tentativas de reserva, uma confirmada e 11 recusadas. A repetição depois do reinício também foi bloqueada.

Os projetos estão em uma organização Free. As cotas do catálogo são de 25, 100 e 500 GB. Foram medidos 12.019.884 bytes no comercial e 41.202.358 bytes no QA. As 130 tabelas públicas de cada ambiente têm RLS e os cinco buckets de cada projeto são privados. Verificar a [franquia compartilhada](https://supabase.com/docs/guides/platform/billing-on-supabase) e o [limite por arquivo](https://supabase.com/docs/guides/storage/uploads/file-limits) antes de oferecer capacidade aos clientes. Nenhum serviço adicional foi contratado.

## Conferência antes da liberação

O comando `node scripts/saas-paid-beta-pilot-gate.mjs --require-review-eligible` lê a lista padrão quando recebe apenas a opção. O código de saída 2 indica decisão bloqueada com a lista de itens. O código 1 indica entrada inválida ou falha de leitura. O código 0 em modo estrito significa apenas que o conjunto está apto para revisão humana. A consulta nunca autoriza vendas ou pagamentos.
