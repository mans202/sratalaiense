# v0.52 — Biblioteca de Modelo de Jogo

## Objetivo
Introduzir uma biblioteca de modelos de jogo reutilizáveis por clube, sem alterar o fluxo de jogos ou a metodologia existente.

## Princípios suportados
1. Organização ofensiva
2. Transição defensiva
3. Organização defensiva
4. Transição ofensiva
5. Bolas paradas ofensivas
6. Bolas paradas defensivas

Cada princípio guarda descrição, pontos de treino e um objeto JSON para os dados do desenho tático. A integração do editor visual com o quadro tático existente fica para a fase de estratégia pré-jogo (v0.53).

## Segurança
- Modelos associados a um clube e isolados no servidor.
- Acesso de leitura e escrita validado pela área `TECHNICAL_COORDINATION` e pelas permissões configuradas para o clube.
- O SUPER_ADMIN pode consultar modelos de todos os clubes; para criar um modelo escolhe um clube ativo a partir da lista de clubes disponível na administração.
- Arquivar é uma operação lógica (`isActive=false`), sem apagar o histórico.

## Migração
Migração aditiva: cria apenas a tabela `TacticalGameModel`, com FK para `Club` e índice por clube/estado/data. Não altera dados existentes.

## Validação
- Testes unitários de validação dos seis princípios, limites de conteúdo e estrutura dos desenhos táticos.
- CI, build e testes de integração devem passar antes de aprovar merge.
- Aplicação da migração em produção apenas após backup, rehearsal e autorização explícita.
