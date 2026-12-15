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
