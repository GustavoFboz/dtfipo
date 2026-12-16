# Pré-lançamento isolado

O domínio comercial já serve a aplicação restrita. As instruções de espera e registro abaixo são históricas. Não reinstalar a página de espera nem tentar recadastrar o webhook ativo.

## Conferência durante a coexistência

A inspeção sem argumentos de `asaas.py` aceita os dois destinos ativos somente em leitura. A conferência exige o destino comercial exato, os 13 eventos sem repetição, envio sequencial, versão 3, filas sem interrupção, identificadores distintos e ausência de um terceiro destino ativo. O resumo indica a cobertura de cada cadastro. `UNVERIFIED` permanece até comprovar entrega e persistência por via independente. O pré-requisito de um único contrato ativo vale antes do piloto e deve ser revisto antes de qualquer emissão. Interromper em caso de divergência. O modo de cadastro continua recusando o par ativo.

O ensaio local em [pix-pilot.mjs](pix-pilot.mjs) não possui cliente HTTP nem acesso ao banco. A [reserva temporária](../review/pix-pilot-rehearsal.sql) testa o consumo único com registros sintéticos em transação revertida. Ver [escopo e limites](../../../docs/saas/evidence/independent-controls-20261215.md). Nenhum desses recursos permite emitir cobrança.

## Instalação de espera diretamente no Nginx

Para uma raiz ainda sem aplicação comercial, `https_prelaunch.py` serve o marcador e as respostas de espera diretamente no Nginx. É a variante de console da ferramenta HTTPS 1.1 e mantém os mesmos arquivos de configuração, conferidos por hashes nos testes. Escolher um único modo de espera por domínio. Não instalar o servidor Node da seção seguinte sobre esta configuração.

Em Ubuntu com Python 3.11 ou superior, Nginx e Certbot já configurados para QA, validar a revisão e o SHA-256 do arquivo antes de executar. A conferência com `python3 -I -B https_prelaunch.py check --expected-ip "$IPV4_CONFIRMADO"` exige que a interface local e os dois nomes DNS tenham o IPv4 esperado. Uma sessão SSH também precisa apontar para esse endereço. O operador deve confirmar o ponto de recuperação da VPS e a aprovação de instalação antes de trocar `check` por `apply`.

O modo de instalação verifica os serviços e o estado do QA, cria uma cópia privada de todo o Nginx e compara arquivos regulares, links, permissões e inventário. Registra um SHA-256 da cópia ao lado dela. O domínio recebe um desafio HTTP temporário, certificado independente, gancho restrito de renovação e configuração isolada. O instalador testa o Nginx antes de cada recarga e interrompe se houver divergência. Enquanto o serviço definitivo estiver fechado, o POST local vazio deve receber 503. Não cadastrar a espera como destino ativo.

Conferir o resumo e validar externamente antes de qualquer nova operação. Em uma falha, verificar o resultado da reversão automática antes de prosseguir. O modo `undo` retira somente os arquivos reconhecidos da configuração de espera e mantém o certificado, o DNS e a cópia. O certificado de QA não é reemitido. Se houver arquivos divergentes, preservar o estado atual e revisar a situação. O teste de reversão local usa diretórios temporários, respostas simuladas e nenhuma credencial.

## Alternativa com servidor Node em loopback

1. Conferir o commit, o estado de `dentalflow-qa.service`, o certificado de QA, os nomes virtuais já presentes, a disponibilidade da porta local 3081 e a versão instalada de Node. Preservar o arquivo ativo e o destino dos links do Nginx, verificar o backup privado de configuração e o ponto de recuperação da VPS. Não usar nem modificar o inicializador do Sandbox.
2. Conferir que o registro A da raiz aponta exclusivamente para o IPv4 público autorizado e que não há AAAA divergente. Preservar QA, MX, DKIM, CNAME, SPF e DMARC. Validar a resolução em duas origens antes do certificado. A configuração é exclusiva para a raiz.
3. Instalar apenas `prelaunch.mjs` em `/srv/arcovya/prelaunch`, sob controle de root, e conferir o caminho do Node da unidade. Verificar a unidade com `systemd-analyze verify`. Iniciar sem habilitar no boot. Testar `GET /_health` em loopback com o Host comercial. A resposta esperada é 200 com o marcador de pré-lançamento. A raiz e o POST do webhook devem responder 503. Worker, replay, checkout e arquivos de restauração devem retornar 404.
4. Validar o Nginx com `nginx -t` antes de cada recarga. Adicionar somente o host HTTP para o desafio ACME usando `/var/www/arcovya-acme` e o cliente já adotado na VPS. Adicionar o host TLS somente com o certificado correto e a renovação conferida. A configuração de espera descarta cabeçalhos e corpo. Substituí-la antes de uma futura homologação de entrega. Conferir QA e o host comercial em separado.
5. Se qualquer conferência falhar, remover apenas os links criados nesta operação, validar e recarregar o Nginx, parar a unidade de espera e conferir novamente QA. Não revogar certificados existentes, apagar credenciais ou restaurar banco sobre eventos posteriores.

