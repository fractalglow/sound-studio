#!/bin/sh
# Render a score and read it with every ear the studio has. usage: pass.sh dir stem "title" [dry|near|middle|mouth]
set -e; d=$1; s=$2; t=$3; where=$4; R=$(dirname "$0")/..
node $R/models/render_score.js $d/$s.score.json $d/$s.wav $where > $d/$s.render.txt
python3 $R/ear/read_piece.py $d/$s.wav $d/$s "$t" > /dev/null
python3 $R/ear/read_music.py $d/$s.wav $d/$s "$t" > /dev/null
python3 $R/ear/shadowmap.py $d/$s.wav $d/$s "$t" > /dev/null
python3 $R/ear/rays.py $d/$s.wav $d/$s "$t" > /dev/null
