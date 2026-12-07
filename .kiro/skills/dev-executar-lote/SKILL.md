---
name: dev-executar-lote
description: Orquestra a implementação de múltiplos IBs com grafo de dependências, worktrees isoladas, revisão adversarial e circuit breaker. Ponto de entrada para execução em lote. Projeto reagent-mcp.
metadata:
  version: "1.3.4"
  keywords: "lote, orquestrar, loop, batch, implementar, multiplos, ibs, demanda, automatizar"
---

# Dev Executar Lote — reagent-mcp

## Objetivo

Orquestrar a implementação de múltiplos IBs já especificados, executando o grafo
(banco → BE ‖ FE → QA → judge) para cada IB com retry e circuit breaker.

> Grafo e políticas: `#[[file:.jandaia/fluxos/fluxo-lote.md]]`
> Rubrica do judge: `#[[file:.jandaia/fluxos/fluxo-revisao-adversarial.md]]`
> Steering: **`reagent-mcp-context.md`**

---

## Ponto de Entrada

```
"Implemente os IBs pendentes da demanda 4521"
"Execute o lote dos IBs 633739, 633740, 633741"
"Retome o lote da demanda 4521"
```

---

## Passo 0 — Verificar Lote Existente

Verificar se existe log de lote em `reagent-mcp-docs/specs/lotes/`:

- **Existe com IBs não concluídos** → modo retomada:
  ```
  ▶ Retomando lote — Demanda [DM]
    ✅ Concluídos    : [lista]
    🛑 Bloqueados    : [lista]
    ⏳ Aguardando AD : [lista]
    ⏭️  Pendentes     : [lista]
  Continuar? ("ok" para retomar)
  ```

- **Não existe** → lote novo, seguir do Passo 1.

---

## Passo 1 — Identificar IBs e Validar Specs

1. Receber lista de IBs (números ou referência à demanda)
2. Para cada IB, verificar que existem artefatos SDD:
   - `reagent-mcp-docs/specs/feat/[dm]/[ib]/backend/tasks.md` (ou `fix/[ib]/`)
   - `reagent-mcp-docs/specs/feat/[dm]/[ib]/frontend/tasks.md` (se aplicável)
   - `reagent-mcp-docs/specs/feat/[dm]/[ib]/QA/tasks.md`
3. Se algum IB não tiver spec → alertar e excluir do lote

Apresentar plano:

```
📋 LOTE — Demanda [DM]

IBs a executar: [N]
  - IB [N]: [título] — BE + FE + QA [+ banco]
  - IB [N]: [título] — BE + QA (sem FE)
  - ...

Configuração:
  Branch base       : main
  Paralelismo BE/FE : false
  Max retries       : 2
  Log               : reagent-mcp-docs/specs/lotes/

Confirma? ("ok" para iniciar)
```

---

## Passo 2 — Criar Worktrees

Para cada IB no lote:

```bash
# Branch nova:
git worktree add ../<repo>-ib<N> -b feature/ib<N> main

# Retomada (branch já existe):
git worktree add ../<repo>-ib<N> feature/ib<N>
```

Registrar no log: IB, branch, worktree path, estado `PENDENTE`.

---

## Passo 3 — Loop Principal

Para cada IB com estado `PENDENTE` ou `EM_PROGRESSO`:

### 3.1 — Gate de Banco

Se existe `banco/tasks.md` com itens pendentes:
- Marcar IB como `AGUARDANDO_AD`
- Registrar no log
- **Pular para o próximo IB**

### 3.2 — Implementação BE

Delegar ao agente `jandaia-implementador-be`:
- `cwd` = worktree do IB
- Insumo: `backend/requirements.md` + `backend/design.md` + `backend/tasks.md`
- Se é retry: incluir lista de gaps da camada BE

Aguardar conclusão. Registrar `BE = ✅` no log.

### 3.3 — Implementação FE

Se o IB tem camada frontend:

- Se `false` = true → executar em paralelo com BE (via `delegate`)
- Se false → executar após BE

Delegar ao agente `jandaia-implementador-fe`:
- `cwd` = worktree do IB (ou worktree do repo UI se repos distintos)
- Insumo: `frontend/requirements.md` + `frontend/design.md` + `frontend/tasks.md`
- Se é retry: incluir lista de gaps da camada FE

Registrar `FE = ✅` no log.

### 3.4 — Implementação QA

