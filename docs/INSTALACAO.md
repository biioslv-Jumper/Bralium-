# Instalação e execução

## Requisitos
- **Windows 10/11** (principal), macOS ou Linux
- **Node.js 20 ou mais novo** — https://nodejs.org (instalador LTS)
- ~1 GB livre para dependências; espaço para seus projetos e exportações

## Primeira instalação
```bash
cd rafa-studio-ai
npm install
```
O `npm install` baixa o Electron, o React, o esbuild e o **FFmpeg** (pacote `ffmpeg-static`). Só precisa de internet nesta etapa.

## Executar
| Comando | O que faz |
|---|---|
| `npm start` | Compila a interface e abre o **aplicativo desktop** |
| `npm run web` | Mesmo editor no navegador: http://127.0.0.1:5177 (útil se o Electron não abrir) |
| `npm run dist:win` | Gera o instalador do Windows (`.exe`) em `release/` (requer `npm install` com internet) |

## Onde ficam os arquivos
`C:\Users\<você>\RafaStudio\` (ou `~/RafaStudio` no macOS/Linux; mude com a variável `RAFA_HOME`)

| Pasta/arquivo | Conteúdo |
|---|---|
| `Projetos/` | `Nome.rafa` + `Nome_assets/` (+ `Nome.rafa.bak`, a versão anterior) |
| `Exportacoes/` | vídeos exportados |
| `Biblioteca/` | personagens e templates reutilizáveis |
| `plugins/` | seus plugins |
| `logs/` | registros para diagnóstico (14 dias) |
| `settings.json` | configurações (chaves de API criptografadas no app desktop) |
| `.recovery/`, `.workspace/` | recuperação automática e assets de projetos ainda não salvos |
