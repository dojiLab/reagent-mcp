---
inclusion: always
---

# Contexto Técnico — reagent-mcp

> **Versão**: 1.0 | **Atualizado em**: 2026-11-15 | **Extraído de**: código fonte real

## Visão Geral

Biblioteca de debugging orientado a agentes para aplicações React, via Model Context Protocol (MCP).
Instalada como `devDependency`, permite que um agente inspecione o estado real de uma app React em execução
(Redux, Web Storage, rota e atividade de rede). Somente leitura, em loopback por padrão.

**Repositório:** `reagent-mcp` — docs em `reagent-mcp-docs`

---

## Stack Tecnológica

| Camada | Tecnologia |
|--------|-----------|
| Linguagem | TypeScript 5.9 (`strict`, ESM, `verbatimModuleSyntax`), alvo ES2021 |
| Runtime | Node >=18 (servidor MCP) + navegador (runtime de debug) |
| Dependências | `@modelcontextprotocol/sdk`, `ws`, `jsan`, `zod` |
| Peer (opcional) | `react` >=17 |
| Build | `npm run build` (`tsc` + `esbuild` minificando `dist/` no lugar) |
| Typecheck | `npm run typecheck` |
| Limpeza | `npm run clean` |
| Teste | {{a definir}} (nenhum configurado) |

Exports: `reagent-mcp/react` (runtime), `reagent-mcp/server`. Bin: `reagent-mcp` (`dist/server/cli.js`).

---

## Módulos do Projeto

```
reagent-mcp/
├── src/
│   ├── core/      ← protocolo, definições de ferramentas, serialização, limites (compartilhado)
│   ├── runtime/   ← roda no navegador: init, bridges (WS e local), handlers, adapters, captura de rede
│   ├── server/    ← servidor MCP, bridge-host (listener WS, porta 7345) e CLI
│   └── types/     ← declarações de tipos (jsan.d.ts)
├── scripts/minify.mjs   ← minificação pós-tsc
├── docs/                ← redux-adapter, strict-mode, network-capture-config
└── dist/                ← saída de build (gitignored)
```

---

## Domínios

| Domínio | Responsabilidade | Arquivo principal |
|---------|-----------------|-------------------|
| Ferramentas MCP | `get_app_snapshot`, `get_redux_state`, `get_storage`, `get_route`, `get_network_activity` | `src/core/tools.ts` (`TOOL_DEFINITIONS`) |
| Protocolo de bridge | Mensagens servidor ↔ runtime (`PROTOCOL_VERSION = 1`, porta padrão 7345) | `src/core/protocol.ts` |
| Serialização e limites | Encoding type-preserving (jsan); limites de profundidade/entradas/tamanho | `src/core/serialize.ts`, `src/core/limits.ts` |
| Runtime | Responde consultas no navegador; WS e modo em memória (`initLocalRuntime`) | `src/runtime/handle-request.ts` |
| Servidor | Registra ferramentas no MCP e hospeda o listener WS | `src/server/mcp-server.ts`, `src/server/bridge-host.ts` |

---

## Convenções

- Somente leitura: não criar ferramentas de mutação nem execução de código enviado pelo agente.
- `TOOL_DEFINITIONS` é a única fonte das ferramentas; servidor MCP e consumidores leem dele.
- `createRequestHandler` é compartilhado entre o runtime WS e `initLocalRuntime`.
- O runtime não entra no bundle de produção: uso sempre atrás de guard de dev.
- `get_storage` opera só por allowlist de chaves.
- WS em loopback por padrão, com validação de `Origin` (`--allowed-origin`).
- Respostas passam por `applyLimits` e pelo serializador antes de sair.
- Código e comentários em inglês; documentação do projeto (README, docs) em português.

---

## Ferramentas de Teste

- Unitário/Integração: não configurado
- E2E: não configurado

---

## Âncoras

#[[file:src/core/tools.ts]]
#[[file:src/core/protocol.ts]]
#[[file:src/core/limits.ts]]
#[[file:package.json]]

---

## Referências de Padrões

Best practices de stack: skill ECC **coding-standards** (BE/FE) | **tdd-workflow** (QA).
Não há `backend.md`/`frontend.md`: o pacote é único, sem separação de camadas.
