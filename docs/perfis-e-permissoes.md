# Perfis e permissões do painel

Este documento define a primeira matriz de acesso para os funcionários da Monteiro Locações. O perfil pertence ao usuário individual; duas ou mais pessoas podem compartilhar o mesmo perfil.

## Perfis

| Área ou ação | Atendente | Financeiro | Gerente operacional | Motorista/ajudante | ADM |
| --- | --- | --- | --- | --- | --- |
| Visão geral | Importação | Financeiro | Reservas | Tarefas atribuídas (a implementar) | Completa |
| Clientes | Criar e editar | Consultar | Consultar | Dados atribuídos | Completo |
| Orçamentos | Criar e editar | Consultar | Consultar | — | Completo |
| Reservas | Criar e editar | Consultar; sem alterar operação | Consultar e atualizar campos operacionais | Sem acesso até existir módulo de atribuição | Completo |
| Importar e revisar mensagens | Sim | — | Consultar | — | Sim |
| Planejar rotas e equipes | — | Consultar andamento | Próxima etapa: módulo de rotas | Sem acesso até existir módulo de atribuição | Completo |
| Confirmar entrega/retirada | — | Consultar andamento | Campos operacionais da reserva | Próxima etapa: tarefas atribuídas | Sim |
| Estoque e manutenção | Consultar disponibilidade | — | Consultar e atualizar operação | Consultar itens atribuídos | Completo |
| Financeiro, recebimentos e pagamentos | Consultar situação resumida da própria reserva | Completo | Sem valores financeiros | — | Completo |
| Contratos e recibos | Consultar conforme atendimento | Gerenciar | Consultar conforme operação | — | Completo |
| Criar/bloquear usuários e atribuir perfil | — | — | — | — | Sim |

## Fluxos de trabalho

1. O atendente registra a reserva e as necessidades de almoço e combustível da equipe.
2. O gerente operacional valida equipe e veículo, organiza materiais e planeja a rota.
3. O financeiro processa os repasses, registra pagamentos e acompanha a entrega para cobrar o cliente.
4. Motoristas e ajudantes consultam somente as tarefas atribuídas e atualizam execução e ocorrências.
5. O ADM acompanha todas as áreas e administra contas e perfis.

O financeiro acompanha a entrega para cobrar, mas não confirma nem altera o andamento operacional. O gerente planeja; a equipe de entrega confirma a execução.

## Regras técnicas

- Não haverá cadastro público. O ADM cria cada conta e atribui um perfil.
- A interface esconde ações que o perfil não pode executar, mas a autorização também precisa ser aplicada na API e no RLS do banco.
- O acesso de motoristas depende de existir atribuição de rota/tarefa a uma equipe ou usuário. O sistema atual ainda não possui esse módulo.
- Ações financeiras e operacionais devem ter permissões distintas, mesmo quando aparecem na mesma tela.
- Alterações de perfil, pagamentos e mudanças de rota devem registrar autor e horário.

## Implementação no projeto

- A migração `20261229090000_staff_roles_and_permissions.sql` adiciona os perfis, permissões RLS e a proteção de campos operacionais.
- A função `manage-staff` valida a sessão e exige um ADM ativo antes de listar, criar, alterar ou bloquear contas.
- A rota `/admin/usuarios` permite ao ADM criar acessos e manter os perfis da equipe.
- Rotas e navegação são filtradas conforme o perfil. As políticas do banco continuam sendo a barreira real para operações diretas.
- Motorista/ajudante já tem um perfil próprio, mas recebe uma tela informativa até existir atribuição de tarefas/rotas. O ADM não deve atribuir esse perfil para uso operacional até essa tela ser construída.
- A função precisa ser publicada como Supabase Edge Function. O segredo `SUPABASE_SERVICE_ROLE_KEY` permanece somente no ambiente gerenciado pelo Supabase.
- Se o ambiente estiver usando `VITE_ADMIN_API_URL`, a gestão de usuário precisa de um endpoint equivalente nesse backend; a função Supabase não é chamada com a sessão desse modo.

## Publicação

1. Aplicar a migração pelo fluxo de banco do projeto (`supabase db push` no projeto Supabase vinculado).
2. Publicar a função com `supabase functions deploy manage-staff --project-ref <referência-do-projeto>`.
3. A função usa as variáveis gerenciadas pelo Supabase; não copie a chave `service_role` para o `.env` do Vite.
4. Depois da publicação, acessar `/admin/usuarios` com uma conta ADM ativa para criar os logins.
