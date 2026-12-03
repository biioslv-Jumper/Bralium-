#!/usr/bin/env bash
# Rafa AI — prepara o servidor grátis da Oracle Cloud (Ubuntu, ARM) como RESERVA dos PCs:
#   • cérebro reserva (Ollama com um modelo pequeno) para o chat quando os PCs estiverem desligados
#   • agente do Rafa AI com o papel "3d" (divide as tarefas 3D com os PCs)
#   • endereço HTTPS privado pelo Tailscale (nada fica aberto na internet)
#
# Uso (no servidor, depois de entrar por SSH):
#   curl -fsSL https://rafa-studio-ai.vercel.app/oracle-setup.sh -o oracle-setup.sh
#   bash oracle-setup.sh CODIGO-DO-PAINEL            # CODIGO: painel → PCs e tarefas → Gerar código
#   MODELO=qwen2.5:1.5b bash oracle-setup.sh CODIGO  # (opcional) modelo menor = respostas mais rápidas
set -euo pipefail

CODIGO="${1:-}"
MODELO="${MODELO:-qwen2.5:3b}"
APP="https://rafa-studio-ai.vercel.app"
say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

if [ "$(id -u)" -eq 0 ]; then SUDO=""; else SUDO="sudo"; fi

say "1/6 Atualizando o sistema e instalando o básico"
$SUDO apt-get update -y
$SUDO apt-get install -y curl ca-certificates nodejs ffmpeg
node -e 'const [a]=process.versions.node.split(".").map(Number); if (a < 18) { console.error("Node 18+ necessário"); process.exit(1) }'

say "2/6 Instalando o Ollama (cérebro reserva)"
if ! command -v ollama >/dev/null; then curl -fsSL https://ollama.com/install.sh | sh; fi
$SUDO mkdir -p /etc/systemd/system/ollama.service.d
$SUDO tee /etc/systemd/system/ollama.service.d/rafa.conf >/dev/null <<'EOF'
[Service]
Environment="OLLAMA_HOST=127.0.0.1:11434"
Environment="OLLAMA_ORIGINS=*"
Environment="OLLAMA_KEEP_ALIVE=24h"
Environment="OLLAMA_NUM_PARALLEL=1"
EOF
$SUDO systemctl daemon-reload
$SUDO systemctl enable --now ollama
$SUDO systemctl restart ollama
sleep 3

say "3/6 Baixando o modelo $MODELO (pode levar alguns minutos)"
ollama pull "$MODELO"
echo "Teste rápido:"; ollama run "$MODELO" "Responda só: oi, estou pronto." || true

say "4/6 Instalando o agente do Rafa AI"
$SUDO mkdir -p /opt/rafa-agent /var/lib/rafa-agent
$SUDO curl -fsSL "$APP/rafa-agent.js" -o /opt/rafa-agent/rafa-agent.js
id rafa-agent >/dev/null 2>&1 || $SUDO useradd --system --home /var/lib/rafa-agent --shell /usr/sbin/nologin rafa-agent
$SUDO chown -R rafa-agent:rafa-agent /var/lib/rafa-agent
if [ -n "$CODIGO" ]; then
  $SUDO -u rafa-agent env RAFA_AGENT_HOME=/var/lib/rafa-agent node /opt/rafa-agent/rafa-agent.js --parear "$CODIGO" --nome oracle --papeis 3d
fi
$SUDO tee /etc/systemd/system/rafa-agent.service >/dev/null <<EOF
[Unit]
Description=Rafa AI - agente (reserva na Oracle)
After=network-online.target ollama.service
Wants=network-online.target

[Service]
User=rafa-agent
Environment=RAFA_AGENT_HOME=/var/lib/rafa-agent
ExecStart=/usr/bin/node /opt/rafa-agent/rafa-agent.js --papeis 3d --cerebro http://127.0.0.1:11434 --modelo $MODELO
Restart=always
RestartSec=15
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/rafa-agent
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF
$SUDO systemctl daemon-reload
if [ -f /var/lib/rafa-agent/config.json ] && grep -q token /var/lib/rafa-agent/config.json; then
  $SUDO systemctl enable --now rafa-agent
  $SUDO systemctl restart rafa-agent
else
  echo "Agente instalado, mas ainda não pareado. Gere um código no painel e rode de novo: bash oracle-setup.sh CODIGO"
fi

say "5/6 Instalando o Tailscale (endereço HTTPS privado)"
if ! command -v tailscale >/dev/null; then curl -fsSL https://tailscale.com/install.sh | sh; fi
if ! tailscale status >/dev/null 2>&1; then
  echo "Abra o link que aparecer abaixo e entre com a MESMA conta do Tailscale dos seus PCs/celular:"
  $SUDO tailscale up --hostname rafa-oracle
fi
$SUDO tailscale serve --bg 11434

say "6/6 Pronto!"
URL="$(tailscale serve status 2>/dev/null | grep -o 'https://[^ ]*' | head -1 || true)"
echo "Endereço da reserva: ${URL:-veja com: tailscale serve status}"
echo "No chat do Rafa AI: Conectar cérebro → Reserva na nuvem → Endereço = esse link, Modelo = $MODELO → Testar → Salvar."
echo "Estado do agente: sudo systemctl status rafa-agent   |   registros: journalctl -u rafa-agent -f"
