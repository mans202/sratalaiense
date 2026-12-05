# v0.71 — Ficha de jogo e controlo de alterações

Estado: planeado  
Dependência: v0.70 publicada e verificada.

## Âmbito
- Introduzir estado independente da ficha: OPEN/CLOSED (nomes finais alinhados com convenções do projeto).
- Ficha aberta: consultar e editar os dados autorizados do jogo.
- Ficha fechada: leitura permitida; bloqueio de todas as mutações no servidor, não apenas na UI.
- Reabrir apenas por papel/permissão autorizados, com motivo obrigatório.
- Auditar fecho, reabertura e alterações relevantes: ator, timestamp, motivo e referência ao jogo.
- Eliminar jogo através de arquivo lógico, não hard delete; registar ator/data/motivo e prever recuperação autorizada.
- Preservar resultados, convocados, estatísticas, relatórios e histórico.

## Segurança e integridade
- Definir transições permitidas e impedir bypass por endpoints alternativos.
- Confirmar comportamento em concorrência e pedidos repetidos.
- Dados existentes recebem estado inicial OPEN, salvo regra de negócio validada em contrário; não fechar retroativamente fichas sem aprovação funcional explícita.
- Jogos POSTPONED/CANCELLED existentes são preservados e tratados por transição documentada; não apagar automaticamente.

## Testes obrigatórios
- Matriz de papéis e permissões para fechar/reabrir/eliminar/recuperar.
- Tentativas HTTP diretas de edição com ficha fechada devem falhar.
- Reabertura exige motivo e cria auditoria.
- Eliminação lógica preserva relações e estatísticas; recuperação repõe visibilidade.
- Testes de concorrência, integridade e E2E.

## Critério de saída
Uma ficha fechada é efetivamente imutável para utilizadores sem permissão de reabertura, e todas as exceções ficam auditadas.
