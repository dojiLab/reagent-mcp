---
name: dev-revisar-implementacao
description: Revisão adversarial de código do projeto reagent-mcp contra o critério de pronto (spec SDD/IB, fatia, spec Kiro, ticket ou plano combinado) e as convenções do steering. Emite veredito objetivo APROVADO/REVISAR com achados classificados pela rubrica A–L. Use quando o usuário pedir para revisar, fazer code review, conferir, validar ou checar uma implementação, branch, PR ou as alterações em andamento ("está bom?", "posso abrir o PR?"), e automaticamente ao final de dev-implementar-be/fe/qa. Não altera código.
metadata:
  version: "1.11.0"
  keywords: "revisar, revisao, code review, conferir, validar, checar, judge, qualidade, adversarial, veredito, codigo, spec, pr, branch"
---

# Dev Revisar Implementação — reagent-mcp

## Objetivo

Verificar de forma **independente** se uma implementação atende ao seu critério de pronto e às
convenções do projeto — seja ela de um IB, de uma fatia, de uma spec Kiro, de um ticket ou de um
pedido livre. O revisor trabalha com **diff + critério de pronto** — nunca com o raciocínio do
implementador.

> Rubrica completa: `#[[file:.jandaia/fluxos/fluxo-revisao-adversarial.md]]`
> Steering: **`reagent-mcp-context.md`**

---

## Modo de Invocação

### Uso isolado (manual)

```
"Revise a implementação do IB 633739"
"Revisa o código da branch feature/cadastro-servidor"
"Faz um code review do que eu alterei"
"Confere se a fatia F-03 está pronta"
"Está bom para abrir o PR?"
```

O revisor executa todos os passos abaixo e apresenta o relatório ao humano.

### Uso encadeado (ao final de `dev-implementar-be/fe/qa`)

Acionado pela própria skill de implementação, **na mesma sessão**, sem nova confirmação.
O agente troca de papel: daqui em diante só lê diff + critério de pronto e ignora o raciocínio
da implementação. O relatório registra `Revisão: mesma sessão` para deixar claro o nível de
isolamento. Com veredito `REVISAR`, a skill de implementação corrige os gaps e chama a revisão
de novo (até `2` rodadas). O usuário pode dispensar com "sem revisão".

### Uso orquestrado (dentro do lote)

Invocado automaticamente pelo `jandaia-orquestrador` após a etapa QA, via agente revisor
(contexto isolado, sem permissão de escrita).
O veredito é consumido pelo orquestrador para decidir: próximo IB ou retry.

---

## Passo 1 — Identificar Escopo, Critério de Pronto e Nível

Determinar **o que revisar** (diff):

1. **Branch informada:** `git diff main...<branch>`
2. **IB sem branch:** procurar `feature/ib<N>`; se não existir, usar o working tree
3. **Nada informado / encadeado:** working tree (`git diff HEAD` + arquivos não rastreados)
4. **PR:** usar a branch do PR contra a base

Determinar **contra o que revisar** (critério de pronto), sem perguntar o que dá para inferir:

| Fonte | Critério de pronto |
|---|---|
| IB / spec SDD | `reagent-mcp-docs/specs/feat/[dm]/[ib]/` ou `reagent-mcp-docs/specs/fix/[ib]/` — `requirements`, `design`, `tasks` por camada |
| Fatia | `planejamento-por-fatias/**/pacotes/<fatia>.md` — cenários e regras |
| Spec Kiro | `.kiro/specs/<feature>/` — `requirements`, `design`, `tasks` |
| Ticket | critérios de aceite do ticket |
| Pedido livre / encadeado | plano aprovado na conversa (`Pronto quando`) |
| Nenhum | só steering + boas práticas — avisar que A, B e J ficam `N/A` |

Escolher o **nível** da rubrica:
- **Essencial** — alteração pequena e localizada, sem spec: D, E, G, H, I, K (+ L se houver plano).
- **Completo** — qualquer tarefa com spec/fatia/ticket ou que toque várias camadas: A–L.

Apresentar escopo identificado:

```
📋 REVISÃO — [IB nnn | fatia X | spec Y | ticket Z | alterações em andamento]
Critério  : [caminho dos artefatos | plano da conversa | só steering]
Diff      : [branch ou working tree]
Camadas   : [BE | FE | QA | BE+FE+QA]
Nível     : [essencial | completo]
Iniciar revisão? ("ok" para continuar)
```

Em modo **encadeado** ou **orquestrado**, **não aguardar confirmação** — executar diretamente.

---

## Passo 2 — Carregar o Critério de Pronto

