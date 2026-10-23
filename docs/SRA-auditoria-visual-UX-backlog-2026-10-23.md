# SRA — Auditoria visual e UX: backlog
**Data:** 2026-10-23  
**Projeto:** SR Atalaiense  
**Estado:** Auditoria preliminar de código; validação visual em browser pendente  
**Base:** branch `main`, após merge do PR #35

## Objetivo e limites
Normalizar a experiência desktop/mobile de login, dashboard, atletas, equipas, treinos, jogos, avaliações, administração e financeiro. Esta primeira passagem foi realizada por inspeção de ficheiros do repositório, **sem capturas de ecrã nem sessão autenticada**. Os problemas visuais são **hipóteses a validar**, nunca defeitos visuais comprovados. Não foi feita certificação WCAG nem teste de navegação real. O deployment do PR #35 permanece bloqueado pelo limite diário da Vercel.

## Evidência técnica observada
- `app/layout.tsx` importa `globals.css` e `design-system.css`, mas vários ecrãs também utilizam estilos específicos.
- `app/login/page.tsx` apresenta formulário com estilos inline e mensagem de erro genérica que combina credenciais incorretas e indisponibilidade do serviço.
- `app/recuperar-password/page.tsx` apresenta outro formulário com estilos inline, sem estado de submissão e com mensagem de confirmação genérica (adequada para evitar enumeração de contas).
- `app/treinos/page.tsx` e `app/treinos/training.css` usam um calendário com formulários e presença por atleta; o parsing seguro da resposta API foi integrado no PR #35.
- `app/jogos/page.tsx` faz `await r.json()` diretamente na leitura inicial, sem o tratamento defensivo agora usado em treinos.
- `app/avaliacoes/page.tsx` combina `report.css` e `evaluation-redesign.css`, com fluxo de avaliação por etapas e componentes de relatório/radar.
- `app/area-reservada/page.tsx` apresenta cartões de navegação dependentes do perfil.
- O README descreve um estado anterior do produto e não é fonte fiável do estado funcional atual.

## Escala de prioridade
- **P0 — Bloqueante:** impede login, acesso, navegação ou operação crítica.
- **P1 — Alta:** fluxo principal confuso/quebrado, erros frequentes, responsividade severa ou risco de acessibilidade importante.
- **P2 — Média:** inconsistência de componentes, hierarquia, legibilidade ou feedback.
- **P3 — Baixa:** polimento visual sem impacto relevante na tarefa.

## Backlog de correções
| ID | Área | Problema / evidência | Prioridade | Ação e critério de aceitação | Estado |
|---|---|---|---|---|---|
| UX-001 | Login | Erro genérico agrega credenciais inválidas e indisponibilidade, observado em código | P1 | Separar erro de rede/servidor de credenciais inválidas sem divulgar existência de contas; estados loading e foco testados | Confirmado em código |
| UX-002 | Login | Formulário com estilos inline, observado em código | P2 | Usar campos, botões e alertas partilhados; verificar mobile 320/375 px e teclado | Confirmado em código |
| UX-003 | Recuperação | Falta estado busy/disabled na submissão, observado em código | P2 | Bloquear dupla submissão, apresentar progresso e feedback acessível mantendo resposta anti-enumeração | Confirmado em código |
| UX-004 | Navegação / dashboard | Cartões e menus por perfil; coerência visual e permissões ainda não validadas no browser | P1 | Capturar por papel ADMIN/COORDINATOR/COACH/GUARDIAN; testar menu ativo, breadcrumbs, teclado e mobile | Pendente captura |
| UX-005 | Treinos | Calendário, formulário e presenças são interface densa, observados em código; overflow não comprovado | P1 | Validar calendário e presenças em 320/375/768/1440 px; evitar scroll horizontal involuntário; ações legíveis | Pendente captura |
| UX-006 | Treinos | Erro de API foi tratado no PR #35, mas não validado em produção | P1 | Após deploy, simular 500, resposta vazia e JSON inválido; mostrar erro recuperável e ação de repetir | Pendente deploy/teste |
| UX-007 | Jogos | `r.json()` sem validação defensiva no carregamento inicial, observado em código | P1 | Implementar parsing seguro, loading/empty/error/retry e testes de falha de API | Confirmado em código |
| UX-008 | Jogos | Convocatória e estatísticas: densidade e ergonomia por testar | P2 | Testar inserção de resultados e estatísticas no telemóvel; campos e ações acessíveis | Pendente captura |
| UX-009 | Avaliações | CSS de relatório + redesign coexistem, observado em código; conflitos não comprovados | P1 | Auditar cascata CSS e capturar todas as etapas, relatório e radar; corrigir regressões comprovadas | Pendente captura |
| UX-010 | Avaliações | Fluxo multi-etapa precisa de validação de progresso, erros e conservação de dados | P1 | Testar avanço/retrocesso, validações, guardar rascunho, publicação e recuperação após erro | Pendente teste |
| UX-011 | Atletas | Fichas e listagens ainda não inspecionadas visualmente | P2 | Inventariar rotas reais e capturar lista, detalhe, edição, fotografia e estados vazios por perfil | Pendente captura |
| UX-012 | Equipas | Plantéis e gestão de membros ainda não inspecionados visualmente | P2 | Testar seleção de equipa/época, gestão de plantel e estados sem atletas | Pendente captura |
| UX-013 | Administração | Interface por permissões ainda não capturada | P1 | Testar listas/formulários de utilizadores, ativação, estados e feedback de operações destrutivas | Pendente captura |
| UX-014 | Financeiro | `app/financeiro/page.tsx` não existe no caminho inspecionado; não prova ausência da funcionalidade | P2 | Localizar implementação real e definir UI para quotas, cobranças, pagamentos e comprovativos antes de construir | Por localizar |
| UX-015 | Transversal | CSS global, design-system e estilos locais coexistem | P1 | Inventariar tokens, componentes e especificidade; definir padrões únicos sem reescrever ecrãs cegamente | Confirmado em código |
| UX-016 | Transversal | Falta evidência de validação responsiva/a11y transversal | P1 | Capturar 320/375/768/1440 px, zoom 200%, teclado, foco visível, contraste e mensagens de erro | Pendente captura |
| UX-017 | Transversal | Estados loading/empty/error/success inconsistentes por confirmar | P2 | Criar matriz por ecrã e componentes partilhados com mensagens em pt-PT | Pendente captura |
| UX-018 | Transversal | Falta baseline visual versionada | P2 | Guardar capturas aprovadas e testes de regressão por ecrã/viewport em CI | Por implementar |

