#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
swiftc -O Explainer.swift -o "$work/render"
"$work/render" 0 1500 | ffmpeg -loglevel error -y -f rawvideo -pixel_format bgra -video_size 1920x1080 -framerate 30 -i - -an -vf 'scale=out_color_matrix=bt709:out_range=tv' -c:v libx264 -threads 10 -crf 17 -preset medium -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$work/how-orcira-works.mp4"
mv "$work/how-orcira-works.mp4" ../../public/assets/motion/