Ler os artefatos da fonte identificada:

| Artefato (quando a fonte é IB/spec) | Uso na rubrica |
|---|---|
| `requirements.md` (por camada) | Verificações A, B, E |
| `design.md` (por camada) | Verificações C, D, L |
| `tasks.md` (por camada) | Verificação J |
| Steering `reagent-mcp-context.md` | Verificações C, D, G |

Em outras fontes, mapear o equivalente: cenários/regras da fatia → A, B, E; critérios do ticket
ou do plano → A, L; checklist do pacote/spec → J. Sem `design.md`, a verificação C usa o código
similar existente no repositório como referência de padrão.

**Não ler** justificativas, commits messages ou comentários do implementador.
O revisor trabalha apenas com critério de pronto + código.

---

## Passo 3 — Obter Diff

```bash
# Se branch específica:
git diff main...<branch> --stat
git diff main...<branch>

# Se working tree:
git diff HEAD --stat
git diff HEAD
git status --porcelain   # incluir arquivos novos não rastreados
```

Analisar o `--stat` para identificar arquivos modificados por camada.

---

## Passo 4 — Executar Rubrica A–L

Executar as verificações do **nível** escolhido no Passo 1. Verificação fora do nível ou sem
insumo na fonte → `N/A` com o motivo (ex.: "A — N/A: pedido livre sem critérios de negócio").
`N/A` nunca reprova. Para cada verificação executada, avaliar e registrar resultado:

### A — Critérios de Aceite
Para cada critério do critério de pronto (requirements, cenários da fatia, ticket ou plano),
verificar se há código correspondente no diff.

### B — Regras de Negócio
Para cada REG referenciada, verificar implementação + teste.

### C — Pattern Grounding
Comparar padrões do `design.md` (tabela "Padrões a Seguir") — ou, sem design, do código similar
existente no repositório — com o código gerado.

### D — Autorização
Verificar que todo endpoint/ação nova aplica `Modo estrito e allowlists`.

### E — Cobertura de Testes
Verificar cenários: sucesso + validação + acesso negado.

### F — Entity × Schema (se MCP banco disponível)
Consultar `não se aplica` e comparar colunas reais com entities no diff.
Se MCP não configurado → marcar `N/A`.

### G — Nomenclatura
Comparar nomes (pacotes, classes, rotas, tabelas) com o steering.

### H — Limpeza
Buscar `TODO`, `FIXME`, `console.log`, `System.out.println`, mocks não removidos.

### I — Testes Íntegros
Verificar ausência de `@Disabled`, `skip`, `xit`, `xdescribe`, exceções engolidas (`catch {}`).

### J — Tasks × Código (CRÍTICA)
Para cada item `[x]` no arquivo de progresso da fonte (`tasks.md`, checklist do pacote ou da spec),
verificar que há código real correspondente no diff.
Itens marcados sem evidência = **BLOQUEADOR**. Sem arquivo de progresso → `N/A`.

### K — Build e Testes
Executar:
```bash
npm run typecheck
npm run typecheck
```
Se falhar por erro de ambiente → registrar como `AMBIENTE` (não conta como achado).

### L — Escopo
Verificar se arquivos fora do escopo foram alterados (comparar diff × `design.md` ou × plano).

---

## Passo 4.5 — Calibrar Severidade com Histórico de Retrabalho

Antes de classificar (Passo 5), consultar `.jandaia/aprendizado/retrabalho.md` (se existir):
para achados das verificações C (pattern grounding), G (nomenclatura) e H (limpeza) — que por
padrão tendem a SUGESTÃO ou IMPORTANTE — verificar se o mesmo tipo de achado já foi
registrado como `FALHA_JUDGE_SEVERIDADE` em ocorrências anteriores.

Se sim → **elevar a severidade** do achado atual (SUGESTÃO → IMPORTANTE, ou IMPORTANTE →
BLOQUEADOR, conforme a recorrência registrada). Isso é o judge aprendendo com seus próprios
vereditos anteriores corrigidos por humanos — não com o código atual.

Se o arquivo não existir (projeto novo, sem histórico) → pular este passo e classificar
pela regra padrão do Passo 5.

> Mecanismo completo: `#[[file:.jandaia/fluxos/fluxo-aprendizado-continuo.md]]`

---

## Passo 5 — Classificar Achados

Para cada problema encontrado, classificar:

| Severidade | Critério |
|---|---|
| **BLOQUEADOR** | Spec não atendida ou risco de produção |
| **IMPORTANTE** | Desvio de padrão significativo — funciona mas viola convenções |
| **SUGESTÃO** | Melhoria cosmética — não bloqueia |

