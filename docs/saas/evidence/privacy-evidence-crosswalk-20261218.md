# Arcovya — Reaproveitamento de evidências de privacidade
18/12/2026. Revisão documental de resultados anteriores, não nova execução de QA.
## Evidências recuperadas
- [Checkout e inbox](checkout-and-inbox-20261218.md): dois casos sintéticos criados, abertos e editados; dez operações entre empresas impedidas; rollback. Suporta segregação clínica, não comprova exportação ou atendimento de titular.
- Mesmo registro: 28 eventos válidos simulados, 28 repetições barradas, 32 operações inválidas recusadas; cancelamento preservou período pago. Não comprova ausência de exclusão clínica em todos os caminhos.
- [Aceite](acceptance-and-restrictions-20261217.md): duas empresas sintéticas, oito recusas, dois recibos imutáveis e zero resíduos. L11 permanece verificado.
- [Controles independentes](independent-controls-20261215.md): dois bancos restaurados em contêiner sem rede, quatro objetos recuperados com SHA-256; não comprova retenção/hold nem restauração integral. L09 permanece verificado.
- L12 permanece verificado no escopo de interface de homologação; publicação hospedada ainda não comprovada.
## Lacunas específicas
PRIV-01/02: fluxo de solicitação e verificação de identidade ainda não executado.
PRIV-03: hold e decisão de guarda ainda não executados.
PRIV-04: segregação de casos tem evidência parcial; exportação e entrega não comprovadas.
PRIV-05: ciclo de cancelamento tem evidência parcial; testar preservação de registros clínicos.
PRIV-06/07: contenção e comunicação simulada ainda não executadas.
PRIV-08: inventário e recusa de telemetria ainda não executados.
PRIV-09: recebimento e protocolo do canal indicado ainda não comprovados.
PRIV-10: restauração isolada parcial comprovada; hold não ensaiado.
## CI da revisão jurídica
Consulta por SHA aaf805adbd6253e97af61bd51ceb7e096d432db0 para eventos pull_request e push não retornou execuções. Não declarar CI aprovado.
## Decisão
Nenhum gate adicional promovido. Não repetir ensaios de segregação, aceite ou restauração já comprovados no mesmo escopo sem motivo de regressão. Manter bloqueio comercial, QA e dados existentes. Priorizar as lacunas acima e revisão profissional.
