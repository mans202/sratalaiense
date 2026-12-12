# Runbook — autenticação e Cloudflare Turnstile

## Objetivo e comportamento

O login e o pedido de recuperação de palavra-passe exigem uma validação Turnstile no servidor. A verificação falha em modo fechado: ausência de configuração, token inválido, hostname não autorizado, ação incorreta, timeout ou indisponibilidade do serviço não permitem prosseguir.

A implementação está em:
- `app/components/turnstile.tsx` — widget do browser.
- `lib/turnstile.ts` — validação server-side.
- `app/api/auth/login/route.ts` — ação `login`.
- `app/api/auth/forgot-password/route.ts` — ação `password_reset`.

O widget envia o token ao servidor. O servidor chama `https://challenges.cloudflare.com/turnstile/v0/siteverify`, valida `success`, `action` e o hostname devolvido. O pedido tem timeout de 5 segundos e não guarda respostas em cache.

## Variáveis de ambiente

Configurar no Vercel, sem colocar valores no repositório, issues, mensagens ou logs:

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` — chave pública usada pelo widget no browser.
- `TURNSTILE_SECRET_KEY` — chave secreta usada exclusivamente no servidor.
- `TURNSTILE_ALLOWED_HOSTNAMES` — lista de hostnames exatos separados por vírgulas. A implementação aceita também o nome legado singular `TURNSTILE_ALLOWED_HOSTNAME`.

Para produção, confirmar os hostnames oficiais `www.newgameacademy.app` e `newgameacademy.app` na allowlist, se ambos servirem páginas com o widget. Não utilizar wildcard nem incluir domínios Preview indiscriminadamente. Preview deve usar configuração de teste isolada ou mock de provider nos testes.

## Ações e fluxos

- Login: ação Turnstile `login`; endpoint `POST /api/auth/login`.
- Recuperação: ação `password_reset`; endpoint `POST /api/auth/forgot-password`.
- Definição de nova palavra-passe: `POST /api/auth/reset-password` valida token de recuperação, validade e utilização única; não reutiliza o token Turnstile do formulário anterior.

O login aplica ainda throttling por email/IP: após cinco tentativas inválidas, bloqueia durante 15 minutos. A recuperação limita a emissão a duas mensagens por utilizador em cada janela de 15 minutos e mantém uma resposta pública genérica para evitar enumeração de contas.

## Diagnóstico seguro

1. Confirmar se o widget Cloudflare carrega no browser e se a chave pública está definida no ambiente correto.
2. Confirmar que o token não expirou e que o formulário foi submetido após concluir o desafio.
3. Confirmar que o hostname devolvido pelo provider corresponde exatamente a um dos hostnames configurados.
4. Confirmar que a ação é `login` ou `password_reset`, conforme o formulário.
5. Confirmar que a chave secreta está configurada no ambiente Vercel correto e corresponde à chave pública.
6. Consultar logs de runtime sem expor credenciais. A validação Turnstile não regista token, secret, email, IP ou resposta integral do provider.
7. Se o provider estiver indisponível, a autenticação fica bloqueada por segurança; não desativar a verificação como workaround.

## Verificação pós-alteração

Usar uma conta de QA autorizada e não uma conta real de atleta/família:

- abrir login em `www.newgameacademy.app`;
- concluir o desafio e confirmar login;
- repetir em `newgameacademy.app` apenas se esse hostname servir a página (o comportamento esperado atual do apex é redirecionar para www);
- testar recuperação com um endereço de QA controlado;
- confirmar que token expirado/hostname não permitido/ação incorreta resulta em recusa;
- confirmar que a resposta de recuperação não revela se a conta existe;
- confirmar que não aparecem tokens, secrets, passwords ou dados pessoais nos logs.

## Restrições

- Nunca copiar chaves ou tokens para GitHub, tickets, chat ou logs.
- Nunca usar chaves de teste em produção.
- Nunca remover a validação ou permitir qualquer hostname para contornar um incidente.
- Não alterar configuração Cloudflare nem secrets durante uma release de código sem necessidade documentada e aprovação específica.
- Se o domínio/hostname autorizado estiver incorreto, corrigir a allowlist no ambiente protegido e validar com uma conta de QA; não enfraquecer a validação server-side.