---

## Passo 6 — Emitir Veredito

Aplicar regra de decisão:

| Achados | Veredito |
|---|---|
| Zero BLOQUEADOR + zero IMPORTANTE | `APROVADO` |
| Apenas SUGESTÃO | `APROVADO` |
| Qualquer BLOQUEADOR ou IMPORTANTE | `REVISAR` |

---

## Passo 7 — Produzir Relatório

Gerar relatório no formato definido pelo fluxo `fluxo-revisao-adversarial.md`:

```markdown
# Revisão — [IB nnn | fatia X | spec Y | ticket Z | alterações em andamento] · Tentativa [N]

Nível: [essencial | completo] · Isolamento: [agente revisor | mesma sessão]

## Resumo
[1–2 frases]

## Achados

### BLOQUEADOR
- [#] [Descrição] — Camada: [BE|FE|QA]
  Evidência: [arquivo:linha]
  Correção esperada: [ação específica]

### IMPORTANTE
- [#] [Descrição] — Camada: [BE|FE|QA]
  Evidência: [arquivo:linha]
  Correção esperada: [ação específica]

### SUGESTÃO
- [Descrição] — [arquivo:linha]

## Verificações Executadas

| # | Verificação | Resultado | Observação |
|---|---|---|---|
| A | Critérios de aceite | ✅/❌/N/A | ... |
| ... | ... | ... | ... |

## Veredito

VEREDITO: [APROVADO | REVISAR]
```

---

## Passo 8 — Produzir Lista de Gaps (se REVISAR)

Se o veredito for `REVISAR`, gerar lista de gaps por camada para o retry:

```markdown
## Gaps — [fonte] · Tentativa [N]

### Camada: BE
- [ ] [Verificação #] [Correção necessária]

### Camada: FE
- [ ] [Verificação #] [Correção necessária]

### Camada: QA
- [ ] [Verificação #] [Correção necessária]
```

Em modo orquestrado, esta lista é passada ao orquestrador que a distribui às camadas culpadas.
Em modo encadeado, a skill de implementação que chamou a revisão corrige os gaps e revisa de novo.

---

## Handoff — Entrada e Saída desta skill

### Entrada (insumo esperado)

| Insumo | Origem | Conteúdo utilizado |
|---|---|---|
| Diff (branch ou working tree) | Git | Código implementado para revisão |
| `requirements.md` | `sdd-especificar-tarefas` | Critérios de aceite, regras de negócio |
| `design.md` | `sdd-especificar-tarefas` | Padrões, endpoints, modelo de dados |
| `tasks.md` | `sdd-especificar-tarefas` | Checklist — verificação J |
| Steering `reagent-mcp-context.md` | `steering-gerar` | Nomenclatura, autorização, convenções |
| `retrabalho.md` (opcional) | `dev-registrar-retrabalho` | Calibração de severidade (Passo 4.5) |

### Saída (resultado)

| Artefato | Descrição |
|---|---|
| Relatório de revisão | Achados classificados + veredito |
| Lista de gaps (se `REVISAR`) | Correções necessárias por camada |

**Posição na cadeia:**
- Ao final de `dev-implementar-be` / `dev-implementar-fe` / `dev-implementar-qa` (encadeado, mesma sessão)
- Antes de PR/merge (uso isolado) ou antes da próxima iteração (uso orquestrado)

**Consumidores do veredito:**
- `jandaia-orquestrador` (modo lote) — decide retry ou aprovação
- Skill `dev-implementar-*` (modo encadeado) — corrige gaps e revisa de novo
- Humano (modo isolado) — decide PR ou correção

---

## Regras Gerais

- **NUNCA editar código no papel de revisor** — o revisor só aponta; quem corrige é a skill de
  implementação (modo encadeado), o orquestrador (lote) ou o humano.
- **NUNCA marcar `tasks.md`** — apenas verificar se as marcações têm evidência.
- **Contexto isolado** — não usar o raciocínio do implementador. Na mesma sessão, reler só diff +
  critério de pronto e registrar `Isolamento: mesma sessão` no relatório.
- **Falta de spec não reprova** — sem insumo, a verificação é `N/A`, não achado.
- **Evidência obrigatória** — todo achado tem arquivo:linha ou comando que comprova.
- **SUGESTÃO não bloqueia** — registrar mas não reprovar.
- **Formato do veredito** — última linha SEMPRE `VEREDITO: APROVADO` ou `VEREDITO: REVISAR`.
- Se esta skill falhar durante a execução, informar ao usuário qual etapa falhou e preservar o relatório parcial.
