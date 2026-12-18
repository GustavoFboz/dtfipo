# Arcovya · Revisão financeira e de contratação de 17/12/2026

Horários de Manaus. Escopo restrito da Web. Continuam pendentes as etapas 5, 6 e 8. Nenhuma autorização de oferta pública, emissão ou cobrança. As observações levam em conta somente esta instalação, os ambientes indicados e os horários de coleta.

## Publicação restrita

A [PR 318](https://github.com/GustavoFboz/dtfipo/pull/318) passou no [CI](https://github.com/GustavoFboz/dtfipo/actions/runs/50104701721). A VPS recebeu a revisão ae058e0ceab8978fa1ab2650bafb1731e8c01828 às 14h20. A versão Web anterior, 76fc20c, foi preservada. O manifesto da nova versão conferiu 505 arquivos. Os 241 recursos JavaScript e CSS servidos por HTTPS coincidiram com o pacote. O ponto de restauração da VPS de 17/12 tem validade limitada e não cobre o banco gerenciado.

A verificação interna por HTTPS retornou 200 em /auth e /lp. O HTML inicial referenciou respectivamente 54 e 53 recursos ou destinos em src, href e action fora de âncoras e base. Nenhum deles apontou para domínio externo. As respostas tinham no-store, noindex e nosniff, sem Set-Cookie. A navegação externa continuou restrita. A inspeção não executou JavaScript nem avaliou telemetria de sessão autenticada, aplicativos ou dados locais após login.

Às 23h03, o receptor foi alinhado à revisão da Web. O processador comercial também passou a apontar para essa revisão, que contém a guarda contra divergência de fatura. Os caminhos anteriores em 4e8b8ea, as unidades de serviço e os pacotes foram conservados. A mudança limitou-se à revisão da aplicação. As restrições, o agendamento desativado e o modo exclusivo de recebimento foram preservados. Na entrada HTTPS, GET foi recusado com 405, POST vazio sem autenticação com 401 e POST autenticado localmente com objeto vazio com 400. O 200 de HTML do processo interno no GET é tratado pelo Nginx, que só permite POST nessa rota. Nenhum desses testes constitui entrega do Asaas.

Para reverter uma regressão, manter a pausa, conferir fila e operações em curso, validar a integridade das versões anteriores e restaurar as unidades a partir das cópias anteriores à troca. Revalidar caminhos, estado dos serviços e respostas HTTP. Não retroceder o banco nem iniciar outro processador para o mesmo contrato. Não reabrir operações com uma versão sem as guardas de fatura.

## Provedor, histórico e fila

A consulta aos cadastros do Asaas encontrou os destinos esperados ativos, sem interrupção na conferência, com 13 tipos de evento no comercial e oito no Sandbox. O contrato anterior continua separado. Não enviar identificadores brutos, segredos, links, nomes, payloads ou valores de contratos legados ao histórico de revisão.

A [conferência local](../../../ops/independent/review/asaas-cycle-audit.sql) foi executada nos dois projetos. A consulta ao provedor usou apenas leitura e identificadores temporários resumidos para comparação. No Sandbox, os quatro pagamentos Asaas locais coincidiram com faturas recebidas de duas assinaturas mensais de R$ 5 cada. Cada uma teve uma primeira parcela e uma renovação contígua. Uma assinatura permanecia ativa e a outra estava inativa no provedor e cancelada localmente. O quinto pagamento local pertencia ao simulador interno. A comparação cobre os quatro lançamentos locais Asaas, sem atribuir ao Arcovya o restante da conta de testes.

- Quatro lançamentos com evento processado, cliente e assinatura correspondentes. Havia também quatro avisos de reconciliação e nenhuma duplicação no livro de pagamentos.
- Dos 24 eventos do Sandbox, 14 foram processados, nove ignorados e um ficou em revisão. O atraso isolado corresponde a uma cobrança avulsa de teste sem assinatura ou referência externa. A busca local não encontrou vínculo. Preservar o registro sem atribuir inadimplência, liberar acesso, reenfileirar ou excluir o evento.
- No comercial independente, zero intenções, operações, cobranças, pagamentos e eventos registrados. Uma empresa de cortesia sem contrato externo. Nenhuma venda foi aberta.

Às 23h06 o serviço comercial informou sucesso ao comando, mas a condição de autorização impediu sua execução. O último ciclo saudável continuou sendo o de 15/12 às 20h11. Duas leituras posteriores foram corretamente recusadas com NO_NEW_COMPLETED_CYCLE. Para um ensaio vazio previamente autorizado, obter uma linha de [worker-proof.sql](../../../ops/independent/review/worker-proof.sql) antes e outra após a execução. Enviar as duas linhas como campos before e after de um objeto JSON pela entrada padrão de `node ops/independent/review/worker-proof.mjs`. O comparador exige intervalo de até cinco minutos, registro novo e completo, restrições mantidas e fila vazia. A prova não inicia o serviço e não valida liquidação nem periodicidade. Confirmar também os horários e a condição da unidade na VPS.

## Oferta, documentos e atendimento

A [consulta do catálogo](../../../ops/independent/review/catalog-before-login.sql) no papel anônimo confirmou os planos Inicial, Crescimento e Avançado por R$ 279, R$ 449 e R$ 749 mensais. As sessões são áreas empresariais. A consulta não prova a renderização nem uma fatura comercial. A infraestrutura de armazenamento não foi alterada.

As minutas de [Termos](../legal/arcovya-20261217/saas_terms.md), [Privacidade](../legal/arcovya-20261217/privacy_notice.md) e [Tratamento](../legal/arcovya-20261217/dpa.md) estão vinculadas ao [manifesto](../legal/arcovya-20261217/manifest.json). São uma proposta para revisão conjunta com os anexos e o registro de decisões. Não possuem eficácia contratual. Dados pessoais, identificação fiscal e contatos privados ficam fora do repositório.

Executar `node ops/independent/review/qa-draft-rehearsal.mjs` apenas para gerar o ensaio. A saída completa é exclusiva de QA, em uma única sessão sem usuário de aplicativo. O gerador exige os hashes das minutas e do roteiro. O SHA-256 do SQL de 17/12 foi 7ff33b013d1bbc4af2dfc85c9120ce2bd88401a6070e2528496d76146f13612a. O teste conferiu três documentos, um convite, seis verificações de aceite, duas permissões e sete negativas, incluindo revisão dos Termos. A transação reverteu todos os dados. A conferência posterior verificou zero documentos e recibos, seis intenções anteriores, cinco pagamentos e os mesmos 24 eventos.

O banco comercial continua sem versões efetivas e com aceite desativado. Não gravar minutas de trabalho no histórico imutável de produção. Pendem identificação fiscal, operação de atendimento, validação jurídica da oferta e do tratamento de dados, fornecedores, retenção, publicação autorizada e teste como representante na interface. A aprovação do lançamento continua separada.