## Plano de execução
### Lote A — estabilização (P0/P1)
1. Validar login e recuperação com falhas reais e estados acessíveis.
2. Corrigir leitura defensiva da API de jogos; validar correção de treinos após deploy.
3. Auditar navegação por papel, formulários de administração e fluxo de avaliações.
4. Capturar os ecrãs em desktop e mobile antes de qualquer redesign.

### Lote B — consistência visual (P1/P2)
1. Catalogar componentes existentes e consolidar tokens (cores, tipografia, spacing, formulários, botões, cartões, tabelas, alertas).
2. Corrigir problemas de layout efetivamente observados, começando por treinos, avaliações e jogos.
3. Uniformizar feedback, estados vazios e comportamento responsivo.

### Lote C — cobertura funcional (P2/P3)
1. Rever atletas, fichas, equipas e plantéis por perfil.
2. Definir padrões do módulo Financeiro antes da implementação v0.17.
3. Criar regressão visual automatizada e checklist de aceitação.

## Matriz de capturas a executar
| Percurso | Passos a capturar | Perfis | Viewports |
|---|---|---|---|
| Login/recuperação | vazio → inválido → loading → erro → sucesso/feedback | anónimo | 375, 1440 |
| Área reservada/dashboard | entrada → menu → cartão → destino | 4 perfis | 375, 768, 1440 |
| Atletas | lista → filtro → detalhe → edição | autorizados | 375, 1440 |
| Equipas | lista → equipa → plantel → edição | autorizados | 375, 1440 |
| Treinos | calendário → sessão → presenças → guardar | treinador/admin | 320, 375, 768, 1440 |
| Jogos | lista → jogo → convocatória → resultado | treinador/admin | 375, 1440 |
| Avaliações | escolha atleta → etapas → revisão → relatório | treinador/admin | 375, 1440 |
| Administração | utilizadores → permissões → ativação | admin | 375, 1440 |
| Financeiro | cobranças → detalhe → pagamento → comprovativo | perfis autorizados | 375, 1440 |

## Critérios de conclusão da auditoria
- Todos os percursos capturados e documentados ou explicitamente bloqueados.
- Cada problema visual validado com captura, rota, viewport, passos para reproduzir, gravidade e proposta.
- Cada tarefa implementável com critérios de aceitação verificáveis.
- Nenhuma alteração de produção ou dados pessoais realizada apenas para testar a interface.
- Backlog aprovado e ordenado antes de iniciar redesign abrangente.

## Próximos passos imediatos
1. Executar auditoria em browser autenticado com contas de teste por perfil e capturas sem dados pessoais.
2. Confirmar a localização dos ecrãs de atletas, equipas, administração e financeiro.
3. Converter hipóteses em problemas comprovados; abrir issues por lote.
4. Implementar P1 em branch dedicada, com testes e revisão antes do merge/deploy.
