# Plugins

Um plugin é uma pasta com `plugin.json` em `RafaStudio/plugins/` (ou em `plugins/` do programa). Veja o exemplo completo em `plugins/exemplo-rafa/plugin.json`.

Plugins são **declarativos** (não executam código) e **validados** ao carregar — um plugin inválido aparece com o erro em Configurações → Plugins e não afeta o resto do programa.

| Contribuição | Formato |
|---|---|
| `effects` | parâmetros + funções de filtro (`blur`, `brightness`, `contrast`, `grayscale`, `hue-rotate`, `invert`, `opacity`, `saturate`, `sepia`) com `{parametro}`; camada de cor opcional (`tint`). Parâmetros aceitam keyframes. |
| `textPresets` / `captionStyles` | estilos de texto e de legenda |
| `templates` | campos + lista de operações (as mesmas da IA) com `{{campo}}` |
| `exportPresets` | formato (`mp4`, `webm`, `mov`, `mkv`, `gif`) + argumentos do FFmpeg de uma lista permitida (sem `-i`, caminhos ou protocolos) |

Depois de copiar um plugin, use **Recarregar plugins**. Plugins podem ser desativados sem apagar a pasta.

Futuro (arquitetura preparada): ferramentas com código próprio rodariam isoladas (Web Worker sem acesso ao disco), e providers de IA de plugins.
