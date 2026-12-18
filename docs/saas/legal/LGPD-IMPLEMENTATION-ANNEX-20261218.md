# Arcovya — Anexo operacional LGPD para revisão
18/12/2026. Proposta interna, não vigente. Complementa ROPA, RIPD, DPA e runbook. Não certifica conformidade.

## L03 — Matriz de decisão por finalidade
| Fluxo | Papel proposto | Hipótese a revisar | Controle obrigatório |
|---|---|---|---|
| Contratação e faturamento | Controlador Arcovya | Art. 7 II/V/VI conforme finalidade e titular | Minimização, segregação financeira |
| Segurança de contas | Controlador Arcovya ou operador conforme fluxo | Art. 7 II/IX quando cabível, avaliação de necessidade e direitos | Logs mínimos, acesso restrito |
| Pacientes, imagens, STL, casos | Operador sob instrução clínica | Controlador documenta hipótese específica art. 11; tutela da saúde apenas nas condições legais | Instrução registrada, segregação por empresa |
| Compartilhamento clínica/laboratório | Papéis determinados pela finalidade efetiva | Art. 11 e sigilo profissional; avaliar restrições ao compartilhamento | Destinatário autorizado, revogação e auditoria |
| Crianças e adolescentes | Conforme fluxo clínico | Art. 14, melhor interesse e hipótese legal aplicável | Representação quando exigida, minimização |
| Suporte com conteúdo clínico | Operador quando sob instrução | Mesma finalidade autorizada, acesso excepcional | Autorização específica, tempo limitado |
Não usar legítimo interesse para dados sensíveis. Não tratar aceite SaaS como consentimento do paciente. O controlador clínico deve validar a matriz antes do uso real.

## L04 — Evidências contratuais exigidas
Para cada fornecedor ativo: entidade contratante, serviço e finalidade, categorias de dados, região primária e backup, acesso remoto, lista de suboperadores, DPA/termos aplicáveis com data e versão, mecanismo de transferência internacional quando aplicável, exclusão/retorno e comunicação de incidente.
Supabase: Auth/DB/Storage; Hostinger: hospedagem e backups; Asaas: faturamento sem conteúdo clínico; Resend: e-mail transacional minimizado; Registro.br: DNS/registro; Lovable: verificar fluxos legados efetivamente ativos. Não presumir país pela URL. Não aprovar fornecedor apenas por política pública genérica.

## L05 — Política proposta de retenção e saída
| Classe | Regra proposta | Condição |
|---|---|---|
| Prontuário abrangido pela Lei 13.787/2018 | Mínimo legal de 20 anos após último registro, observadas exceções e outras normas | Controlador define enquadramento e guarda |
| Anexos e casos não classificados como prontuário | Durante finalidade contratada e guarda necessária; descarte após instrução válida e análise de hold | Prazo final depende de classificação |
| Registros de acesso | 6 meses quando art. 15 do Marco Civil aplicável | Confirmar enquadramento do prestador PF |
| Incidentes pessoais | Mínimo 5 anos conforme Res. ANPD 15/2024 | Registro restrito e responsável definido |
| Financeiro | Prazo fiscal/contábil por categoria | Validação contábil |
| Telemetria técnica | Proposta de 30 dias, sem dados clínicos | Confirmar configuração, necessidade e descarte |
| Backups | Proposta de ciclo rotativo de 30 dias para novas cópias operacionais, sem alterar cópias existentes ou guarda legal | Validar capacidade, contrato, restauração e hold |
| Cache offline | Limite de autorização de 72 h conforme código, não promessa de exclusão física | Testar dispositivos |
Proposta de janela de saída assistida: 30 dias após encerramento, com extensão quando necessária para cumprir direitos e guarda. Não executar exclusão automática; não confundir cancelamento com descarte. Verificar autoridade, inventariar arquivos, exportar com integridade e acesso seguro, confirmar entrega, aplicar hold, obter instrução válida, registrar descarte e expiração das cópias. Prazos propostos não são configuração atual nem compromisso vigente.

## L02/L08/L13 — Procedimento de atendimento
Canal indicado privadamente pelo proprietário; atendimento normal segunda a sexta em horário comercial. Não publicar endereço sem validação. Definir responsável e suplente, canal emergencial e cobertura compatível com prazos legais. Não prometer plantão inexistente.
Registro restrito: protocolo, instante de ciência, categoria, identidade verificada proporcionalmente, controlador, responsável, prazo aplicável, decisão, entrega, evidência sanitizada.
Incidente: conter, preservar evidência, classificar risco, informar controlador sem atraso indevido, avaliar comunicação ANPD/titulares (regra geral de três dias úteis quando aplicável), registrar fundamento e manter histórico pelo prazo regulatório. Não enviar notificações reais em ensaio.
Direitos: confirmação/acesso simplificado imediato ou declaração completa em até 15 dias conforme art. 19; demais direitos segundo regime aplicável. Encaminhar solicitações clínicas ao controlador, sem revelar dados de terceiros.

## L10 — Telemetria
Proibir conteúdo clínico, credenciais, URLs assinadas e payloads em logs. Inventariar cookies, storage, SDKs e destinos em navegação anônima, autenticada e checkout fictício. Tecnologias não essenciais sujeitas a consentimento não podem iniciar antes da escolha. Validar recusa e revogação.

## Casos de homologação (não executados)
| ID | Cenário sintético | Resultado exigido |
|---|---|---|
| PRIV-01 | Pedido de acesso paciente A com identidade verificada | Encaminhar somente ao controlador A |
| PRIV-02 | Solicitante sem autoridade | Não divulgar; registrar verificação pendente |
| PRIV-03 | Exclusão com obrigação de guarda | Hold documentado, nenhuma deleção |
| PRIV-04 | Exportação empresa A | Nenhum dado B; integridade e entrega comprovadas |
| PRIV-05 | Cancelamento simulado | Nenhuma exclusão clínica nem renovação indevida |
| PRIV-06 | Exposição fictícia de link | Contenção e aviso simulado ao controlador |
| PRIV-07 | Incidente com risco relevante | Decisão e prazo registrados, sem envio externo |
| PRIV-08 | Recusa de cookies não essenciais | Nenhum rastreador dependente de consentimento ativo |
| PRIV-09 | Canal de suporte | Mensagem sintética recebida e protocolada |
| PRIV-10 | Backup com hold | Preservação e restauração isolada, sem alteração de produção |

Cada evidência deve identificar ambiente, versão, data, executor, resultado e hash sanitizado. Não promover gates por documentação ou teste de mesa isolado. Aprovação jurídica, fiscal, privacidade e fornecedores continua pendente. Vendas e publicação permanecem bloqueadas.