Aguardar BE + FE concluídos. Delegar ao agente `jandaia-implementador-qa`:
- `cwd` = worktree do IB
- Insumo: `QA/requirements.md` + `QA/design.md` + `QA/tasks.md`
- Se é retry: incluir lista de gaps da camada QA

Registrar `QA = ✅` no log.

### 3.5 — Revisão (Judge)

Delegar ao agente `jandaia-revisor`:
- Diff: `git diff main...feature/ib<N>`
- Artefatos de spec do IB
- **Não passar** raciocínio dos implementadores

Aguardar relatório. Parsear última linha para veredito.

### 3.6 — Decisão

| Veredito | Ação |
|---|---|
| `APROVADO` | Marcar IB como `CONCLUIDO`, registrar no log, avançar |
| `REVISAR` (retries < 2) | Incrementar retry, extrair gaps por camada, voltar a 3.2/3.3/3.4 apenas para camadas culpadas |
| `REVISAR` (retries >= 2) | Marcar IB como `BLOQUEADO`, registrar histórico, avançar |

---

## Passo 4 — Atualizar tasks.md (somente após APROVADO)

**Somente o orquestrador** marca `tasks.md` como concluído — os implementadores NÃO marcam
quando executando sob orquestração.

Após `APROVADO`:
- Marcar todos os itens de `backend/tasks.md`, `frontend/tasks.md`, `QA/tasks.md` como `[x]`
- Commit na branch `feature/ib<N>`:
  ```bash
  git add -A && git commit -m "feat(ib<N>): implementação completa — aprovado pelo judge"
  ```

---

## Passo 5 — Encerramento

Após processar todos os IBs:

```
✅ Lote concluído — Demanda [DM]

| Estado | Qtd | IBs |
|--------|-----|-----|
| CONCLUÍDO | [N] | [lista] |
| BLOQUEADO | [N] | [lista] |
| AGUARDANDO_AD | [N] | [lista] |

Branches prontas para PR:
  - feature/ib[N] → ../<repo>-ib[N]
  - feature/ib[N] → ../<repo>-ib[N]

⚠️ IBs bloqueados (requerem intervenção):
  - IB [N]: [resumo do último veredito]

Próximos passos:
  1. Revisar branches aprovadas e criar PRs
  2. Analisar IBs bloqueados (ver histórico no log)
  3. Para IBs aguardando AD: informar quando DDL aplicada
```

---

## Handoff — Entrada e Saída desta skill

### Entrada (insumo esperado)

| Insumo | Origem | Conteúdo utilizado |
|---|---|---|
| Lista de IBs | Analista (números) ou referência a demanda | Quais IBs executar |
| Artefatos SDD por IB | `sdd-especificar-tarefas` | requirements + design + tasks por camada |
| Steering | `steering-gerar` | Contexto do projeto |
| Fluxo de lote | `.jandaia/fluxos/fluxo-lote.md` | Grafo, retry, formato do log |
| Fluxo de revisão | `.jandaia/fluxos/fluxo-revisao-adversarial.md` | Rubrica do judge |

### Saída (resultado)

| Artefato | Descrição |
|---|---|
| Código implementado | Em branches `feature/ib<N>` (worktrees isoladas) |
| Log do lote | `reagent-mcp-docs/specs/lotes/` — progresso + histórico de vereditos |
| `tasks.md` atualizados | Itens marcados `[x]` nos IBs aprovados |

**Posição na cadeia:**
- Após `sdd-especificar-tarefas` (specs prontas)
- Antes de PR/merge (decisão humana)

**Skills delegadas:**
- `dev-implementar-be` (via `jandaia-implementador-be`)
- `dev-implementar-fe` (via `jandaia-implementador-fe`)
- `dev-implementar-qa` (via `jandaia-implementador-qa`)
- `dev-revisar-implementacao` (via `jandaia-revisor`)

---

## Regras Gerais

- **NUNCA fazer merge nem push** — apenas criar branches e código local.
- **NUNCA marcar tasks.md antes de APROVADO** — só após veredito positivo do judge.
- **Circuit breaker obrigatório** — máx. 2 retries por IB.
- **Gate de banco não trava** — pular IB e continuar com os demais.
- **Log retomável** — persistir estado após cada etapa de cada IB.
- **Worktree por IB** — isolamento completo, branch `feature/ib<N>`.
- **Re-dispatch por camada** — no retry, apenas a camada culpada é re-executada.
- Se esta skill falhar, preservar o log do lote em `reagent-mcp-docs/specs/lotes/` para retomada.
