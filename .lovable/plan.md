# Baixar as fotos dos pacientes em um único .zip

## Objetivo
Entregar um arquivo .zip com todos os arquivos do bucket `patient-photos`, mantendo a estrutura de pastas (uma por paciente), disponível para download nos seus Arquivos.

## Passos
1. Listar todos os arquivos do bucket `patient-photos`, percorrendo as pastas, e somar quantidade e tamanho.
2. Baixar cada arquivo, somente leitura, para uma pasta temporária do ambiente privado. Nada no bucket é alterado ou apagado.
3. Compactar tudo em `patient-photos-2026-12-13.zip`, conferir se a contagem de arquivos no zip bate com a listagem e salvar nos seus Arquivos.
4. Entregar o zip como anexo para download aqui no chat e apagar a cópia temporária.

## Cuidados
- São fotos clínicas de pacientes. O zip fica apenas nos seus Arquivos privados, sem link público.
- Se o total passar de cerca de 2 GB, o zip será dividido em partes (parte1, parte2...).
- Nenhuma alteração no app, no banco, nas permissões ou nos arquivos originais.

## Detalhes técnicos
- Leitura pelo terminal privado com a credencial de servidor já existente (list + GET dos objetos), em streaming e sequencialmente.
- Zip gerado com Python `zipfile` (ZIP64) em /tmp e copiado para /mnt/documents.
