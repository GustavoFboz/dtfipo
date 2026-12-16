# Arcovya · Publicação restrita em 16/12/2026

## Versão confirmada

A Web comercial passou de `4e8b8ea` para `76fc20c`. A unidade anterior, a referência da versão e os pacotes foram preservados em área privada. A validação da unidade precedeu a troca. O serviço novo ficou ativo às 11h09 de Manaus. O processo de QA e o receptor financeiro mantiveram os mesmos identificadores. O agendamento de produção continuou inativo.

- Conferência do manifesto local de 503 arquivos e comparação byte a byte de 241 arquivos JavaScript e CSS servidos por HTTPS no Nginx da VPS, com o domínio original e resolução local. Rotas de entrada e apresentação do comercial e do QA responderam com 200. A consulta GET ao receptor pelo proxy respondeu com 405, como esperado para o método.
- O pacote entregue contém a revisão do Master da PR 310. A sessão autenticada do painel e uma primeira entrega financeira válida não foram testadas nesta publicação.
- Verificação agregada posterior sem pagamentos, checkouts, eventos ou operações comerciais. O cadastro por convite e a pausa dos checkouts foram preservados. O contrato legado permaneceu sob responsabilidade do sistema anterior.

## Encerramento da Web

O serviço anterior atingiu o limite de 90 segundos do systemd. A janela de reinício e validação durou 97,54 segundos. A indisponibilidade percebida por usuários não foi medida.

Em processos descartáveis do pacote publicado, Node 24.24.0, sem credenciais e com porta local separada, o servidor HTTP fechou após SIGTERM. A sequência de requisições GET a `/auth`, `/lp`, `/auth`, `/api/billing/asaas-webhook` e `/` deixou um temporizador de 900.000 ms do método `scheduleGc` do TanStack Query. O controle continuou em execução ao término da observação de quatro segundos. Uma execução anterior também excedera nove segundos. O acesso direto à porta temporária não testa o receptor do proxy.

Dois ensaios com a política de cache de servidor ajustada somente em memória encerraram com código 0 em 1,017 s cada. A política preserva 15 minutos no navegador e 30 no aplicativo instalado. A instância de QueryClient continua local ao roteador da requisição. Ver [documentação de renderização no servidor](https://tanstack.com/query/latest/docs/framework/react/guides/ssr).

## Escopo e reversão

A mudança de cache é posterior à publicação. Antes de incluí-la em uma próxima versão, conferir o pacote compilado em processo isolado, as respostas HTTP e a saída após SIGTERM. A reversão do código consiste em reverter a integração na branch independente. Para reverter a Web publicada, restaurar a referência e a unidade anteriores da cópia privada, validar a unidade e confirmar novamente o manifesto, HTTPS, QA e receptor. Nenhum ajuste do cache exige alteração de dados, de cobrança, do proxy ou de limites do sistema operacional.
