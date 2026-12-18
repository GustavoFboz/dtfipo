# DentalFlow — Etapa 6/8: aprovação jurídica, privacidade e operação

**17/12/2026 · Minutas internas em revisão. NÃO PUBLICAR COMO TERMOS VIGENTES.** Nenhum pagamento ou cadastro real está autorizado por este documento. **Sem aceite formal, sem DPA assinado e sem publicação.**

## O que já existe e foi estruturado

- [Termos SaaS v0.2](SAAS-TERMS-DRAFT.md): prestação do software, escopo, profissionais, dados de saúde, preço, segurança, inadimplência, cancelamento, exportação, propriedade, confidencialidade e responsabilidades sem exclusão abusiva.
- [Aviso de Privacidade v0.2](PRIVACY-NOTICE-DRAFT.md): diferenças entre controladores, operadores e pacientes, dados sensíveis, bases legais, direitos, suboperadores, transferências, retenção, incidentes e telemetria.
- [DPA v0.2](DPA-DRAFT.md): instruções lícitas, matriz de controladoria, subprocessamento, segurança, notificação, incidentes, retenção, devolução, saída e auditoria.
- [Anexo de Beta e Suporte v0.2](BETA-PILOT-COMMERCIAL-ANNEX-DRAFT.md): proposta, preço, convites restritos, atendimento, limitações comprovadas e interrupção de novas adesões, sem apagar dados clínicos.
- [Aviso de Cookies e Telemetria v0.1](COOKIES-AND-TELEMETRY-DRAFT.md): dependente de inventário real dos SDKs/cookies e seus países.
- [Registro de operações ROPA preliminar](ROPA-PRELIMINARY.md), [RIPD preliminar](RIPD-PRELIMINARY.md) e [Procedimento de direitos, incidentes, retenção e saída](LGPD-OPERATIONS-RUNBOOK.md), com lacunas concretas e testes exigidos.
- [Registro de decisões pendentes e liberação bloqueada](BETA6-LEGAL-APPROVAL-REGISTER.json): fontes canônicas das aprovações não realizadas, sem presumir identidade da prestadora ou conformidade.
- [Inventário técnico prévio](SUPPLIERS-RETENTION-INCIDENT-REGISTER.md): Supabase, Lovable, Asaas, Hostinger, Resend e Registro.br. Contratos, países, retenção final e subprocessadores ainda não foram comprovados.

## Matriz de conclusão

Os códigos seguem o registro de 13 decisões. A confirmação técnica de L09, L11 e L12 não concede aprovação jurídica, permissão de venda ou aceite de cliente.

| Controle | Responsável | Situação |
| --- | --- | --- |
| L01 · Identificação da pessoa física prestadora, CPF em canal seguro, endereço da oferta, contatos e situação fiscal municipal | Prestador | PENDENTE |
| L02 · Encarregado/dispensa fundamentada, canal de privacidade e segurança | Privacidade e jurídico | PENDENTE |
| L03 · Controladores e operadores por fluxo, bases do art. 11, menores | Privacidade, jurídico e responsável clínico | PENDENTE |
| L04 · Suboperadores e regiões, transferências ANPD 19/2024, contratos | Privacidade e segurança | PENDENTE |
| L05 · Retenção clínica/financeira, backup, cache, exportação e resposta a titulares | Privacidade, jurídico e contabilidade | PENDENTE |
| L06 · Preços reais, periodicidade, cancelamento, reembolso, carência | Prestador e contabilidade | PENDENTE |
| L07 · Termos, DPA, Privacidade e anexo do piloto revisados por advogado | Jurídico | PENDENTE |
| L08 · Canais de suporte, incidentes e disponibilidade observável | Operação | PENDENTE |
| L09 · Convite de empresas restrito em servidor e parada de novos checkouts | Engenharia e segurança | [Controle técnico verificado em 15/12](../evidence/independent-controls-20261215.md) |
| L10 · Auditoria de telemetria, cookies e bibliotecas sem expor dados de saúde | Privacidade e engenharia | PENDENTE |
| L11 · Implantação e ensaio do aceite por versão/hash, não retroativo | Engenharia e jurídico | [Ensaio técnico verificado em QA em 17/12](../evidence/acceptance-and-restrictions-20261217.md) |
| L12 · Exibição de documentos antes do cadastro, cópia e renovação do aceite | Homologação | [Cadastro, cópias e novo aceite no Chrome em 18/12](../evidence/checkout-and-inbox-20261218.md) |
| L13 · Planos de incidentes e direitos testados, fornecedores e retenção aprovados | Segurança, operação e jurídico | PENDENTE |