## Diagnóstico de produção

Uma resposta HTTP 400 com `invalid_object` e indicação de URL inválida ao cadastrar um webhook identifica o campo rejeitado. A mensagem não distingue falhas de DNS, TLS ou roteamento. Consultar os Logs de Requisições quando o cadastro falhar. Os Logs de Webhooks dizem respeito ao envio de eventos. Não copiar payloads ou chaves.

Para testar somente o domínio, sem usar o arquivo de credenciais ou contatar o Asaas, executar `python3 -I -B asaas.py --domain-only --expected-ip "$IPV4_CONFIRMADO"` com o IPv4 público da VPS já conferido. A verificação compara os endereços da raiz e de QA, valida o certificado e o endereço de destino e faz duas leituras HTTPS na raiz comercial. O marcador de espera deve retornar 200 e a rota exata deve retornar 405 com `Allow: POST` e corpo vazio para GET. Não seguir redirecionamentos, não enviar dados financeiros e não interpretar o teste como prova de recebimento. Esse procedimento vale apenas para o serviço de espera.

O diagnóstico padrão é `python3 -I -B asaas.py` no host, com o arquivo de credenciais existente protegido. Faz quatro leituras HTTPS no Asaas quando as condições do contrato permitem. Permite testar o domínio com `--expected-ip`. Não aceita destino de API configurável, redirecionamento ou envio para QA.

A conferência de vínculo usa `--proof-stdin` com um objeto JSON privado obtido pelo operador, sem parâmetros de credenciais no terminal. As três propriedades são SHA-256 em hexadecimal dos bytes UTF-8, sem nova linha. Usar `contract` para a referência de assinatura seguida de dois-pontos e da referência do cliente, `paid` para a referência da fatura paga e `pending` para a referência da fatura pendente no ledger anterior. Tratar os resumos como privados. A prova não deve ser registrada no Git nem em logs.

Para o caso de duas parcelas históricas no registro anterior, também é possível enviar um único campo privado `match_only` em vez dos três campos. Seu valor é o SHA-256 em hexadecimal de `arcovya-cutover-1:<contract>:<paid>:<pending>`, com os três resumos definidos acima. A consulta confere o contrato, o cliente e as duas primeiras parcelas por vencimento, sem imprimir referências ou resumos individuais. Uma diferença interrompe o fluxo. Esse resumo não autentica uma requisição nem substitui a verificação de pagamentos.

A leitura abrange todas as cobranças da assinatura mensal, incluindo parcelas futuras que o Asaas já gerou. A conferência identifica referências duplicadas, sobreposição ou lacuna de meses, vencimentos inválidos e divergência de valor, situação ou vínculo. Para a transição com duas referências históricas, as demais parcelas devem ser posteriores à segunda e permanecer pendentes. Se um novo pagamento ou atraso aparecer, conciliar o histórico antes de prosseguir. A conferência é conservadora para o contrato mensal existente. Um acordo com ciclos irregulares exigiria revisão específica. O resultado contém apenas contagens e situações. A rotina compara novamente o contrato, as parcelas e os webhooks antes do cadastro. Essas leituras não são uma transação atômica.

