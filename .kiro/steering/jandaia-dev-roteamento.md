---
inclusion: always
---

# Desenvolvimento com JandaIA — reagent-mcp

<!--
  Template: jandaia-dev-roteamento.template.md (kit JandaIA) — v1.11.0
  Steering always — instalado pela Etapa 5 (setup-5-skills-dev) em cada repo de código.
  Objetivo: garantir que pedidos de implementação/revisão em linguagem natural passem pelas
  skills de dev, que carregam as boas práticas do projeto (pattern grounding, ECC, testes,
  autorização, revisão adversarial). Manter CURTO — é lido em todo turno.
-->

## Regra principal

Todo pedido que **crie ou altere código deste repositório** é executado através da skill de
dev da camada correspondente — **com ou sem IB, spec, fatia ou ticket**. Não implementar "por
fora" da skill: é nela que estão os padrões, os testes mínimos e a revisão.

Ao acionar, anunciar em uma linha: `▶ Usando <skill> (fonte: <IB | fatia | spec | ticket | pedido livre>)`.

## Roteamento por intenção

| O usuário pede (exemplos)                                                         | Skill |
|-----------------------------------------------------------------------------------|-------|
| implementar, criar, alterar, ajustar, refatorar endpoint, service, entidade, regra, migration, integração | `dev-implementar-be` |
| criar testes funcionais/API/E2E/BDD, automatizar cenários, testes de regressão     | `dev-implementar-qa` |
| revisar, code review, conferir, validar, "está bom?", "posso abrir o PR?"           | `dev-revisar-implementacao` |
| corrigir um bug pontual descrito pelo usuário                                       | `dev-implementar-*` da camada afetada |
| executar vários IBs/fatias em lote                                                  | `dev-executar-lote` (se instalada) |

Pedido que cruza camadas (ex.: "cria o cadastro de X") → executar as skills em sequência
(BE → FE → QA), cada uma com sua revisão, ou propor a divisão ao usuário.

Se a skill indicada não estiver instalada neste repositório, seguir os mesmos princípios
(pattern grounding, testes, revisão) e avisar o usuário que a skill está ausente.

## Revisão após implementar

Toda `dev-implementar-*` termina chamando `dev-revisar-implementacao` sobre o que acabou de
ser feito. A revisão é **padrão, mas opcional**: o usuário pode dispensá-la ("sem revisão",
"pula a revisão") — nesse caso registrar o pulo no resumo final.

## Quando NÃO acionar as skills de dev

- Pergunta, explicação ou leitura de código sem alteração.
- Alteração trivial e localizada: typo, texto, comentário, renomear variável, log, formatação.
- Pedido explícito do usuário para fazer direto ("sem skill", "faz direto", "só isso").
- Alterações em documentação, steering, skills ou configuração do próprio JandaIA.

Na dúvida entre trivial e não trivial, acionar a skill — ela se ajusta ao tamanho da tarefa.
