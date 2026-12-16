# Arcovya: homologação comercial restrita
Status: preparação autorizada pelo operador; nenhuma emissão ou execução financeira autorizada por este documento.

## Invariantes
- Arcovya-Production, vendas pausadas e convites obrigatórios durante todo o teste.
- Não alterar os três planos comerciais (27900/44900/74900), a cortesia, a conta Master, contas QA ou contrato legado.
- Uma empresa e um usuário de homologação distintos, sem dados clínicos reais; cadastro real do pagador somente com consentimento e dados fornecidos por ele, nunca inventados.
- No máximo uma cobrança de R$5,00 em produção, sem juros, multa ou débito automático. Não tentar com valor superior se o provedor rejeitar. Taxas do provedor não estão homologadas.
- Timer comercial desativado; qualquer rodada comercial adicional requer autorização específica. QA preservado.

## Bloqueios comprovados na revisão e banco
- beta_guard_checkout_intent_insert e beta_assert_new_checkout_handoff_allowed rejeitam checkout quando a pausa está ativa.
- billing_get_checkout_provisioning_context exige plano ativo, preço exato, proprietário autorizado, assinatura pendente e empresa não isenta.
- billing_plans_public_read expõe planos ativos. Não ativar plano barato no catálogo sem isolamento de visibilidade e seleção.
- create_company_account chama create_checkout_intent; não presumir que um convite isolado permite completar onboarding com vendas pausadas.
- A cobrança avulsa não comprova o ciclo (PAYMENT_SUBSCRIPTION_MISSING).
- O webhook legado e o novo estão ativos na mesma conta; o comportamento do legado com evento de contrato desconhecido precisa ser verificado antes de emitir. Não modificar o contrato legado nem desligar seu webhook.
- SUBSCRIPTION_CREATED integra a seleção dos 13 eventos, mas PAYMENT_CREATED não integra. A primeira emissão poderá validar a entrega real sem pagamento, não a quitação.

## Implementação proposta (não implantada)
1. Criar autorização privada, expirada por padrão, de uso único, vinculada ao UUID da empresa, usuário autorizado, identificador do checkout e plano exclusivamente de homologação; limite imutável de 500 centavos. Aprovação Master AAL2 e auditoria. Nada de exceção via user_metadata, código de plano livre ou flag global.
2. Projetar caminho de provisionamento restrito no servidor e banco, sem contornar triggers por SQL manual. Verificar todos os caminhos de seleção/alteração do plano, RLS e funções de checkout; não publicar o plano na listagem comum. O onboarding deve manter a empresa restrita até pagamento confirmado.
3. Usar referência dentalflow:subscription:<UUID interno>, vínculo verificado de cliente e assinatura, mesmas regras de ledger, idempotência e ambiente; preparar antes da emissão. Proteger contra timeout ambíguo: consultar por referência e não repetir POST automaticamente.
4. Na API Asaas, validar suporte para billingType=PIX, value=5, cycle=MONTHLY, maxPayments=1, pixAutomaticAuthorizationMode=DISABLED. Não emitir até verificar efeito de maxPayments sobre status da assinatura e período pago, e o comportamento do legado. Documentação: https://docs.asaas.com/reference/criar-nova-assinatura.
5. Ensaiar em ambiente descartável: outros usuários/empresas, plano público, valor divergente, autorização vencida/consumida, ambiente errado e tentativa concorrente devem falhar; única operação autorizada deve passar, mantendo as vendas pausadas. Testar referência, pagamento, período pago e cancelamento sem futura cobrança.
6. Somente após revisão, testes e aprovação de implantação, publicar alteração mínima com rollback. A emissão efetiva, pagamento manual e eventual rodada do worker são ações separadas.
7. Evidências: logs Asaas 2xx + registro do evento comercial (item 12), pagamento confirmado via API + ledger + acesso da empresa de homologação e encerramento sem nova cobrança (item 14). Monitoramento recorrente e aceite formal permanecem itens 15 e 16.

## Preflight
Executar docs/saas/sql/arcovya-production-homologation-preflight.sql, somente leitura, no projeto comercial verificado.
Resultado registrado nesta preparação: 0 eventos, pagamentos, checkouts, assinaturas Asaas e cron ativo; três planos empresariais ativos com preços corretos; cortesia preservada; vendas pausadas; convites exigidos; um registro saudável do worker comercial.
Este documento não constitui implementação da exceção nem prova de que uma assinatura de R$5 é aceita pelo provedor.
