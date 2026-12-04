---
name: personagem-3d-animado
description: Use para criar ou animar personagens 3D (esqueleto/rig, pesos, ciclos de andar, voar, pular, acenar) e exportar com animação para jogos, vídeos ou o Rafa Studio.
---

# Personagens 3D animados

## Caminho rápido
`criar_3d` já gera personagens animados (dragão, robô, gato, cachorro, pássaro, peixe, pessoa). Ofereça primeiro.

## Personagem sob medida no Blender (script bpy)
1. **Corpo**: peças simples (esferas, cilindros) com `MIRROR` + `SUBSURF`, ou um único mesh. Personagem em pé, de frente para -Y, pés em z=0.
2. **Esqueleto**: `bpy.ops.object.armature_add()`, entre em edit mode e crie ossos: quadril → coluna → peito → pescoço → cabeça; braço/antebraço/mão e coxa/canela/pé de cada lado (nomes `.L`/`.R`).
3. **Pesos**: selecione o mesh, depois o esqueleto, `bpy.ops.object.parent_set(type="ARMATURE_AUTO")`.
4. **Animação** em pose mode, com keyframes:
   - Andar (24 fps, 24 quadros): coxas ±25° alternadas, braços ±20° ao contrário, quadril sobe 2 cm nos quadros 6 e 18.
   - Voar: asas ±35° no eixo Z num ciclo de 12–16 quadros; corpo sobe/desce 5–10 cm.
   - Pular: agachar (0–6), subir (6–14), cair (14–22), amortecer (22–24).
   - Acenar: braço levantado ~150°, antebraço ±20° rápido (8 quadros).
   - Use `fcurve.modifiers.new("CYCLES")` para o ciclo repetir sem emenda.
5. **Várias animações**: uma Action para cada (Andar, Voar…), empurradas para trilhas NLA; o exportador glTF leva todas.
6. **Exportar**: `bpy.ops.export_scene.gltf(filepath=..., export_format="GLB", export_animations=True)`.

## Dicas de animação (12 princípios, versão curta)
Antecipação antes de um movimento grande, exagero leve, movimento em arco, desaceleração no fim (ease in/out), partes que continuam depois (cauda, orelhas, cabelo atrasam 2–4 quadros).

## Limites
Sem rosto realista nem roupas com tecido simulado em script simples. Para personagem a partir de um desenho, sugira um gerador de IA 3D (skill `prompts-3d-por-ia`) e depois rig automático (Mixamo, grátis, para humanoides).
