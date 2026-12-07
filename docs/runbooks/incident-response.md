# Runbook — resposta a incidentes

## 1. Detetar e classificar

Registar:
- hora UTC e domínio afetado;
- páginas, APIs e perfis afetados;
- deployment ID e SHA em produção;
- mensagens de erro, request IDs e logs relevantes;
- impacto conhecido em utilizadores e dados.

Classificação:
- **Crítico:** perda/corrupção de dados, acesso cruzado entre clubes, exposição de dados privados ou indisponibilidade total.
- **Alto:** fluxo central indisponível, permissões incorretas ou falha de escrita financeira/desportiva.
- **Moderado:** degradação parcial com alternativa operacional.
- **Baixo:** problema visual ou não bloqueante.

## 2. Conter

1. Não executar experiências destrutivas em produção.
2. Suspender a operação afetada se existir risco de exposição ou corrupção.
3. Preservar logs, deployment ID, SHA e evidência.
4. Não alterar secrets, domínios ou configuração externa sem necessidade demonstrada.
5. Se o problema for de código e o deployment anterior for compatível, seguir o runbook de rollback.

## 3. Investigar

- Distinguir falha de aplicação, dependência, autenticação, permissão, base de dados e Blob.
- Confirmar o âmbito do clube e do utilizador no servidor.
- Reproduzir apenas com fixtures sintéticas e base isolada.
- Rever operações recentes, transações e audit trail.
- Não copiar dados pessoais para logs, issues ou mensagens.

## 4. Recuperar

- Aplicar correção testada numa PR.
- Confirmar CI, Preview e backup/rollback aplicável.
- Promover apenas um SHA identificado.
- Executar smoke tests após a recuperação.
- Confirmar integridade de registos sem alterar dados reais para testar.

## 5. Comunicar e aprender

O relatório final deve conter: impacto, cronologia, causa raiz, dados afetados (se conhecidos), contenção, correção, recuperação, evidência, prevenção e responsável pelas ações seguintes.
