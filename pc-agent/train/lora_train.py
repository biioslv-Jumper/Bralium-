#!/usr/bin/env python3
"""Treino LoRA (pesos de verdade) a partir das conversas aprovadas — chamado pelo agente do Rafa AI.

Requisitos no PC (uma vez):
  pip install torch transformers peft datasets accelerate safetensors
  - Placa AMD (RX 6600/7600): use o PyTorch com ROCm no Linux (pytorch.org → ROCm). Na RX 7600 pode ser
    preciso: export HSA_OVERRIDE_GFX_VERSION=11.0.0  (RX 6600: 10.3.0)
  - Sem placa compatível roda na CPU, mas fica MUITO lento (só para testes com poucos exemplos).

Saída: uma linha JSON por evento no stdout ({"evento": "passo", "passo": 10, "loss": 1.23, ...}),
e o adaptador em --saida (formato safetensors, que o Ollama aceita com ADAPTER para Llama/Mistral/Gemma).
"""
import argparse, json, math, os, sys, time

def say(**kw):
    print(json.dumps(kw, ensure_ascii=False), flush=True)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dados', required=True)
    ap.add_argument('--base', default='meta-llama/Llama-3.2-3B-Instruct')
    ap.add_argument('--saida', required=True)
    ap.add_argument('--epocas', type=float, default=2)
    ap.add_argument('--rank', type=int, default=16)
    ap.add_argument('--lr', type=float, default=2e-4)
    ap.add_argument('--max-tokens', type=int, default=1024)
    a = ap.parse_args()

    try:
        import torch
        from transformers import AutoTokenizer, AutoModelForCausalLM
        from peft import LoraConfig, get_peft_model
    except ImportError as e:
        say(evento='erro', erro=f'Falta instalar: {e.name}. Rode: pip install torch transformers peft datasets accelerate safetensors')
        sys.exit(2)

    dev = 'cuda' if torch.cuda.is_available() else 'cpu'  # ROCm também aparece como "cuda" no PyTorch
    say(evento='inicio', dispositivo=dev, gpu=(torch.cuda.get_device_name(0) if dev == 'cuda' else None), base=a.base)
    rows = [json.loads(l) for l in open(a.dados, encoding='utf-8') if l.strip()]
    if len(rows) < 5:
        say(evento='erro', erro=f'Poucos exemplos aprovados ({len(rows)}). Avalie mais respostas com 👍 antes de treinar pesos.')
        sys.exit(3)

    tok = AutoTokenizer.from_pretrained(a.base)
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token
    model = AutoModelForCausalLM.from_pretrained(a.base, torch_dtype=torch.bfloat16 if dev == 'cuda' else torch.float32)
    model.to(dev)
    model.gradient_checkpointing_enable()
    model = get_peft_model(model, LoraConfig(r=a.rank, lora_alpha=a.rank * 2, lora_dropout=0.05, task_type='CAUSAL_LM',
                                             target_modules=['q_proj', 'k_proj', 'v_proj', 'o_proj']))

    def encode(ex):
        msgs = ex['messages']
        full = tok.apply_chat_template(msgs, tokenize=False)
        prompt = tok.apply_chat_template(msgs[:-1], tokenize=False, add_generation_prompt=True)
        ids = tok(full, truncation=True, max_length=a.max_tokens)['input_ids']
        n_prompt = len(tok(prompt, truncation=True, max_length=a.max_tokens)['input_ids'])
        labels = [-100] * n_prompt + ids[n_prompt:]  # só aprende a resposta, não a pergunta
        return ids, labels[:len(ids)]

    data = [encode(r) for r in rows]
    # 10% para avaliação (se houver exemplos suficientes)
    n_eval = max(1, len(data) // 10) if len(data) >= 20 else 0
    ev, tr = data[:n_eval], data[n_eval:]
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=a.lr)
    total = max(1, math.ceil(len(tr) * a.epocas))
    say(evento='dados', treino=len(tr), avaliacao=len(ev), passos=total)

    def loss_of(ids, labels):
        x = torch.tensor([ids], device=dev); y = torch.tensor([labels], device=dev)
        return model(input_ids=x, labels=y).loss

    model.train(); t0 = time.time(); run = 0.0
    for step in range(total):
        ids, labels = tr[step % len(tr)]
        loss = loss_of(ids, labels)
        loss.backward(); opt.step(); opt.zero_grad()
        run = loss.item() if step == 0 else run * 0.9 + loss.item() * 0.1
        if step % 5 == 0 or step == total - 1:
            say(evento='passo', passo=step + 1, de=total, loss=round(run, 4), segundos=round(time.time() - t0, 1))

    eval_loss = None
    if ev:
        model.eval()
        with torch.no_grad():
            eval_loss = sum(loss_of(i, l).item() for i, l in ev) / len(ev)
    os.makedirs(a.saida, exist_ok=True)
    model.save_pretrained(a.saida)
    say(evento='fim', loss=round(run, 4), eval_loss=(round(eval_loss, 4) if eval_loss is not None else None), segundos=round(time.time() - t0, 1), saida=a.saida)

if __name__ == '__main__':
    main()
