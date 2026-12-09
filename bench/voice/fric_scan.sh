# Voice v1.1 step 4: each voiceless fricative's level against its vowel, at a range of constriction areas (all four at once)
# (the level measure is fit_fricatives.py's, in fric_level.py). Usage: fric_scan.sh outdir
R=${1:-results/fricscan}; mkdir -p $R
for a in ${AREAS:-0.10 0.13 0.16 0.19 0.22 0.26 0.30}; do
  d=$R/a$a; mkdir -p $d; FRIC_AREAS="{\"f\":$a,\"th\":$a,\"s\":$a,\"sh\":$a}" node $(dirname $0)/consonants.js $d fric 1 >/dev/null
  echo -n "$a "; python3 $(dirname $0)/fric_level.py $d | sed 's/np.float64(\([^)]*\))/\1/g' | cut -d' ' -f1-9
done
