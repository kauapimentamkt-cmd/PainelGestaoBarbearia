# Arquitetura · Gestão de Barbearia (MVP)

## Visão geral

```mermaid
flowchart LR
  Dono[Dono / equipe] -->|login| Painel[Painel · React + Vite]
  Cliente[Cliente da barbearia] -->|link público| Pagina[Página de agendamento · React + Vite]
  Painel -->|supabase-js + JWT| SB[(Supabase · Postgres + Auth)]
  Pagina -->|supabase-js anônimo| SB
```

- Dois apps estáticos (Netlify), um banco. Sem servidor próprio: as regras de negócio que precisam ser confiáveis ficam em **funções do Postgres** (`security definer`).
- Multi-barbearia em **esquema compartilhado**: toda linha tem `barbershop_id`; o isolamento é garantido por **Row Level Security**, não pelo front.

## Decisões

| Decisão | Motivo | Quando revisar |
|---|---|---|
| Esquema compartilhado + RLS | Barato, simples de migrar, adequado para centenas de barbearias | Se um cliente exigir banco isolado |
| Regras de agendamento em funções SQL | Preço, duração e horário livre calculados no servidor; o navegador não decide nada que importe | Se surgir lógica pesada (ex.: pagamentos) → Edge Functions |
| Restrição `exclude using gist` por barbeiro | Impede dois atendimentos sobrepostos mesmo com cliques simultâneos | — |
| Dinheiro em centavos (`int`) | Sem erro de arredondamento | — |
| Fuso da barbearia (`America/Sao_Paulo`) | Horários corretos mesmo se o celular estiver em outro fuso | — |
| "Meus horários" por comprovante salvo no aparelho | Cliente não precisa criar conta; o comprovante (UUID) é impossível de adivinhar | Quando houver login por WhatsApp |

## Dados

`barbershops` → `memberships` (dono/equipe) · `barbers` · `services` · `business_hours` · `time_blocks` · `customers` · `appointments` → `appointment_services` (guarda nome e preço do serviço no momento do agendamento).

Chaves estrangeiras compostas `(id, barbershop_id)` impedem que um agendamento aponte para barbeiro, cliente ou serviço de outra barbearia.

## Segurança

| Quem | Pode | Não pode |
|---|---|---|
| Visitante (link) | Ler barbearia publicada, serviços e barbeiros ativos, horários; ver horários livres; agendar; ver/cancelar o próprio agendamento pelo comprovante | Ler clientes, agendamentos ou qualquer dado de outra pessoa; escolher preço |
| Dono / equipe | Tudo da própria barbearia; mudar status e observações de agendamentos | Ver ou alterar outra barbearia; alterar preço ou horário de um agendamento já criado |

Limite anti-abuso: no máximo 3 agendamentos futuros por telefone em cada barbearia.

### Testes executados

`supabase/tests/10_isolamento_e_agendamento.sql` roda num Postgres local (com `00_stub_supabase_local.sql`) e uma versão equivalente foi executada no projeto real dentro de uma transação desfeita no final. Resultados:

- Barbearia B não lê, não cria e não altera barbeiros, serviços, clientes, agendamentos nem dados da barbearia A ✔
- Visitante não lê `appointments` nem `customers` e não insere agendamentos direto na tabela ✔
- Horário ocupado não aparece e não pode ser agendado; "sem preferência" vai para o barbeiro livre ✔
- Serviço de outra barbearia e horário fora do expediente são recusados ✔
- Link duplicado é recusado ✔
- Equipe não consegue alterar o valor de um agendamento ✔
- Cancelamento pelo comprovante funciona e comprovante inventado não cancela nada ✔

## Próximos passos (ordem sugerida)

1. **Publicar** os dois apps no Netlify e configurar *Site URL* no Supabase.
2. **Lembretes no WhatsApp** (24h e 1h antes) — reduz faltas; exige API oficial do WhatsApp ou o n8n.
3. **Financeiro**: caixa do dia, entradas por forma de pagamento, despesas.
4. **Comissões** por barbeiro e acesso individual do barbeiro (papel `staff` já existe no banco).
5. **Assinatura do SaaS** (R$ 89,90/mês) com período de teste e bloqueio automático por inadimplência.
6. Estoque e clube de assinatura dos clientes.

## Antes de ir para produção

- Ativar backup diário (plano pago do Supabase) e testar uma restauração.
- Proteção contra senhas vazadas e limite de tentativas no Auth do Supabase.
- Termos de uso e política de privacidade (o sistema guarda nome e WhatsApp de clientes).
