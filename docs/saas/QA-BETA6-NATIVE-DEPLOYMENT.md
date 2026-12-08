# DentalFlow QA — implantação controlada da etapa 6 (não executada)
Data: 08/12/2026. Projeto isolado: dental-preview-playground. Não utilizar no projeto principal dtfipo.

## Sequência e limites
1. Confirmar projeto QA, repositório privado, branch e SHA atual. Capturar revisão de código anterior, backup verificável do QA e histórico de migração nativo. Nunca copiar secrets do ambiente oficial. Não pausar o processamento de cobranças reais.
2. Executar apenas o pré-check de leitura `sql/qa-beta6-deployment-preflight.sql`, registrar resultado agregado. Comparar com pós-check; se divergência, investigar eventos legítimos concorrentes antes de prosseguir. Ausência de dados de produção é um controle adicional, não prova de identidade do banco.
3. Aguardar CI da candidata e aprovação do fluxo de migração nativo do Lovable. Aplicar, na ordem, os SQL versionados `sql/qa-beta6-legal-controls-candidate.sql` e `sql/qa-beta6-admission-audit-candidate.sql`, por mecanismo que registre corretamente o histórico Drizzle. Não criar manualmente uma linha de histórico, não forjar hash, não executar o primeiro SQL duas vezes se o segundo falhar. O agente ou suporte deverá verificar como registrar ambas as mudanças; não assumir que GitHub aplica DDL.
4. Executar `sql/qa-beta6-deployment-postflight.sql` em leitura, registrar agregados e verificar que todos os flags estão desligados, nenhuma versão jurídica/aceite/convite foi semeada, cobrança anterior preservada, grants corretos. Verificar também journal/ledger nativo efetivamente registrados.
5. Somente após esse gate, integrar código aprovado ao branch QA publicado. As variáveis VITE_SAAS_LEGAL_ACCEPTANCE_ENABLED e VITE_SAAS_BETA_ADMISSION_ADMIN_ENABLED ficam desligadas até a validação isolada correspondente. Nunca ativar o servidor jurídico antes de publicar e mostrar documentos reais aprovados. Provar login existente, perfil financeiro, abertura de fluxo e logs sanitizados; não criar fatura de teste sem autorização específica.
6. Ensaiar flags e telas com usuários/documentos fictícios em banco descartável. Nenhum convite externo, aceite retroativo ou texto fictício em ambiente comercial. Operador Master precisa de MFA e sessão válida; registrar motivo codificado. Links Asaas já entregues ainda podem ser pagos. Nenhuma suspensão de dados clínicos por esse mecanismo.

## Reversão
- Se pós-check falhar, não publicar código novo. Manter SHA publicado anterior e flags inertes.
- Se a publicação falhar, retornar código ao SHA anterior e testar o fluxo antigo. Não apagar tabelas de termos, recibos ou auditoria, especialmente depois de registros reais; revisão específica é obrigatória para reversão de DDL.
- Se uma migração tiver execução parcial ou ledger divergente, bloquear nova publicação e solicitar procedimento nativo de recuperação. Não manipular registros de Drizzle para simular sucesso.
- Tratar termos, aviso de privacidade, DPA, responsável PF, identificação fiscal/endereço, canal verificado de suporte, contratos de fornecedores e retenção como gates de aprovação reais; não marcar concluído por ensaio.

## Situação
Candidata em PR #1 no repositório QA. Sem implantação hospedada. Não equivale à aprovação comercial, jurídica ou abertura do beta. Registrar aprovação e resultados reais de cada gate no protocolo principal.
