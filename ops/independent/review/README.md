# Revisão do vínculo duplicado em QA

Estes fragmentos não são executados pelo build, Nginx ou inicializador. A proteção das funções de cadastro foi separada do arquivamento do vínculo preexistente.

O caso previsto tem um único operador com MFA, transferência anterior confirmada e novo cadastro vazio gerado com o mesmo plano e nome. O alvo é exclusivamente o registro posterior à transferência. As rotinas recusam referências do Asaas, dados de pacientes, pagamentos, arquivos ou atividade empresarial. Não há alteração de usuários Auth, do contrato anterior ou do proprietário que recebeu a empresa original.

O primeiro ensaio transacional de arquivamento foi revertido. A restauração dos registros arquivados ainda precisa de confirmação e prova. Não integrar estes fragmentos ao instalador. Para o ensaio autorizado, iniciar uma única transação, executar em ordem os fragmentos de arquivamento, conferência e reversão, validar os valores restaurados e terminar com ROLLBACK mesmo em caso de sucesso. A conferência usa identificadores de teste locais à transação, sem tokens de sessão. Antes de gravar o arquivamento, revisar o resultado, o backup e as dependências novamente.
