# Arcovya · Recursos da Web restrita em 16/12/2026

**Uso interno. L10 permanece pendente.** O levantamento cobre a versão publicada `76fc20c`, com requisições HTTPS ao Nginx local da VPS usando o domínio comercial. O servidor de homologação, os aplicativos instalados e o checkout ficaram fora da amostra.

## O que o servidor entregou

| Medida anterior ao login | /auth | /lp |
| --- | --- | --- |
| Resposta HTTPS | 200 | 200 |
| Cabeçalhos Set-Cookie | 0 | 0 |
| Elementos script no HTML | 5 | 5 |
| Scripts com endereço externo no HTML | 0 | 0 |
| Pré-conexões do Google Fonts | 2 | 2 |
| Folha externa do Google Fonts | 1 | 1 |
| Metadados de imagem social no Google Storage | 2 | 2 |

O HTML aponta para `fonts.googleapis.com` e `fonts.gstatic.com`. As imagens de compartilhamento são referências em metadados. Faltam a captura da rede do navegador e a identificação das solicitações de serviços de pré-visualização. A ausência de Set-Cookie na resposta inicial deixa em aberto as gravações por JavaScript e as requisições posteriores.

## O que o código permite

A contagem abaixo mede arquivos entre os 238 JavaScript públicos que contêm cada literal. Um arquivo pode estar em várias linhas. A leitura ficou restrita ao código público e aos nomes dos cabeçalhos.

| Sinal | Arquivos | Interpretação |
| --- | ---: | --- |
| localStorage | 12 | O provedor de autenticação usa persistência e a janela normal dispõe de armazenamento local. A raiz também lê as preferências de tema e arcada. |
| sessionStorage | 11 | Há estado por sessão, inclusive o controle de recarga de recursos desatualizados. |
| indexedDB | 2 | Conferir as chaves e a limpeza entre contas por ensaio controlado. |
| document.cookie | 1 | Funções genéricas de leitura, gravação e remoção. A execução não foi observada. |
| sidebar_state | 0 | A declaração do componente no repositório não basta para atribuir um cookie à versão publicada. |
| sendBeacon, google-analytics.com, googletagmanager.com, connect.facebook.net | 0 cada | Pesquisa literal limitada. Carregamento dinâmico, nomes transformados e outros serviços exigem análise de tráfego. |

A [raiz da aplicação](../../../src/routes/__root.tsx) chama a [auditoria](../../../src/lib/audit.ts) para entrada e saída. O código tenta registrar identificador do usuário, agente do navegador e instante em `admin_logs`. A confirmação de gravação, acesso e retenção exige verificação separada. O [tratamento de falhas](../../../src/lib/lovable-error-reporting.ts) limita categorias e grupos de rota. As duas referências literais aos callbacks de diagnóstico do Lovable não foram localizadas no pacote inspecionado. A origem do código e a ingestão efetiva são verificações distintas.

## Configuração em avaliação

As duas respostas tinham X-Content-Type-Options. Não foram observados Referrer-Policy, Content-Security-Policy, X-Frame-Options nem Strict-Transport-Security. O [exemplo de configuração](../../../ops/independent/review/web-headers.conf.example) está fora da instalação. Ele limita o enquadramento à própria origem e omite o cabeçalho de referência. A política proposta trata apenas de enquadramento. O carregamento de fontes externas continua possível. HSTS ficou fora da mudança.

Em Nginx 1.24.0 descartável, sem TCP, os três cabeçalhos candidatos e os três preexistentes apareceram uma vez cada nas respostas simuladas 200 e 403. O bloco independente de callback retornou 405 com seu cabeçalho próprio, sem herdar os outros seis. O diretório temporário foi removido. Este ensaio verificou nomes e multiplicidade, sem alterar a configuração ativa. Consultar a [herança das diretivas do Nginx](https://nginx.org/en/docs/http/ngx_http_headers_module.html), [frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors) e [Referrer-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy).

Antes de instalar, validar o comportamento do login, recuperação com MFA, janelas incorporadas, links e retorno do pagamento em ambiente isolado. Comparar todos os cabeçalhos e as regras de acesso, preservar a configuração anterior e testar a reversão. Validar em sessão sintética o uso de dados locais, a troca de empresa, a saída, os terceiros, o checkout Sandbox e os aplicativos. Registrar apenas nomes, finalidades, prazos e quantidades. Manter fora do relatório valores de sessão, credenciais, identificadores pessoais, URLs privadas e conteúdo clínico.
