---
name: dev-gerar-catalogo
description: Gera ou atualiza o catálogo de componentes React do projeto a partir dos insumos do dev (prototype-generator.md, screenshots, arquivos .tsx, CSS de tema). Usado pela skill spec-gerar-prototipo para gerar protótipos de alta fidelidade. Projeto reagent-mcp.
metadata:
  version: "1.4.1"
  keywords: "catalogo, catálogo, catalogo react, criar catalogo, atualizar catalogo, componentes, react, prototype-generator, design system"
---

# reagent-mcp — Dev Gerar Catálogo

## Objetivo

Gerar ou atualizar o catálogo de componentes React do projeto — documento que descreve
quais componentes estão disponíveis, como usá-los corretamente e quais armadilhas evitar.

Usado pela skill `spec-gerar-prototipo` para gerar protótipos visualmente fiéis ao sistema real.

#[[file:../../../.jandaia/fluxos/fluxo-catalogo-react.md]]

---

## Destino do catálogo

- Por sistema: `docs/prototipo/catalogo/[Sistema]_Catalogo_React.md`
- Por módulo: `docs/prototipo/catalogo/[Modulo]_Catalogo_React.md`

---

## Quando usar

- **Criar catálogo** — primeira vez, ou quando o dev fornecer insumos novos
- **Atualizar catálogo** — quando o `prototype-generator.md` for atualizado, ou novos screenshots/`.tsx` forem disponibilizados

---

## Regras

- O catálogo é mantido pelo dev ou tech lead — não pelo especificador.
- Quanto mais insumos (prototype-generator + screenshots + .tsx + CSS), melhor a fidelidade.
- Atualizar o campo "Última atualização" e "Nível de insumos" a cada revisão.
- O catálogo é compartilhado entre todas as funcionalidades do sistema/módulo.
