---
name: assets-para-jogos
description: Use quando o modelo 3D for para jogo (Roblox, Unity, Godot, Unreal) ou precisar ser leve: low-poly, limites de polígonos, texturas PBR, UV, LOD, colisão e como exportar para cada engine.
---

# Assets 3D para jogos

## Orçamento de triângulos (referência)
| Uso | Triângulos |
|---|---|
| Item pequeno (moeda, espada) | 300 – 2 mil |
| Personagem de celular | 3 mil – 10 mil |
| Personagem de PC | 15 mil – 60 mil |
| Prédio/cenário modular | 1 mil – 10 mil por peça |
| Roblox (MeshPart) | até 20 mil por mesh |

## Boas práticas
- Escala em metros (personagem ~1,8 m), origem no pé ou no centro da base, frente para +Z (Unity/glTF) ou -Y (Blender — o exportador converte).
- Aplique escala e rotação antes de exportar (Ctrl+A → All Transforms).
- Uma textura por objeto quando possível (atlas). PBR: Base Color, Metallic/Roughness, Normal.
- UV sem sobreposição se for "assar" luz ou detalhes.
- LOD: versão com 50% e 20% dos triângulos (modificador Decimate) para longe da câmera.
- Colisão: caixa ou cápsula simples, não o mesh detalhado.

## Exportar para cada engine
- **Godot 4**: .glb direto (arrastar para o projeto). Animações viram AnimationPlayer.
- **Unity**: .fbx (padrão) ou .glb com o pacote glTFast. Ajuste "Rig → Humanoid" para personagens humanos.
- **Unreal 5**: .fbx ou .glb (Interchange). Escala 1.0, eixo Z para cima.
- **Roblox Studio**: .fbx ou .obj pelo Importador 3D; para animação, rig compatível R15.
- **Web/Rafa**: .glb (o visualizador do Rafa abre e mostra a animação).

## Ao responder
Pergunte a engine se não foi dita, dê os números do orçamento para aquele caso e um passo a passo curto de exportação.
