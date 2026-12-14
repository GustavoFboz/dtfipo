# Pré-lançamento isolado

Este pacote serve para validar o domínio e conferir o cadastro do webhook desativado. Não contém instalador de cobrança. O servidor temporário não lê banco, dados de pacientes, tokens ou ambientes do serviço de homologação. O aplicativo comercial e seus agendadores continuam fechados.

## Ordem de implantação

1. Conferir o commit, o estado de `dentalflow-qa.service`, o certificado de QA, os nomes virtuais já presentes, a disponibilidade da porta local 3081 e a versão instalada de Node. Preservar o arquivo ativo e o destino dos links do Nginx, verificar o backup privado de configuração e o ponto de recuperação da VPS. Não usar nem modificar o inicializador do Sandbox.
2. Conferir que o registro A da raiz aponta exclusivamente para o IPv4 público autorizado e que não há AAAA divergente. Preservar QA, MX, DKIM, CNAME, SPF e DMARC. Validar a resolução em duas origens antes do certificado. A configuração é exclusiva para a raiz.
3. Instalar apenas `prelaunch.mjs` em `/srv/arcovya/prelaunch`, sob controle de root, e conferir o caminho do Node da unidade. Verificar a unidade com `systemd-analyze verify`. Iniciar sem habilitar no boot. Testar `GET /_health` em loopback com o Host comercial. A resposta esperada é 200 com o marcador de pré-lançamento. A raiz e o POST do webhook devem responder 503. Worker, replay, checkout e arquivos de restauração devem retornar 404.
4. Validar o Nginx com `nginx -t` antes de cada recarga. Adicionar somente o host HTTP para o desafio ACME usando `/var/www/arcovya-acme` e o cliente já adotado na VPS. Adicionar o host TLS somente com o certificado correto e a renovação conferida. A configuração de espera descarta cabeçalhos e corpo. Substituí-la antes de uma futura homologação de entrega. Conferir QA e o host comercial em separado.
5. Se qualquer conferência falhar, remover apenas os links criados nesta operação, validar e recarregar o Nginx, parar a unidade de espera e conferir novamente QA. Não revogar certificados existentes, apagar credenciais ou restaurar banco sobre eventos posteriores.

## Diagnóstico de produção

Primeiro consultar o log de requisições do POST de criação no Asaas. O log de entrega não descreve a rejeição ao criar. Não copiar payloads ou chaves. O diagnóstico padrão é `python3 -I -B asaas.py` no host, com o arquivo de credenciais existente protegido. Faz quatro leituras HTTPS no Asaas quando as condições do contrato permitem. Permite testar o domínio com `--expected-ip`. Não aceita destino de API configurável, redirecionamento ou envio para QA.

A conferência de vínculo usa `--proof-stdin` com um objeto JSON privado obtido pelo operador, sem parâmetros de credenciais no terminal. As três propriedades são SHA-256 em hexadecimal dos bytes UTF-8, sem nova linha. Usar `contract` para a referência de assinatura seguida de dois-pontos e da referência do cliente, `paid` para a referência da fatura paga e `pending` para a referência da fatura pendente no ledger anterior. Tratar os resumos como privados. A prova não deve ser registrada no Git nem em logs.

O modo adicional `--register-disabled` exige domínio verificado e prova privada do vínculo. A única gravação possível é criar um webhook desativado com os 13 eventos, em ordem sequencial, usando o contato de alertas vigente. O comando bloqueia se o cadastro já divergir ou se o Lovable estiver interrompido. Não executar duas instâncias. Depois de uma interrupção, consultar a listagem e o log antes de decidir qualquer nova tentativa. Omitir o token na listagem é normal e não comprova entrega. Guardar apenas o resultado resumido.

## Aceites ainda separados

- Reconciliar vencimentos e situação das faturas no provedor. Contrato recorrente ativo pode ter parcela vencida. Não recriar assinatura, alterar acesso ou liquidar fatura automaticamente.
- Antes da ativação, validar banco e arquivos com recuperação isolada, credenciais e dados separados do QA, consentimentos, limites, contatos, alertas e interrupção de novas vendas. O cadastro bancário, a homologação real e a autorização para vender são verificações distintas.
- Manter o serviço anterior processando o contrato até confirmar a transferência. Definir um único processador responsável por cada contrato, conferir referências, duplicidade e corte de filas. Não ativar o endereço de espera.

## Testes locais sem rede externa

Na pasta deste documento, executar `node --test prelaunch.test.mjs` e `python3 -B -m unittest test_asaas`. A suíte compara a lista de eventos ao contrato de pré-validação do servidor existente e usa apenas dados fictícios.
