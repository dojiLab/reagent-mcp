# Consulta de elementos do DOM (`get_dom_elements`)

A ferramenta `get_dom_elements` deixa o agente consultar elementos da página por seletor CSS, como uma pessoa desenvolvedora faz com `document.querySelectorAll` no DevTools. Ela é somente leitura: o seletor nunca é executado como código, e a página não muda (sem foco, rolagem, destaque ou alteração no DOM).

A ferramenta fica **sempre ativa** quando o runtime roda no navegador. Não é preciso registrar nada no `initDebugRuntime`, e o `get_app_snapshot` lista `dom` entre os adapters.

## Parâmetros

| Parâmetro | Obrigatório | Descrição |
|---|---|---|
| `selector` | sim | Seletor CSS, ex. `#login-form button` ou `.item` |
| `limit` | não | Máximo de elementos pedido pelo agente. Fica limitado ao teto configurado |
| `acknowledgeRisk` | não | Confirmação de risco quando o modo estrito está desativado |

## O que cada elemento traz

| Grupo | Dados |
|---|---|
| Identificação | `tag`, `id`, `classes`, `path` (até 5 ancestrais, ex. `div#app > form.login > button`) e `component`, o nome do componente React quando identificável |
| Atributos | Conforme o modo estrito (ver abaixo) |
| Conteúdo | `text` (texto do elemento e dos descendentes, com espaços normalizados e cortado no limite), `textTruncated` e `childElementCount` |
| Acessibilidade | `role` e `accessibleName`, calculados pelo `axe-core` |
| Estado | `visible`, `disabled`, `focused` e, em campos de formulário, `checked`, `selected`, `selectedOptions`, `filled` e `value` |
| Posição | `rect` (`x`, `y`, `width`, `height`) e `inViewport` (se o elemento cruza a área visível da janela) |

A resposta também traz `total` (elementos encontrados), `limit` (limite aplicado), `truncated` e, quando houver, `warnings`.

O `component` é de **melhor esforço**: depende de detalhes internos do React (React 16 a 19). Quando não dá para identificar, o campo vem ausente e a consulta não falha. Props e estado de componentes nunca são lidos.

## Modo estrito

| Dado | `strictMode: true` (padrão) | `strictMode: false` + `acknowledgeRisk` |
|---|---|---|
| Valor de `input` de texto livre e `textarea` | só `filled` (preenchido sim/não) | `filled` e `value` |
| Texto de `contenteditable` | só `filled`; o texto também some do `text` dos ancestrais | `filled` e `value` |
| `select`, `option`, checkbox, radio | opção selecionada (`selectedOptions`), `value` e `selected` da `option`, `checked` | igual |
| `value` de botões (`submit`, `button`, `reset`) | retornado (é o rótulo visível) | igual |
| Atributos | lista segura (`id`, `class`, `name`, `type`, `role`, `data-testid`, `aria-*`, `alt`, `title`, `placeholder`, `for`, `tabindex`, `lang`, `hidden`, `disabled`, `required`, `readonly`, `checked`, `selected`, `href`, `src`, `action`, `target`, `rel`, `style`) | todos |
| URLs em `href`, `src`, `action` e no `style` (`url()` e `image-set()`) | sem query string, sem fragmento e sem credenciais (`usuário:senha@`), inclusive nas variações que o navegador aceita (barras extras, `\`, espaços e tab) | completas |
| Conteúdo de `script`, `style`, `noscript` | não entra no `text` | entra no `text` |
| Senha (`input type="password"`) | só `filled` | só `filled`. **Nunca** retorna o valor nem o atributo `value` |

Valores de atributo maiores que `maxText` são cortados e terminam com `…`, nos dois modos. No modo estrito, o `style` volta normalizado: escapes CSS das URLs resolvidos e comentários removidos.

O nome acessível também não expõe valores protegidos: por exemplo, em `<label>Qtd <input></label>` o valor digitado aparece como `•••`.

## Configuração opcional (`adapters.dom`)

```ts
initDebugRuntime({
  adapters: {
    dom: { max: 50, maxText: 500 },
  },
});
```

| Opção | Padrão | Descrição |
|---|---|---|
| `max` | 20 | Limite padrão e teto de elementos por consulta. Se o agente pedir mais, recebe só até o teto, sem erro. Máximo 200: valores maiores são reduzidos a 200, com aviso |
| `maxText` | 200 | Tamanho máximo do texto de cada elemento (inclui valores no modo não estrito) |

Os valores padrão são provisórios e serão calibrados em teste. O seletor aceita no máximo 1000 caracteres.

Valor inválido (zero, negativo, decimal ou texto) é ignorado, o padrão é usado e a resposta traz um aviso em `warnings`, por exemplo `adapters.dom.max ignored: must be a positive integer, received "50" (string); using default 20`.

## Seletores recusados

Um seletor de atributo poderia revelar dados ocultos pela contagem de resultados: repetindo `input[type=password][value^="a"]`, `[value^="ab"]` e assim por diante, daria para reconstruir uma senha letra a letra, porque o React copia o valor digitado para o atributo `value`. Por isso a ferramenta recusa, antes de consultar a página:

| Seletor | Modo | Exemplo |
|---|---|---|
| Qualquer teste do atributo `value` | ambos | `[value^="a"]`, `:has(input[value])`, `[v\61 lue]` |
| Atributo fora da lista segura | estrito | `[data-token]`, `[onclick]` |
| Teste de valor em `href`, `src`, `action` ou `style` | estrito | `a[href*="token"]` (já `a[href]` é aceito) |
| Comentário CSS (`/* */`) em qualquer parte | ambos | `[*/**/|value]` |

A checagem lê o seletor como o navegador (mesmo pré-processamento de quebras de linha e mesma gramática de nomes) e cobre `:is()`, `:not()`, `:has()`, `:nth-child(... of ...)`, namespaces e escapes CSS. Ela é conservadora: todo `[` é analisado, inclusive dentro de strings, e um `[` que não forma um seletor de atributo reconhecível faz o seletor inteiro ser recusado. Para localizar elementos, prefira `#id`, classes, tags, `[data-testid=…]`, `[name=…]`, `[role=…]` e `[aria-…]`.

## Escopo e erros

- Só o documento principal: elementos dentro de iframes e de shadow DOM não são retornados.
- O `axe-core` é carregado sob demanda, num chunk separado, na primeira consulta. Se não carregar, `role` e `accessibleName` ficam ausentes e a consulta continua.

| Mensagem | Quando |
|---|---|
| `selector is required` | Seletor vazio ou só com espaços |
| `selector is too long (max 1000 characters)` | Seletor maior que o limite |
| `invalid selector: <mensagem do navegador>` | O navegador rejeita o seletor |
| `dom is not available in this environment` | Runtime sem `document` (ex. `initLocalRuntime` em Node) |
| `selector not allowed: [value] attribute selectors are not permitted` | Seletor testa o atributo `value` |
| `selector not allowed: CSS comments are not permitted` | Seletor contém `/*` |
| `selector not allowed: unrecognized attribute selector` | Um `[` do seletor não forma um seletor de atributo reconhecível |
| `selector not allowed: [<atributo>] is outside the safe attribute list in strict mode` | Atributo fora da lista segura, no modo estrito |
| `selector not allowed: [<atributo>] can only be tested for presence in strict mode` | Teste de valor em `href`, `src`, `action` ou `style`, no modo estrito |
