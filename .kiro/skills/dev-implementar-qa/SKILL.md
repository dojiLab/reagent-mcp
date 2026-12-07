---
name: dev-implementar-qa
description: Implementa ou altera testes funcionais de API e E2E do projeto reagent-mcp a partir de cenários BDD, critérios de aceite ou comportamento descrito, com revisão adversarial ao final. Use sempre que o usuário pedir para criar, automatizar, completar ou corrigir testes funcionais, de API, E2E, BDD ou de regressão — a partir de IB/HF, fatia, spec Kiro, ticket ou de um pedido livre em linguagem natural. Não use para testes unitários de BE/FE (fazem parte de dev-implementar-be/fe) nem para perguntas sem alteração de código.
metadata:
  version: "1.11.0"
  keywords: "qa, testes, teste funcional, e2e, api, bdd, cenario, automatizar, regressao, tarefa, desenvolvimento"
---

# Dev Implementar QA — reagent-mcp

## Objetivo

Implementar testes funcionais de API e E2E com as ferramentas e convenções do projeto e entregar
o resultado já revisado de forma adversarial.

A tarefa pode vir de qualquer fonte — artefatos SDD de um IB (`QA/requirements.md` + `QA/design.md`
+ `QA/tasks.md` + `HF-[ib].md`), pacote de fatia (cenários `.feature`), spec Kiro, ticket ou um
pedido livre do usuário. O Passo 0 identifica a fonte e define os **cenários de referência**.

> Steering sempre ativo: **`reagent-mcp-context.md`** — perfis, permissões e domínios.
> Ferramentas de teste do projeto: **{{a definir}} (nenhuma ferramenta configurada)**. Best practices: skill ECC **tdd-workflow**.

---

## Modo de Execução

Esta skill opera em dois modos:

