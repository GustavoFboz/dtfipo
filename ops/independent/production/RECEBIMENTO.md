# Recebimento isolado de avisos do Asaas

A aplicação continua com o comportamento anterior quando a opção está ausente ou é igual a `false`. Esta mudança no repositório não altera o ambiente, o cadastro do Asaas ou a fila de produção. Não habilitar a opção nem o webhook antes da autorização para o ensaio real.

## Objetivo

Receber e persistir avisos comerciais autenticados sem fornecer ao processo uma chave de criação de cobranças. O manipulador reutiliza a rota, a validação de token e a projeção de campos existentes. O endereço da requisição precisa chegar à aplicação como HTTPS, com o domínio comercial original e sem parâmetros. Conferir a URL repassada pelo proxy antes de qualquer mudança de tráfego.

A opção `ARCOVYA_ASAAS_RECEIPT_ONLY` exige seleção explícita pelo servidor. O perfil exclusivo requer origem comercial, instalação independente, projeto comercial conferido pelo resumo SHA-256 da origem pública, ambiente financeiro de produção e flag de cobrança em `false`. Nesse perfil, as únicas configurações financeiras aceitas são o token de recebimento, o ambiente, o nome do agente e os bloqueios comerciais. Nunca compartilhar o arquivo de credenciais completo com esse processo. Não copiar chaves de QA. A chave de administração do banco fica no servidor, isolada de clientes.

O recebimento usa a função já instalada `billing_receive_asaas_event`. O valor booleano confirma inserção ou repetição, protegida pela chave única do provedor, ambiente e identificador de evento. Erro ou retorno ambíguo gera 503. O processo não concede acesso por redirecionamento, não cria assinaturas, não executa cancelamentos e não ativa o processador. Uma fila recebida ainda requer conciliação autorizada.

## Antes de qualquer entrega

- Comparar o contrato do banco e o índice de unicidade, o destino HTTPS, os 13 eventos, a fila, o modo de entrega e o contrato legado. Restringir a função de entrada à função de servidor.
- Documentar os responsáveis por contrato, a janela de teste e a reversão. Preservar o receptor anterior. Não associar automaticamente eventos do contrato legado a empresas novas.
- Conferir o bloqueio no banco e na aplicação, a cópia recuperável e os contatos para incidentes. Separar a autorização do ensaio real da autorização de vendas.
- Para interromper o ensaio, preservar a fila e as referências antes de retirar a opção e retornar à versão conferida. Não reaplicar uma cobrança nem apagar eventos persistidos.

## Evidência local

Os testes automatizados usam dados sintéticos. Cobrem o bloqueio de ambientes indevidos, autenticação, duplicidade, falha na gravação e validação das origens dos links de fatura. A [regra de duplicidade do Asaas](https://docs.asaas.com/docs/como-implementar-idempotencia-em-webhooks) e a [confirmação HTTP](https://docs.asaas.com/docs/faq-de-webhooks) orientam o recebimento. Um redirecionamento opcional após pagamento é independente da confirmação.

O ensaio local não comprova entrega real, operação do proxy ou ativação de um período pago.
