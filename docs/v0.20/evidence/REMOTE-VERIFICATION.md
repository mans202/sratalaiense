# Verificação remota — 24-10-2026

Commit inicial: efee0eeb30196d3230929fc6e7eaef3e1427d8bf.

- GitHub Actions PR run: https://github.com/mans202/sratalaiense/actions/runs/40083396947
- Job: 120841358053, conclusão success.
- Logs efetivamente consultados: testes 125/pass 125; testes 17/pass 17; E2E 33 passed; build e TypeScript success.
- PostgreSQL 16 do service CI: independente e sintético.
- Preview: dpl_71fqVM4mx2Evj4dZXsUk3exWvvx9, READY.
- Home da preview: HTTP 200 via acesso autorizado Vercel; cloud browser encontra proteção Vercel. Não foi desativada proteção nem copiada sessão de produção.
- Asset público: https://lrvz03a7jwqdvgwa.public.blob.vercel-storage.com/brand/v020/logo-c74dcf395592b15a3ae4eecd50538aa4220010222aba30cf5393768db77ff710.png
- GET anónimo (sem cookies/Authorization): HTTP 200, PNG descodificado 400×400.
- Store confirmado: store_LRvz03A7JwQDvGWA, sratalaiense-blob-public, access public; token do store não foi extraído.

A atualização do manifesto origina novo SHA. Consultar os checks do SHA mais recente no PR #80 antes de integrar; a execução acima comprova o primeiro SHA, não deve ser atribuída a commits posteriores por inferência.
