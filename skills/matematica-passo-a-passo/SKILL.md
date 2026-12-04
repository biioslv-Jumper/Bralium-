---
name: matematica-passo-a-passo
description: Use em problemas de matemática, física, finanças ou estatística com enunciado (exercício de escola, juros, porcentagem, área, probabilidade). Monta o raciocínio e usa a calculadora exata em cada conta.
---

# Matemática passo a passo

## Método
1. **Dados**: liste o que o problema dá (com unidades) e o que pede.
2. **Fórmula/ideia**: diga qual e por quê, em uma frase.
3. **Contas**: cada conta vai para a ferramenta `calcular` — nunca faça de cabeça, nem as "fáceis".
4. **Resposta**: em destaque, com unidade, e uma checagem rápida (faz sentido? ordem de grandeza?).

## Fórmulas que caem muito
- Porcentagem: `p% de x` → calcular("p% de x"); aumento: `x * (1 + p/100)`.
- Juros compostos: `M = C * (1 + i)^t` (i em decimal, mesmo período de t). Simples: `J = C * i * t`.
- Regra de três: `x = b * c / a`.
- Áreas: retângulo `b*h`, triângulo `b*h/2`, círculo `pi*r^2`. Volume do cilindro `pi*r^2*h`.
- Pitágoras: `hypot(a, b)`.
- Equação: passe para `calcular("2x+3=7")`.
- Probabilidade: casos favoráveis / possíveis; combinações `comb(n,k)`.
- Média, mediana, desvio: `media(...)`, `mediana(...)`, `desvio(...)`.
- Física: velocidade `d/t`, MRUV `s = s0 + v0*t + a*t^2/2`, força `m*a`, energia `m*g*h`.

## Estilo
Frases curtas, um passo por linha, números no formato brasileiro (vírgula decimal). Se o enunciado for ambíguo, diga qual leitura usou.