### Modo manual (padrão)
Acionada pelo dev — por nome ou por linguagem natural ("automatiza os cenários de…", "cria os
testes de API de…"). A skill apresenta plano, aguarda "ok", implementa, atualiza o progresso e
encerra com a revisão adversarial (Passo 7).

### Modo orquestrado (sob `dev-executar-lote`)
Invocada pelo `jandaia-orquestrador` via delegate. Diferenças:
- **NÃO marca `tasks.md`** — só o orquestrador marca, após veredito `APROVADO` do judge.
- **NÃO aguarda confirmação** — executa direto (autonomia total).
- **NÃO executa o Passo 7** — a revisão é feita pelo agente revisor, acionado pelo orquestrador.
- **Se retry:** recebe lista de gaps da camada QA (produzida pelo judge) como insumo adicional.
  Corrigir **apenas** os itens listados nos gaps — não reimplementar o que já funciona.

> Detectar modo: se o contexto contém `ORCHESTRATED=true` ou se foi invocado via delegate
> por `jandaia-orquestrador`, operar em modo orquestrado.

---

## Passo 0 — Identificar a fonte do trabalho e o progresso

Descobrir de onde vem a tarefa **sem perguntar o que dá para inferir** (mensagem do usuário,
arquivos citados, branch atual, pastas do repositório):

| Fonte | Como reconhecer | Cenários de referência | Progresso |
|---|---|---|---|
| IB / spec SDD | número de IB ou `reagent-mcp-docs/specs/**/QA/tasks.md` | cenários BDD do `HF-[ib].md` | `QA/tasks.md` |
| Fatia | id de fatia ou `planejamento-por-fatias/**/pacotes/<fatia>.md` | `.feature` / cenários do pacote | checklist do pacote |
| Spec Kiro | `.kiro/specs/<feature>/` | critérios de aceite da spec | `tasks.md` da spec |
| Ticket / issue | link, número ou texto colado | critérios de aceite do ticket | mini-plano (Passo 1) |
| Pedido livre | só a descrição na conversa | cenários propostos e confirmados no Passo 1 | mini-plano (Passo 1) |

Regras:
- Fonte ambígua (ex.: IB citado mas pasta não encontrada) → pedir só o caminho, uma vez.
  Se o usuário não tiver o artefato, seguir como **pedido livre** — nunca bloquear por falta de spec.
- Pedido livre **não** exige criar `tasks.md`: os cenários aprovados no Passo 1 são o critério de
  pronto e são o que a revisão (Passo 7) usa.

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

Se `.jandaia/aprendizado/checklists/dev-implementar-qa.md` existir, ler os itens ainda não
promovidos e considerá-los ao planejar. Se o arquivo não existir, pular sem alertar o dev.

> Mecanismo completo: `#[[file:.jandaia/fluxos/fluxo-aprendizado-continuo.md]]`

---

## Passo 1 — Ler a Fonte e Restatar o Plano

Ler os artefatos da fonte identificada no Passo 0 (no IB: `requirements.md` com cenários,
`design.md` com endpoints e fluxos, `HF-[ib].md` com os cenários BDD = fonte de verdade, `tasks.md`
com o checklist). Em **ticket** ou **pedido livre**, levantar endpoints/telas no código e propor
os cenários a cobrir. Apresentar plano e **aguardar "ok"**:

```
📋 PLANO DE TESTES — QA: [Resumo]
Fonte          : [IB nnn | fatia X | spec Kiro Y | ticket Z | pedido livre]
API (funcional): [endpoints × cenários]
E2E            : [telas × cenários]
Massa de dados : usuário com permissão / sem permissão / [entidades de teste]
Confirma? ("ok" para iniciar)
```

---

## Passo 2 — Pattern Grounding (obrigatório)

Procurar testes existentes (API/E2E) no projeto e replicar estrutura e convenções
(organização de pastas, fixtures de autenticação, Page Object Model se aplicável).
Best practices: skill ECC **tdd-workflow**.

---

## Passo 3 — Testes de API (funcional)

Para cada endpoint protegido, cobrir no mínimo:

| Operação | Cenários mínimos |
|----------|-----------------|
| Consulta | sucesso, sem permissão, não encontrado |
| Criação | sucesso, validação (dados inválidos), sem permissão |
| Alteração | sucesso, não encontrado, validação, sem permissão |
| Exclusão | sucesso, não encontrado, sem permissão |

**Nunca hardcodar tokens** — usar variáveis de ambiente. Usar a ferramenta de API do projeto
({{a definir}} (nenhuma ferramenta configurada)).

---

## Passo 4 — Testes E2E

Cobrir, a partir dos cenários de referência (BDD do HF, `.feature` da fatia ou cenários aprovados
no Passo 1): **fluxo principal**, **validação de formulário** e
**acesso negado**. Usar seletores estáveis (ex.: `data-testid`), nunca seletores frágeis por classe/texto.
Evitar esperas fixas — usar esperas por estado/resposta.

---

## Passo 5 — Atualizar Progresso

> **Modo orquestrado:** pular este passo — o orquestrador marca `tasks.md` após aprovação do judge.

**Modo manual:** Após cada bloco implementado (testes de API, testes E2E), **atualizar o arquivo de
progresso** identificado no Passo 0 (`QA/tasks.md`, checklist do pacote ou da spec) marcando os
itens concluídos (`- [ ]` → `- [x]`). Em ticket/pedido livre, acompanhar pelo plano na conversa.

Se a implementação for interrompida antes de concluir tudo, salvar o estado parcial com os itens
já marcados — na próxima sessão o **Passo 0** retoma de onde parou.

---

## Passo 6 — Regressão e Validação Final

- [ ] Testes de API passam (status corretos em sucesso e erro)
- [ ] Testes E2E passam
- [ ] Regressão dos módulos/fluxos adjacentes sem quebras
- [ ] Relatório de execução anexado ao PR
- [ ] Todos os cenários de referência cobertos (e marcados `[x]`, se houver arquivo de progresso)

---

## Passo 7 — Revisão Adversarial (padrão, opcional)

> **Modo orquestrado:** pular — o orquestrador aciona o agente revisor.

Ao concluir o Passo 6, executar a skill **`dev-revisar-implementacao`** sobre o que acabou de ser
feito, **na mesma sessão**, sem pedir nova confirmação:

1. Anunciar: `🔎 Iniciando revisão adversarial (dev-revisar-implementacao) — diga "sem revisão" para pular.`
2. **Trocar de papel:** a partir daqui você é o revisor. Reler **somente** o diff (`git diff HEAD`,
   ou a branch) e os cenários de referência — ignorar o raciocínio e as justificativas da
   implementação. Procurar ativamente cenário faltando, asserção fraca ou teste que passa sem testar.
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
✅ QA concluído — [resumo]
Fonte    : [...]
Testes   : [API x/y · E2E x/y passando]
Revisão  : [APROVADO em N rodada(s) | REVISAR — gaps pendentes: ... | dispensada pelo usuário]
```

---

## Handoff — Entrada e Saída desta skill

### Entrada (insumo esperado)

Qualquer uma das fontes do Passo 0. Quando a fonte é um IB:

| Insumo | Localização | Conteúdo utilizado |
|--------|-------------|--------------------|
| `requirements.md` | `reagent-mcp-docs/specs/feat/[dm]/[ib]/QA/requirements.md` | Cenários BDD, critérios de aceite |
| `design.md` | `reagent-mcp-docs/specs/feat/[dm]/[ib]/QA/design.md` | Endpoints, fluxos, massa de dados |
| `tasks.md` | `reagent-mcp-docs/specs/feat/[dm]/[ib]/QA/tasks.md` | Checklist acionável |
| `HF-[ib].md` | `reagent-mcp-docs/specs/feat/[dm]/[ib]/HF-[ib].md` | Cenários BDD (fonte de verdade) |

Sem IB: `.feature`/pacote da fatia, spec Kiro, ticket ou a descrição do usuário — a falta de spec
nunca bloqueia a skill; os cenários aprovados no Passo 1 assumem o papel do HF.

### Saída (resultado)

| Artefato | Descrição |
|----------|-----------|
| Testes funcionais (API) | Cobertura de sucesso, validação, acesso negado |
| Testes E2E | Fluxo principal, validação, acesso negado |
| Progresso atualizado | Itens marcados `[x]` (modo manual, quando há arquivo de progresso) |
| Relatório de revisão | Veredito da revisão adversarial (Passo 7) ou registro da dispensa |

**Posição na cadeia:** Última camada de implementação antes do judge.

**Próxima skill na cadeia:**
- Modo manual → `dev-revisar-implementacao`, na mesma sessão (Passo 7)
- Modo orquestrado → `dev-revisar-implementacao` via agente revisor (judge), acionado pelo orquestrador

---

## Regras Gerais

- Cada cenário de referência (BDD do HF, `.feature` da fatia ou cenário aprovado no Passo 1) deve
  ter um teste correspondente — não inventar cenários fora do que foi aprovado.
- Sempre cobrir **acesso negado** em endpoints protegidos.
- E2E é **funcional** — lógica de negócio é responsabilidade dos unitários do backend.
- Nunca hardcodar tokens/credenciais.
- Best practices de stack/ferramenta: deferir à skill ECC **tdd-workflow**.
- Falta de IB/spec nunca bloqueia: usar a fonte disponível e explicitar os cenários de referência.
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
   - Tipo: [QA]
   - Descrição: resumo em 1-2 frases dos testes executados (ex: "12/12 cenários passando — fluxo de cadastro coberto")
4. **Se não existir ou não houver TASK_ID no contexto:** pular silenciosamente — nenhum alerta ao usuário

Este passo é não-bloqueante: se falhar por qualquer motivo, encerrar normalmente sem erro.
