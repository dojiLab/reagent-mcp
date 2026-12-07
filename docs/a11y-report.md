# Auditoria de acessibilidade (`get_a11y_report`)

A ferramenta `get_a11y_report` audita a página inteira com o [`axe-core`](https://github.com/dequelabs/axe-core) e devolve o que precisa ser corrigido, em qual elemento e com qual prioridade. Ela é somente leitura: não altera a página nem executa código do agente.

A auditoria fica **sempre ativa** quando o runtime roda no navegador. O `get_app_snapshot` lista `a11y` entre os adapters. O `axe-core` é carregado sob demanda, num chunk separado, só no primeiro uso.

## Parâmetros

| Parâmetro | Obrigatório | Descrição |
|---|---|---|
| `tags` | não | Tags de regras do `axe-core` só para esta chamada, ex. `["wcag2aa"]` ou `["best-practice"]`. Lista vazia equivale a não informar |
| `acknowledgeRisk` | não | Confirmação de risco quando o modo estrito está desativado |

**Tags usadas, por ordem de precedência:** as da chamada; senão `adapters.a11y.tags`; senão o padrão `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` (WCAG 2.0, 2.1 e 2.2, níveis A e AA; a 2.2 não tem regras de nível A no `axe-core`). Tag desconhecida na chamada é erro.

## O relatório

| Parte | Conteúdo |
|---|---|
| `summary` | Tags usadas, número de regras violadas por impacto (`critical`, `serious`, `moderate`, `minor`), quantidade de regras em revisão manual, aprovadas e não aplicáveis, e a versão do `axe-core` |
| `violations` | Regras violadas, do impacto mais grave ao menos grave |
| `needsReview` | Regras que o `axe-core` não conseguiu decidir sozinho (ex.: contraste sobre imagem de fundo), na mesma ordem |
| `warnings` | Configurações de `adapters.a11y` ignoradas, quando houver |

Cada regra traz `id`, `impact`, `description`, `help`, `helpUrl`, `tags`, `total` (elementos afetados), `truncated` e `nodes`. Cada elemento afetado traz:

- `selector`: seletor próprio (`#id` ou caminho com `:nth-of-type`), que pode ser usado na `get_dom_elements`;
- a mesma descrição da `get_dom_elements` (tag, caminho, componente React, atributos, texto, papel ARIA, nome acessível, estado, posição);
- `message`: a explicação do `axe-core` (ex.: a razão de contraste encontrada e a esperada).

Regras aprovadas e não aplicáveis aparecem só como contagem. A auditoria considera só o documento principal: elementos em iframes não entram, e elementos em shadow DOM contam no `total` mas não são listados.

## Proteção de dados

- O trecho de HTML do elemento, o seletor e os dados internos das checagens do `axe-core` **nunca** são repassados, em nenhum modo.
- Os elementos afetados seguem as regras do modo estrito da `get_dom_elements` (ver [dom-elements.md](dom-elements.md)): sem valores digitados, sem atributos fora da lista segura e com URLs tratadas.
- Valores digitados e senhas também são mascarados (`•••`) nas mensagens do `axe-core`.
- Com o modo estrito desativado, valem as regras do modo não estrito da `get_dom_elements`. A senha continua sempre oculta.

## Configuração opcional (`adapters.a11y`)

```ts
initDebugRuntime({
  adapters: {
    a11y: { tags: ["wcag2a", "wcag2aa", "best-practice"], maxNodes: 20, maxText: 300 },
  },
});
```

| Opção | Padrão | Descrição |
|---|---|---|
| `tags` | WCAG 2.0/2.1/2.2 A e AA | Tags padrão das regras |
| `maxNodes` | 10 | Elementos listados por regra (o `total` é sempre informado). Máximo 200 |
| `maxText` | 200 | Tamanho máximo do texto na descrição de cada elemento. Independente de `adapters.dom.maxText` |

Os valores padrão são provisórios. Valor inválido é ignorado, o padrão é usado e o relatório traz um aviso em `warnings`, por exemplo `adapters.a11y.maxNodes ignored: must be a positive integer, received "10" (string); using default 10`.

## Tempo e erros

O servidor espera até **30 segundos** pelo relatório (as demais ferramentas esperam 5). Uma auditoria e uma consulta de DOM nunca rodam ao mesmo tempo: a segunda aguarda a primeira.

| Mensagem | Quando |
|---|---|
| `unknown a11y tags: <lista>` | Tag desconhecida na chamada |
| `a11y audit failed: <mensagem>` | O `axe-core` não carregou ou falhou na auditoria |
| `runtime request timed out` | O relatório não chegou em 30 segundos |
| `dom is not available in this environment` | Runtime sem `document` (ex. `initLocalRuntime` em Node) |