O modo adicional `--register-disabled` exige domínio verificado e prova privada do vínculo. A única gravação possível é criar um webhook desativado com os 13 eventos, em ordem sequencial, usando o contato de alertas vigente. O comando bloqueia se o cadastro já divergir ou se o Lovable estiver interrompido. Não executar duas instâncias. Depois de uma interrupção, consultar a listagem e o log antes de decidir qualquer nova tentativa. Omitir o token na listagem é normal e não comprova entrega. Guardar apenas o resultado resumido.

## Conferência dos links

O diagnóstico padrão reutiliza as respostas da consulta anterior, sem abrir faturas nem repetir chamadas. O resumo não contém endereços privados, identificadores de clientes ou valores das cobranças.

- `legacy_events` compara o webhook ativo anterior com os 13 eventos previstos para o Arcovya. `matched` conta correspondências distintas. `extra` e `duplicates` indicam eventos adicionais e repetições. Um resultado nulo significa que a lista não pôde ser avaliada.
- `invoice_links` classifica o campo `invoiceUrl` das parcelas. `production` e `sandbox` contam links no formato HTTPS esperado de cada ambiente. `missing` indica campo ausente ou vazio. `other` sinaliza formato diferente para revisão. `repeated` é um subconjunto dos links reconhecidos e conta as ocorrências além da primeira no mesmo ambiente.
- As contagens descrevem a configuração e o formato. Para confirmar um pagamento, confira o registro financeiro. Para confirmar entrega ao Arcovya, confira o evento recebido e processado. Nenhum desses contadores ativa o serviço.

O [retorno do cliente](https://docs.asaas.com/docs/redirecionamento-apos-o-pagamento) é opcional. Se for adotado, confirmar o domínio no cadastro comercial antes de usar `callback.successUrl`. O retorno do navegador não concede acesso.

## Aceites ainda separados

- Reconciliar vencimentos e situação das faturas no provedor. Contrato recorrente ativo pode ter parcela vencida. Não recriar assinatura, alterar acesso ou liquidar fatura automaticamente.
- Antes da ativação, validar banco e arquivos com recuperação isolada, credenciais e dados separados do QA, consentimentos, limites, contatos, alertas e interrupção de novas vendas. O cadastro bancário, a homologação real e a autorização para vender são verificações distintas.
- Manter o serviço anterior processando o contrato até confirmar a transferência. Definir um único processador responsável por cada contrato, conferir referências, duplicidade e corte de filas. Não ativar o endereço de espera.

## Conferência do Pix de homologação em 16/12

O comparador de recibo recebe quatro fontes internas independentes. O vínculo identifica a empresa, o titular, o cliente, a assinatura e a fatura. A leitura do provedor reúne cliente, assinatura, listagem completa e consulta individual da fatura. O registro da caixa de entrada guarda os identificadores mínimos de entrega, cruzados com o lançamento e a origem autenticada. A reserva preserva a política e o inventário de antes do consumo, com prova independente da autorização e do instante de confirmação. Esses dados não devem vir de formulário nem ser impressos.

Um evento de recuperação interna, uma lista parcial ou um link divergente impedem a confirmação. A ausência de `maxPayments` também impede a confirmação. Não inferir o limite pela contagem atual de faturas. Quatro consultas em assinaturas anteriores do Sandbox, de outros meios de pagamento, não retornaram esse campo. Elas não comprovam como o provedor responderia ao pedido de um único Pix. O destino financeiro do QA permaneceu ativo e esse diagnóstico não criou dados no provedor.

O [ensaio simultâneo](../review/test_pix_claim.py) usa um PostgreSQL descartável, sem TCP, com diretório de dados e socket privados. As doze sessões devem aguardar o mesmo bloqueio antes da liberação. A verificação exige uma única reserva confirmada e recusa de repetição após reinicialização. O ensaio inicial de QA continua separado. O [modelo de teste](../review/pix-claim-fixture.sql) não integra migrações nem cria permissão de emissão. A aplicação comercial continua sem uma reserva habilitada para o piloto. Em caso de resposta ambígua do provedor, suspender qualquer nova tentativa e conciliar a referência original.

## Testes locais sem rede externa

Na pasta deste documento, executar `node --test prelaunch.test.mjs` e `python3 -B -m unittest test_asaas test_https_prelaunch`. A suíte compara a lista de eventos ao contrato de pré-validação do servidor existente e usa apenas dados fictícios.
