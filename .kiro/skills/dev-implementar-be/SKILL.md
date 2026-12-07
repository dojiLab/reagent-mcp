---
name: dev-implementar-be
description: Implementa ou altera código de backend do projeto reagent-mcp (endpoint, controller, service, entidade, repository, DTO, regra de negócio, migration, integração) seguindo os padrões de src/core, src/runtime ou src/server, com testes e revisão adversarial ao final. Use sempre que o usuário pedir para implementar, criar, alterar, ajustar, refatorar ou corrigir backend — a partir de IB/spec SDD, fatia, spec Kiro, ticket ou de um pedido livre em linguagem natural. Não use para perguntas sem alteração de código nem para mudanças triviais (typo, log, renomear variável).
metadata:
  version: "1.11.0"
  keywords: "backend, implementar, criar, alterar, refatorar, corrigir, endpoint, api, be, service, controller, repository, entidade, migration, regra, tarefa, desenvolvimento"
---

# Dev Implementar BE — reagent-mcp

## Objetivo

Implementar ou alterar código de backend com as boas práticas do projeto (pattern grounding,
ECC, testes, autorização) e entregar o resultado já revisado de forma adversarial.

A tarefa pode vir de qualquer fonte — artefatos SDD de um IB (`backend/requirements.md` +
`design.md` + `tasks.md`), pacote de fatia, spec Kiro, ticket ou um pedido livre do usuário.
O Passo 0 identifica a fonte e define o **critério de pronto** usado até a revisão.

> Steering sempre ativo: **`reagent-mcp-context.md`** — referência de arquitetura, pacotes e padrões.
> Padrões de código de stack: skill ECC **coding-standards** (fonte de best-practice).

---

## Modo de Execução

Esta skill opera em dois modos:

