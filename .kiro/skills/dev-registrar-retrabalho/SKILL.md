---
name: dev-registrar-retrabalho
description: Detecta e classifica retrabalho pos-aceite sobre implementações de BE/FE/QA — correções pedidas depois que o judge aprovou ou a skill concluiu. Alimenta o checklist pre-voo e propõe promoção de padrões recorrentes a regra permanente. Projeto reagent-mcp.
metadata:
  version: "1.3.0"
  keywords: "retrabalho, aprender, aprendizado, correcao, melhoria continua, checklist, promocao, classificar"
---

# Dev Registrar Retrabalho — reagent-mcp

## Objetivo

Capturar o momento em que o analista pede correção sobre uma implementação já aceita
(judge `APROVADO` ou skill concluída sem judge), classificar **onde estava a informação que
faltou** e alimentar o mecanismo de melhoria contínua do kit.

> Mecanismo completo: `#[[file:.jandaia/fluxos/fluxo-aprendizado-continuo.md]]`
> Steering: **`reagent-mcp-context.md`**

---

## Quando Esta Skill Age

### Detecção automática (preferencial)

No início de qualquer sessão que mencione um IB/artefato já implementado, verificar se o
pedido é uma correção sobre esse artefato (não uma tarefa nova). Sinais:

- IB referenciado já está `CONCLUIDO` no log de lote ou todos os itens de `tasks.md` já
  estão marcados `[x]`
- Frases como "ajusta o que você fez no IB X", "isso não ficou certo", "faltou considerar Y",
  "o [componente] deveria ter feito Z"

### Invocação manual

```
"Registre isso como retrabalho do IB 633742"
"Isso foi retrabalho — o judge aprovou mas faltou X"
```

---

## Passo 1 — Verificar Evidência

Consultar, na ordem, e registrar "consta: arquivo:linha" ou "não consta":

1. `requirements.md` da camada envolvida (BE/FE/QA)
2. `design.md` da camada envolvida
3. `HF-[ib].md` / `EL-[ib].md` / `REG-[ib].md` de origem
4. Steering do projeto (`reagent-mcp-context.md` + backend/frontend, conforme camada)
5. `.jandaia/aprendizado/retrabalho.md` — já ocorreu algo parecido?

---

## Passo 2 — Propor Classificação

Aplicar a taxonomia do fluxo:

| Categoria | Condição |
|---|---|
| `FALHA_IMPLEMENTADOR` | Estava na spec e não foi implementado |
| `FALHA_JUDGE_SEVERIDADE` | Estava na spec, implementado, judge deu SUGESTÃO indevidamente |
| `FALHA_SPEC` | Não estava na spec da camada, mas estava no HF/EL/REG |
| `FALHA_STEERING` | Estava documentado como convenção e foi violado |
| `PREFERENCIA_NAO_DOCUMENTADA` | Recorrente no time, não documentado em lugar nenhum |
| `MUDANCA_ESCOPO` | Não estava em nenhum artefato — informação nova |

Apresentar e **aguardar confirmação**:

```
🔎 Detectei retrabalho pós-aceite — IB [número] · Camada [BE|FE|QA]

Você pediu: "[resumo]"

Verifiquei:
  requirements.md → [resultado]
  design.md       → [resultado]
  HF/EL/REG       → [resultado]
  steering        → [resultado]

Classificação proposta: [categoria]
Evidência: [síntese]

Confirma? ("ok" para registrar, ou corrija a classificação)
```

Se `MUDANCA_ESCOPO` confirmado → **encerrar sem registrar nada**. Não é defeito do kit.

---

## Passo 3 — Registrar

Gravar em `.jandaia/aprendizado/retrabalho.md` (append-only):

```markdown
### [AAAA-MM-DD] IB [número] · Camada [BE|FE|QA] · [skill envolvida]

Pedido do analista: "[resumo]"
Classificação: [categoria]
Evidência: [arquivo:linha ou "ausente em todos os artefatos consultados"]
Verificação da rubrica relacionada: [A–L ou N/A]
```

---

## Passo 4 — Atualizar Checklist Pré-voo

Atualizar `.jandaia/aprendizado/checklists/dev-implementar-<camada>.md`:

- Achado já existe (mesma categoria + descrição similar) → incrementar contador, somar IB
- Achado novo → adicionar linha

Se atingir `3` ocorrências em **IBs e analistas distintos** →
seguir para o Passo 5.

---

## Passo 5 — Propor Promoção (se aplicável)

```
📈 Padrão recorrente identificado — candidato a promoção

Achado: "[descrição]" — [N] ocorrências em [N] IBs, [N] analistas
Evidências: IB [n1], IB [n2], IB [n3]

Proposta: [adicionar regra ao template dev-implementar-<camada> |
           adicionar verificação à rubrica | adicionar entrada ao steering]

Diff proposto:
[trecho exato]

Aplicar? ("ok" para promover e remover do checklist)
```

Se confirmado: aplicar o diff, registrar em `.jandaia/aprendizado/promocoes/`, remover do
checklist pré-voo.

---

## Handoff — Entrada e Saída desta skill

### Entrada

| Insumo | Origem |
|---|---|
| Pedido de correção do analista | Sessão atual |
| Artefatos SDD (requirements/design/tasks) | `sdd-especificar-tarefas` |
| Veredito anterior do judge (se houver) | `dev-revisar-implementacao` |
| Log de retrabalho existente | `.jandaia/aprendizado/retrabalho.md` |

### Saída

| Artefato | Descrição |
|---|---|
| `retrabalho.md` atualizado | Novo registro classificado |
| Checklist pré-voo atualizado | Achado novo ou contador incrementado |
| Proposta de promoção (se aplicável) | Diff pendente de aprovação |

**Consumidores:** `dev-implementar-be/fe/qa` (leem o checklist antes de implementar),
`dev-revisar-implementacao` (consulta recorrência para calibrar severidade).

---

## Regras Gerais

- **Nunca registrar sem confirmação humana** — a classificação é proposta, não aplicada.
- **`MUDANCA_ESCOPO` nunca vira aprendizado** — encerrar sem gravar.
- **Promoção sempre aguarda "ok" explícito** — nunca editar template/rubrica/steering
  automaticamente.
- Promoção exige IBs **e analistas** diferentes — nunca generalizar preferência individual.
- Ao promover, seguir a regra `kit-versionamento` do projeto, se aplicável.
- Se esta skill falhar durante a execução, preservar o registro parcial e informar o que
  faltou concluir.
