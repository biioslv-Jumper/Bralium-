---
name: blender-python
description: Use quando a pessoa quiser um modelo 3D sob medida, detalhar um modelo, ou automatizar o Blender. Escreve scripts Python (bpy) completos que ela cola no Blender (aba Scripting → Run) para criar o modelo e exportar .glb.
---

# Scripts do Blender (bpy)

## Regras do script
- Um bloco de código **completo**, que roda sozinho no Blender 3.6/4.x (aba Scripting → New → colar → Run Script ▶).
- Comece limpando a cena só se a pessoa quiser: pergunte ou deixe a linha comentada.
- Use apenas `bpy`, `bmesh` e `math`. **Nunca** use `os`, `subprocess`, `shutil`, rede ou apagar arquivos.
- Escala real em metros, objeto apoiado no chão (z = 0), nomes em português nos objetos.
- Termine exportando .glb para a mesma pasta do arquivo .blend (ou a Área de Trabalho) e imprima onde salvou.

## Esqueleto
```python
import bpy, math

def material(nome, cor, metal=0.0, rug=0.5):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*cor, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rug
    return m

def peca(tipo, nome, loc, escala, mat, rot=(0, 0, 0)):
    getattr(bpy.ops.mesh, f"primitive_{tipo}_add")(location=loc, rotation=[math.radians(r) for r in rot])
    o = bpy.context.active_object; o.name = nome; o.scale = escala
    o.data.materials.append(mat)
    return o

# ... crie as peças aqui (cube, uv_sphere, cylinder, cone, torus) ...

# suavizar e juntar
for o in bpy.context.scene.objects:
    if o.type == "MESH":
        o.select_set(True)
bpy.ops.object.shade_smooth()

caminho = bpy.path.abspath("//modelo.glb") if bpy.data.filepath else bpy.utils.user_resource("DATAFILES") + "/modelo.glb"
bpy.ops.export_scene.gltf(filepath=caminho, export_format="GLB")
print("Salvo em", caminho)
```

## Técnicas úteis
- Formas orgânicas: comece com esfera e use modificadores `SUBSURF` (nível 2) e `MIRROR` (eixo X) para simetria.
- Detalhes duros: `BEVEL` (largura 0.01–0.03) deixa as bordas bonitas.
- Repetição (janelas, dentes, colunas): laço `for` ou modificador `ARRAY`.
- Texto 3D: `bpy.ops.object.text_add()`, depois `extrude`/`bevel_depth` em `o.data`.
- Polígonos: mantenha abaixo de ~50 mil triângulos para abrir rápido no celular.

## Ao responder
Explique em 3 passos como rodar, mostre o script, e diga o que ajustar (cores no topo, medidas). Se der erro, peça a mensagem do console do Blender (Window → Toggle System Console no Windows).