### Modo manual (padrão)
Acionada pelo dev — por nome ou por linguagem natural ("cria o endpoint de…", "ajusta a regra
de…"). A skill apresenta plano, aguarda "ok", implementa, atualiza o progresso e encerra com a
revisão adversarial (Passo 7).

### Modo orquestrado (sob `dev-executar-lote`)
Invocada pelo `jandaia-orquestrador` via delegate. Diferenças:
- **NÃO marca `tasks.md`** — só o orquestrador marca, após veredito `APROVADO` do judge.
- **NÃO aguarda confirmação** — executa direto (autonomia total).
- **NÃO executa o Passo 7** — a revisão é feita pelo agente revisor, acionado pelo orquestrador.
- **Se retry:** recebe lista de gaps da camada BE (produzida pelo judge) como insumo adicional.
  Corrigir **apenas** os itens listados nos gaps — não reimplementar o que já funciona.

> Detectar modo: se o contexto contém `ORCHESTRATED=true` ou se foi invocado via delegate
> por `jandaia-orquestrador`, operar em modo orquestrado.

---

## Passo 0 — Identificar a fonte do trabalho e o progresso

Descobrir de onde vem a tarefa **sem perguntar o que dá para inferir** (mensagem do usuário,
arquivos citados, branch atual, pastas do repositório):

| Fonte | Como reconhecer | Critério de pronto | Progresso |
|---|---|---|---|
| IB / spec SDD | número de IB ou `reagent-mcp-docs/specs/**/backend/tasks.md` | `requirements.md` + `tasks.md` | `backend/tasks.md` |
| Fatia | id de fatia ou `planejamento-por-fatias/**/pacotes/<fatia>.md` | cenários e regras do pacote | checklist do pacote |
| Spec Kiro | `.kiro/specs/<feature>/` | `requirements.md` + `tasks.md` da spec | `tasks.md` da spec |
| Ticket / issue | link, número ou texto colado | critérios de aceite do ticket | mini-plano (Passo 1) |
| Pedido livre | só a descrição na conversa | mini-plano com critérios inferidos e confirmados | mini-plano (Passo 1) |

Regras:
- Fonte ambígua (ex.: IB citado mas pasta não encontrada) → pedir só o caminho, uma vez.
  Se o usuário não tiver o artefato, seguir como **pedido livre** — nunca bloquear por falta de spec.
- Pedido livre **não** exige criar `tasks.md`: o mini-plano aprovado no Passo 1 é o critério de
  pronto e é o que a revisão (Passo 7) usa.

Quando houver arquivo de progresso:
- **Nenhum item marcado** → implementação nova, seguir do Passo 0.5.
- **Itens parcialmente marcados** → retomada:
  ```
  ▶ Retomando implementação — progresso encontrado em [arquivo]:
    ✅ Concluídos : [lista dos itens marcados]
    ⏳ Pendentes  : [lista dos itens não marcados]
  Continuar a partir de "[primeiro item pendente]"? ("ok" para continuar)
  ```
- **Todos marcados** → task já concluída. Informar e encerrar (não reimplementar); oferecer a revisão.

---

## Passo 0.5 — Consultar Checklist Pré-voo (se existir)

Se `.jandaia/aprendizado/checklists/dev-implementar-be.md` existir, ler os itens ainda não
promovidos e considerá-los ao planejar — são achados de retrabalho recorrente ainda não
elevados a regra do template. Se o arquivo não existir (projeto novo ou sem histórico),
pular este passo sem alertar o dev.

> Mecanismo completo: `#[[file:.jandaia/fluxos/fluxo-aprendizado-continuo.md]]`

---

## Passo 1 — Ler a Fonte e Restatar o Plano

Ler os artefatos da fonte identificada no Passo 0 (no IB: `requirements.md` com escopo e critérios,
`design.md` com componentes/endpoints/modelo de dados/padrões, `tasks.md` com o checklist).
Em **ticket** ou **pedido livre**, levantar no código o que for necessário para montar o plano
e explicitar os critérios de pronto inferidos. Apresentar plano e **aguardar "ok"**:

```
📋 PLANO — backend: [Resumo]
Fonte         : [IB nnn | fatia X | spec Kiro Y | ticket Z | pedido livre]
Módulo/pacote : src.[modulo]
Entidades     : [lista]   Endpoints: [MÉTODO] /[recurso]
Autorização   : Modo estrito e allowlists — [permissão]
Padrões       : [referências reais — do design.md ou encontradas no código]
Pronto quando : [critérios de aceite — da fonte ou inferidos]
Complexidade  : [Baixa/Média/Alta]   Riscos: [...]
Confirma? ("ok" para iniciar)
```

Tarefa pequena (uma alteração localizada) → plano em 2–3 linhas, mesmo formato resumido.

---

## Passo 2 — Pattern Grounding (obrigatório)

Antes de criar qualquer arquivo, procurar no código **um exemplo similar real** (entidade, service,
controller, repository, mapper) e replicar suas convenções. **Nunca inventar um padrão** — se não
houver similar, perguntar ao analista. Os padrões de stack detalhados estão na skill ECC
**coding-standards** e no steering `reagent-mcp-context.md`.

---

## Passo 2.5 — Validar modelo contra banco real (quando MCP banco disponível)

> Executar somente se o MCP server de banco estiver configurado (`não se aplica`).
> Se não estiver configurado, pular para o Passo 3.

Antes de implementar as entidades:
1. Consultar `schema_definitions` das tabelas envolvidas (do `design.md` ou do plano)
2. Comparar colunas do banco com os campos propostos na entity
3. Se houver **divergência** (coluna prevista que não existe no banco):
   - Verificar se existe `banco/tasks.md` na fonte (task banco já gerada)
   - Se sim: alertar que a entity depende da DDL ser aplicada pelo AD
   - Se não: alertar o dev da divergência antes de prosseguir

```
⚠️ Divergência schema × design:
  - Coluna [XX] no design.md não existe na tabela [YY] do banco
  - [task banco existe: aguardar aplicação pelo AD]
  - [task banco não existe: confirmar com analista se precisa de DDL]
```

Se o schema bate com o design.md → prosseguir normalmente.

---

## Passo 3 — Implementar (ordem fixa)

1. Modelo de dados (entidade + migration, se houver)
2. Repository
3. DTOs (Request/Response)
4. Mapper (se o projeto usar)
5. Service (regra de negócio)
6. Controller (endpoints + autorização Modo estrito e allowlists)
7. Testes (unitário do service + integração do controller)

Seguir, para cada item, os padrões reais do projeto (pattern grounding) e as best practices da skill
ECC **coding-standards**. Respeitar o src/core, src/runtime ou src/server (ex.: comunicação entre módulos por eventos,
camadas, transações no service).

---

## Passo 4 — Testes

Cobrir: fluxo de sucesso, regra de negócio/validação, e **acesso negado** (autorização).
Cobertura mínima alvo: **80%** nas classes de serviço. Executar:

```
npm run typecheck
```

Todos os testes devem passar antes do PR.

---

## Passo 5 — Atualizar Progresso

> **Modo orquestrado:** pular este passo — o orquestrador marca `tasks.md` após aprovação do judge.

**Modo manual:** Após cada bloco implementado (entidade, service, controller, testes), **atualizar o
arquivo de progresso** identificado no Passo 0 (`backend/tasks.md`, checklist do pacote ou da spec)
marcando os itens concluídos (`- [ ]` → `- [x]`). Em ticket/pedido livre, acompanhar pelo
mini-plano na conversa.

Se a implementação for interrompida antes de concluir tudo, salvar o estado parcial com os itens
já marcados — na próxima sessão o **Passo 0** retoma de onde parou.

---

## Passo 6 — Validação Final

- [ ] `npm run typecheck` passa sem erros
- [ ] Sem `TODO`/`FIXME`/log de debug deixados
- [ ] Todos os itens do critério de pronto atendidos (e marcados `[x]`, se houver arquivo de progresso)
- [ ] Scripts de migração incluídos no PR (se houver)

---

## Passo 7 — Revisão Adversarial (padrão, opcional)

> **Modo orquestrado:** pular — o orquestrador aciona o agente revisor.

Ao concluir o Passo 6, executar a skill **`dev-revisar-implementacao`** sobre o que acabou de ser
feito, **na mesma sessão**, sem pedir nova confirmação:

1. Anunciar: `🔎 Iniciando revisão adversarial (dev-revisar-implementacao) — diga "sem revisão" para pular.`
2. **Trocar de papel:** a partir daqui você é o revisor. Reler **somente** o diff (`git diff HEAD`,
   ou a branch) e o critério de pronto da fonte — ignorar o raciocínio e as justificativas da
   implementação. Procurar ativamente o que está errado, não confirmar o que está certo.
3. Seguir a rubrica da skill de revisão no nível proporcional à tarefa (essencial ou completa).
4. Veredito:
   - `APROVADO` → encerrar com o resumo.
   - `REVISAR` → voltar ao papel de implementador, corrigir **apenas os gaps** apontados e revisar
     de novo. Limite: **2** rodadas; esgotado o limite, apresentar os gaps
     restantes ao usuário e parar.

**Dispensa:** se o usuário disser "sem revisão" / "pula a revisão" (antes ou durante), não revisar
e registrar no resumo final: `⚠️ Revisão adversarial dispensada pelo usuário.`

Resumo final (sempre):
```
✅ Backend concluído — [resumo]
Fonte    : [...]
Testes   : npm run typecheck [passou/falhou]
Revisão  : [APROVADO em N rodada(s) | REVISAR — gaps pendentes: ... | dispensada pelo usuário]
```

---

## Handoff — Entrada e Saída desta skill

### Entrada (insumo esperado)

Qualquer uma das fontes do Passo 0. Quando a fonte é um IB, os artefatos SDD gerados por
`sdd-especificar-tarefas`:

| Insumo | Localização | Conteúdo utilizado |
|--------|-------------|--------------------|
| `requirements.md` | `reagent-mcp-docs/specs/feat/[dm]/[ib]/backend/requirements.md` | Escopo, user stories, regras de negócio, critérios de aceite |
| `design.md` | `reagent-mcp-docs/specs/feat/[dm]/[ib]/backend/design.md` | Arquitetura, endpoints, modelo de dados, padrões (pattern grounding) |
| `tasks.md` | `reagent-mcp-docs/specs/feat/[dm]/[ib]/backend/tasks.md` | Checklist acionável com estimativa em SP |

Sem IB: pacote da fatia, spec Kiro, ticket ou a descrição do usuário — a falta de spec nunca
bloqueia a skill; o mini-plano do Passo 1 assume o papel do `tasks.md`.

### Saída (resultado da implementação)

| Artefato | Descrição |
|----------|-----------|
| Código-fonte | Entidades, repositories, services, controllers, DTOs, mappers, testes |
| Progresso atualizado | Itens do critério de pronto marcados `[x]` (quando há arquivo de progresso) |
| Relatório de revisão | Veredito da revisão adversarial (Passo 7) ou registro da dispensa |
| PR pronto | Código testado e validado com `npm run typecheck` |

**Posição na cadeia:** Penúltima etapa antes da publicação no ALM. Após implementação e merge,
os artefatos de spec (HF/EL/REG) podem ser publicados via `alm-publicar-rm`.

**Próxima skill na cadeia:**
- Modo manual → `dev-revisar-implementacao`, na mesma sessão (Passo 7)
- Modo orquestrado → `dev-revisar-implementacao` via agente revisor (judge), acionado pelo orquestrador

---

## Regras Gerais

- Injeção por construtor (não por campo).
- Transações no service, nunca no controller.
- Nunca retornar entidades de persistência direto nos controllers — usar DTOs.
- Respeitar src/core, src/runtime ou src/server e Modo estrito e allowlists em cada endpoint.
- Seguir nomenclatura do steering `reagent-mcp-context.md` — **nunca inventar nomes**.
- Best practices de stack: deferir à skill ECC **coding-standards**.
- Falta de IB/spec nunca bloqueia: usar a fonte disponível e explicitar os critérios de pronto.
- Encerrar com a revisão adversarial (Passo 7), salvo dispensa explícita do usuário.
- Se esta skill falhar durante a execução, informar ao usuário qual etapa falhou e preservar todos os artefatos já gerados por etapas anteriores da cadeia.

---

## Passo Final — Registrar Progresso no Task Board (opcional)

> Pular este passo em modo orquestrado (`ORCHESTRATED=true`) ou se a skill `board-atualizar-task` não estiver instalada no docs repo.

Se um `TASK_ID` foi identificado no contexto da invocação (ex: o usuário disse "implemente a TASK-007"):

1. Extrair o ID: buscar padrão `TASK-\d+` na mensagem do usuário ou no contexto atual
2. Verificar se `reagent-mcp-docs/tasks/TASK-NNN.md` existe no docs repo
3. **Se existir:** invocar a skill `board-atualizar-task` com:
   - TASK_ID: ID encontrado
   - Tipo: [BE]
   - Descrição: resumo em 1-2 frases do que foi implementado, orientado a negócio (sem nomes de classes, pacotes ou métodos)
4. **Se não existir ou não houver TASK_ID no contexto:** pular silenciosamente — nenhum alerta ao usuário

Este passo é não-bloqueante: se falhar por qualquer motivo, encerrar normalmente sem erro.
