# Arcovya · Conferência de 15 de dezembro de 2026

Os registros nesta revisão separam o código consolidado no GitHub da publicação restrita na hospedagem. Nenhum ensaio autorizou novas vendas, gerou uma cobrança ou transferiu o contrato anterior. As conferências de banco mantêm somente resultados agregados.

## Hospedagem e recuperação

- O domínio comercial tem HTTPS próprio. A homologação conserva domínio, projeto de dados, contas, arquivos e ambiente financeiro próprios. O serviço comercial recebeu a correção de recuperação com MFA da [PR 305](https://github.com/GustavoFboz/dtfipo/pull/305). A versão comunicada para a hospedagem foi `3705add`. O registro da publicação inclui validação de recuperação, QA disponível e recusa do webhook em espera.
- O responsável confirmou login, criação de paciente e caso de teste e envio de arquivo. A conferência independente encontrou vínculo consistente entre empresa, paciente, caso, registro de arquivo e objeto privado. Os tamanhos coincidiram. Os registros de envio, assinatura de acesso e leitura indicaram sucesso. Essa verificação não atesta a integridade de cada byte de uma restauração.
- A recuperação isolada dos arquivos do QA, da unidade de serviço e das configurações anterior e posterior do Nginx foi conferida. Faltam a comparação dos artefatos entregues no navegador e servidor, a reversão da aplicação em hospedagem isolada e a recuperação da cópia atual do banco e dos objetos.
- Os [testes Web](https://github.com/GustavoFboz/dtfipo/actions/runs/49615565509), o [build Desktop](https://github.com/GustavoFboz/dtfipo/actions/runs/49615565503) e o [CI integrado](https://github.com/GustavoFboz/dtfipo/actions/runs/49624803987) passaram. Uma compilação verde não comprova a atualização de uma instância.

## L09 · Controle técnico de convites e interrupção de novas vendas

O ambiente comercial exigia convite de empresa e mantinha pausados os novos checkouts na consulta. Os dois gatilhos correspondentes estavam habilitados nas tabelas da aplicação. A empresa de testes tinha convite resgatado, sem convite disponível na consulta. O acesso administrativo usa operador ativo, sessão válida e confirmação em dois fatores. A conta administrativa conferida não possui empresa nem vínculo de membro.

O [ensaio dos gatilhos](../../../ops/independent/review/admission-rehearsal.sql) usa tabelas temporárias e os controles já instalados. A tentativa sem convite retornou `BETA_COMPANY_INVITATION_REQUIRED`. A pausa retornou `BETA_NEW_CHECKOUTS_PAUSED` tanto na guarda de inclusão quanto na verificação de passagem para o provedor. A transação foi revertida. Não restaram tabelas de ensaio, checkouts, eventos ou pagamentos no ambiente comercial. Não se alterou a política para o teste.

Esta comprovação cobre o controle técnico L09. Os documentos continuam em minuta. O mecanismo de recibo por versão e a regra de imutabilidade estão instalados. Não havia versão jurídica publicada nem aceite registrado. A ativação do aceite, a revisão jurídica, o suporte e a decisão comercial continuam pendentes.

## Cobrança e continuidade

O provedor aceitou o novo cadastro após a correção de HTTPS. O cadastro anterior segue ativo. O novo está desligado e tem os mesmos 13 tipos de aviso. Conciliação do contrato e dos links concluída no escopo consultado. A produção independente não recebeu entrega comprovada.

O [CI do recebimento isolado](https://github.com/GustavoFboz/dtfipo/actions/runs/49626830293) aprovou a [PR 306](https://github.com/GustavoFboz/dtfipo/pull/306). A verificação sem rede simulou duas entregas por tipo. As 26 chamadas produziram 13 entradas em memória. O modo é optativo, bloqueia o cliente financeiro e exige uma resposta booleana da função de armazenamento. A função comercial tem chave única por provedor, ambiente e evento. A simulação não equivale a uma entrega real. Não transferir o contrato nem iniciar outro processador antes da conciliação da fila, da revisão da oferta e da autorização.

## Serviços e pendências documentais

O inventário de dependências inclui Hostinger para hospedagem, Registro.br para registro e DNS, Resend para e-mail transacional, Supabase para autenticação, banco e Storage, Asaas para cobrança e Lovable para a integração anterior. A configuração de e-mail foi informada pelo responsável. O local do projeto é apenas um ponto de partida para a avaliação de transferências. Contratos, suboperadores, retenção, exclusão, acesso administrativo e canais de incidentes exigem validação própria. Nenhum identificador de conta, chave, arquivo clínico, link de pagamento ou registro bruto acompanha este documento.

## Referência privada para conferir a recuperação

Em duas leituras de cada ambiente no PostgreSQL 17.12, os resultados de 16 grupos ficaram estáveis. A comparação cruzada recusou o catálogo de homologação como comercial e vice-versa. As definições das 342 políticas públicas do aplicativo e 31 políticas de arquivos coincidiram. A configuração dos cinco espaços de arquivos e das 13 tabelas de tempo real também coincidiu. Não encontramos índices públicos inválidos, restrições públicas pendentes de validação ou gatilhos públicos desativados. A consulta ao canal público de documentos jurídicos retornou zero versões vigentes.

Quatro funções privadas comerciais fazem parte dos controles de estoque, fluxo de componentes e criação de empresa. Uma cópia limitada ao esquema público deixaria essas rotinas de fora. Em homologação há estruturas privadas adicionais de arquivo e recuperação. A ordem física de duas colunas da tabela de componentes difere. Restaurar por nomes de coluna e por ambiente, sem transpor linhas entre projetos.

O comercial tem três restrições validadas para limitar a empresa de cortesia ao plano interno, impedir o checkout e impedir o pagamento vinculado à empresa. As funções de simulação de pagamento e inadimplência não têm permissão de execução para os papéis de cliente ou serviço no comercial. Não havia simulações vigentes. O QA tinha 14 eventos de Sandbox processados e nove ignorados, dos quais sete informativos e dois avisos de atraso superados. Nenhum evento de produção foi reprocessado.

### Como conferir uma recuperação em local isolado

1. Executar a [consulta de leitura](../../../ops/independent/review/schema-fingerprint.sql) em conexão de gestão de cada origem e guardar o resultado privado como uma matriz JSON. A consulta lê o catálogo, os limites dos espaços de armazenamento e os controles de admissão. Executar dentro da janela do backup e comparar as leituras de antes e depois. Conservar os resumos em separado da cópia.
2. Usar o [comparador fora da rede](../../../ops/independent/review/check-restore.mjs) com a matriz recebida pela entrada padrão. O comando `node ops/independent/review/check-restore.mjs commercial < origem.json` imprime o resumo da referência. Para homologação usar `qa`. Confirmar o ambiente de cada conexão por via independente, pois o rótulo é informado pelo operador.
3. Com integrações e agendamentos isolados, executar a mesma consulta sobre a cópia correspondente. O comando `node ops/independent/review/check-restore.mjs commercial "$REFERENCIA" < copia.json` retorna código 0 para correspondência, 1 para divergência e 2 para entrada inválida. Comparar a mesma versão do PostgreSQL e dos scripts. Tratar diferenças intencionais das proteções de ensaio em separado, preservando o isolamento.
4. A referência cobre os grupos declarados no SQL, inclusive esquemas específicos da instalação. Seguem necessárias a verificação de dados, papéis e serviços gerenciados, a recuperação de Auth, a comparação criptográfica dos objetos e a reversão na hospedagem. Nunca publicar os resultados privados, usar automaticamente uma referência nova após divergência ou repor um banco sobre o outro.

Os [testes do comparador](../../../ops/independent/review/check-restore.test.mjs) usam entradas sintéticas e comprovam a rejeição de grupos incompletos, trocados ou alterados. Nenhuma destas leituras cria cópia recuperável ou autoriza vendas.

## Aceite delimitado da etapa 7 — 15/12/2026

Capturas do responsável: [backup e reversão](https://github.com/GustavoFboz/dtfipo/pull/308#issuecomment-7751154978), [publicação consolidada](https://github.com/GustavoFboz/dtfipo/pull/308#issuecomment-7751290210). Revisão publicada `4e8b8eaae82102b9b7727b3190dea80859cd5644`, 241 artefatos comparados, 723 verificações durante reversão isolada QA, dois bancos restaurados em contêiner sem rede e quatro objetos recuperados com SHA-256. Cópias externas verificadas. HTTPS comercial e QA HTTP 200; webhook sem credenciais 503. Não se afirma recuperação integral dos serviços gerenciados, comparação completa do catálogo restaurado, reversão do ponteiro QA ativo, nem autenticação real durante o ensaio isolado. O aceite cobre o escopo da etapa 7 e não altera P0, aprovação jurídica ou autorização de venda.
