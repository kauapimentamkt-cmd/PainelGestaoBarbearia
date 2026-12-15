# Painel · Gestão de Barbearia

Painel da barbearia: agenda por barbeiro, clientes, serviços, equipe, horários, bloqueios e o link de agendamento online.
A página pública que o cliente usa para agendar fica no repositório **Gest-o-Barbearia**. Os dois usam o mesmo projeto Supabase.

## Rodar no computador

```bash
npm install
cp .env.example .env   # já vem com a URL e a chave pública do Supabase
npm run dev            # http://localhost:5173
```

`VITE_CLIENT_URL` é o endereço onde a página do cliente está publicada (usado para montar o link de cada barbearia).

## No ar (GitHub Pages)

https://kauapimentamkt-cmd.github.io/PainelGestaoBarbearia/

Cada envio para a branch `main` publica sozinho pelo GitHub Actions (`.github/workflows/deploy.yml`).

## Publicar no Netlify (opcional)

- Build: `npm run build` · Pasta: `dist`
- Variáveis de ambiente: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CLIENT_URL`
- O arquivo `public/_redirects` já cuida das rotas da aplicação.
- No Supabase, em **Authentication → URL Configuration**, coloque o endereço do painel em *Site URL* para o link de confirmação de e-mail funcionar.

## Banco de dados

As migrações estão em `supabase/migrations` e **já foram aplicadas** no projeto Supabase. Detalhes de arquitetura, segurança e próximos passos em [`docs/arquitetura.md`](docs/arquitetura.md).

## O que já funciona (MVP)

- Criar conta, entrar e cadastrar a barbearia com o link próprio
- Serviços (preço, duração, ativar/desativar) e equipe (barbeiros ilimitados)
- Horário de funcionamento por dia, com intervalo de almoço
- Folgas e bloqueios por barbeiro ou da barbearia toda
- Agenda por dia e por barbeiro, com lançamento manual, concluir, falta e cancelar
- Clientes com busca, histórico e anotações
- Início com previsto do dia, faturado no mês, ticket médio e faltas
- Link de agendamento para copiar e compartilhar
