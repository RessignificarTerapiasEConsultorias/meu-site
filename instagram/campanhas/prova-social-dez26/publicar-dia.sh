#!/bin/bash
# Uso: publicar-dia.sh <chave-card> <driveFileId> <HHMM card1> <HHMM video> <HHMM cta>
# Ex.: publicar-dia.sh 21dez-barbara 1HDQe1-h5ICCHCXrhU3YFMNvtFM9V7c_S 1215 1217 1220
# Pré-requisito: o vídeo no Drive já aberto como "qualquer pessoa com o link".
# Publica 1 story por vez; se algo falhar, PARA (sem nova tentativa).
set -u
K=$1; ID=$2; T1=$3; T2=$4; T3=$5
R=repos/RessignificarTerapiasEConsultorias/meu-site
RAW=https://raw.githubusercontent.com/RessignificarTerapiasEConsultorias/meu-site/claude/wonderful-shannon-5myzk3/instagram/campanhas/prova-social-dez26/cards
V="https://drive.usercontent.google.com/download?id=$ID&export=download&confirm=t&f=.mp4"
now(){ TZ=America/Recife date +%H%M; }
esperar(){ while [ "$(now)" -lt "$1" ]; do sleep 5; done; }
ct=$(curl -sIL -m 30 "$V" | grep -i '^content-type' | tail -1 | tr -d '\r')
echo "video: $ct"; echo "$ct" | grep -qi 'video/mp4' || { echo "PAROU: link do Drive não entrega video/mp4 (está aberto?)"; exit 1; }
for u in "$RAW/$K-1-contexto.jpg" "$RAW/$K-3-cta.jpg"; do c=$(curl -s -o /dev/null -w '%{http_code}' -I "$u"); [ "$c" = 200 ] || { echo "PAROU: card $u -> $c"; exit 1; }; done
TYPE=story MEDIA_URLS="$V" DRY_RUN=true node "$(dirname "$0")/../../publish.mjs" | tail -1 | grep -q 'Simulação concluída' || { echo "PAROU: simulação do vídeo falhou"; exit 1; }
pub(){ # $1=url $2=rotulo
  prev=$(gh api "$R/actions/workflows/instagram-publish.yml/runs?per_page=1" --jq '.workflow_runs[0].id')
  gh api -X POST $R/actions/workflows/instagram-publish.yml/dispatches -f ref=claude/wonderful-shannon-5myzk3 -f 'inputs[type]=story' -f "inputs[media_urls]=$1" -f 'inputs[dry_run]=false' || { echo "PAROU: dispatch $2"; exit 1; }
  id=$prev; for i in $(seq 1 30); do sleep 4; id=$(gh api "$R/actions/workflows/instagram-publish.yml/runs?per_page=1" --jq '.workflow_runs[0].id'); [ "$id" != "$prev" ] && break; done
  for i in $(seq 1 90); do st=$(gh api $R/actions/runs/$id --jq '.status+" "+(.conclusion//"")'); [[ $st == completed* ]] && break; sleep 5; done
  line=""; for j in 1 2 3 4 5 6; do line=$(gh api $R/actions/runs/$id/logs 2>/dev/null | funzip 2>/dev/null | grep -o "PUBLICADO.*" | head -1); [ -n "$line" ] && break; sleep 10; done
  echo "[$2] run=$id $st | $line"
  [[ $st == "completed success" && -n $line ]] || { echo "PAROU em $2"; exit 1; }
}
esperar $T1; pub "$RAW/$K-1-contexto.jpg" "1 contexto"
esperar $T2; pub "$V" "2 video"
esperar $T3; pub "$RAW/$K-3-cta.jpg" "3 cta"
echo FIM