O pagamento de teste de R$5 não define preço comercial nem autorização de venda. A simples preparação desta documentação **não equivale a aceite formal** de termos por representantes ou pacientes.

## Dados jurídicos que não podemos inventar

O prestador será inicialmente **pessoa física sem CNPJ**. A ficha inicial pede apenas **nome civil, município/UF e e-mail controlado**; CPF/documento, endereço de contrato e validação cadastral serão tratados **somente em canal restrito**, mas devem constar da contratação/oferta nos termos exigidos pela legislação quando aplicável. Pessoa física não é dispensa automática de inscrição municipal, emissão fiscal ou LGPD. A inexistência de um e-mail/canal funcional ou ausência de contrato/DPA com subprocessador impede afirmar que a operação está regularizada.

A proteção contratual **não significa isenção de responsabilidade**. Termos não podem limitar o direito do paciente, converter consentimento em autorização genérica, eliminar regras de sigilo, permitir acesso interclínicas indevido, afastar LGPD/CDC ou transformar falha de segurança da Prestadora em responsabilidade exclusiva do cliente.

## Histórico técnico de 10/11/2026

1. Os ensaios Auth/REST/Storage e Web local com duas clínicas sintéticas foram aprovados (PRs #275, #279); **a paridade de hospedagem permanece pendente**. Os Termos não substituem essa prova.
2. Um backup histórico de 592 objetos e a recuperação externa de 116 objetos tiveram evidências de conferência e ensaio integrado **amostral** no Windows (etapa 3/8 concluída no escopo descrito). Não afirmar que os 708 foram abertos individualmente nem que versões hospedadas foram restauradas integralmente.
3. O código prevê autorização offline de 72 h e link assinado de 300 s; **não afirmar que esses valores são prazo universal de retenção, eliminação em qualquer aparelho ou indisponibilidade zero**.
4. O código já contém contrato de aceite versionado `src/lib/saas-legal-acceptance.ts` e DDL de ensaio `docs/saas/sql/saas-legal-versioned-acceptance-schema.sql`, **deliberadamente desativados**. Nada está publicado/aceito automaticamente; requer migração revista e UI com representante autorizado.
5. A página `src/routes/lp.tsx` ainda divulga cadastro de empresa/planos. Convidar profissionais de uma empresa não equivale a restringir **novas empresas**. A conferência do servidor confirmou a restrição de convites e a pausa de compras. Validar também a mensagem exibida ao visitante antes de convidar clientes.
6. A integração de cobrança Asaas tem simulações de ciclo e controles negativos, mas **a segunda cobrança em Sandbox real e as regras de cancelamento ainda não receberam aceite integrado**; evitar prometer renovação automática de qualquer modalidade.
7. Não há evidência de identidade legal da Prestadora, aprovação do encarregado/dispensa, canal efetivamente monitorado, lista final de subprocessadores e termos aprovados. Essas lacunas **não podem ser “resolvidas” por testes sintéticos de CI**.

## Protocolo de aprovação e publicação

1. A Prestadora preenche o registro `BETA6-LEGAL-APPROVAL-REGISTER.json` somente após documentação válida e revisões; não inventar `approved=true`.
2. Jurista brasileiro com experiência em SaaS, saúde e LGPD revisa os textos e marca mudanças/ressalvas; responsável de privacidade revisa ROPA/RIPD/papéis; contador e negócio validam preço/cancelamento/fiscal.
3. Engenharia confere o build Web/Android/Windows e fornece prova de versão/hash publicada, documento íntegro, modalidade de aceite, representante, clínica e recibo imutável.
4. QA ensaia pessoa não convidada, representante sem poderes, documento não aprovado, aceite de clínica alheia, atualização de versão, suporte e interrupção de novas vendas.
5. Aprovação final é registrada por pessoa, cargo, data, versão/sha e armazenamento restrito; o GitHub recebe **apenas evidência sanitizada**, não documentos pessoais, procurações, chaves ou prontuários.
6. Só então status da etapa 6 pode passar a `done`, enquanto o bloqueio comercial geral segue independente dos demais sete critérios P0.

**Estado final atual:** revisão jurídica pendente, aprovação de privacidade pendente, canal real pendente, aceite eletrônico publicado pendente. **Etapa 6 = pending; progresso do beta = 4/8 (50%).** Nenhuma autorização de produção/Asaas.

## Fontes normativas de consulta

[LGPD — texto consolidado](https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html) · [ANPD — agentes e encarregado](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-para-definicoes-dos-agentes-de-tratamento-de-dados-pessoais-e-do-encarregado) · [ANPD — direitos](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares) · [ANPD — incidentes](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis) · [ANPD — transferência internacional](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados) · [ANPD — pequeno porte](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022).
