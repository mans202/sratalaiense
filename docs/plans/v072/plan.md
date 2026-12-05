# v0.72 — Identificação do atleta

Estado: planeado  
Dependência: v0.71 publicada e verificada.

## Âmbito
- Separar nome oficial (`fullName`) e nome de utilização (`displayName`) no modelo e formulários.
- Definir fallback: quando nome de utilização está vazio, apresentar nome completo.
- Nome completo em documentos oficiais e nome de utilização em listas, convocatórias e vistas correntes, com exceções explicitamente documentadas.
- Rever pesquisa, ordenação, exportações, PDFs, notificações, avaliações e estatísticas para não trocar identidade legal por nome de apresentação.
- Atualizar criação/edição/importação de atletas.

## Migração
- Backfill de todos os registos existentes: `fullName = name` e nome de utilização vazio ou derivado apenas se validado.
- Preservar o valor atual sem normalizações destrutivas.
- Manter compatibilidade de API durante transição; remover campo legado apenas em etapa posterior e comprovada.
- Não expor dados adicionais a encarregados nem alargar permissões.

## Testes obrigatórios
- Migração em cópia isolada com contagem e comparação antes/depois.
- Atleta com nome de utilização, sem nome de utilização, acentos, nomes compostos e homónimos.
- Documentos oficiais vs listas/convocatórias.
- Pesquisa, exportações, avaliações, estatísticas e isolamento multi-clube.

## Critério de saída
Todos os ecrãs e documentos usam o campo correto e nenhum registo existente perde a identificação.
