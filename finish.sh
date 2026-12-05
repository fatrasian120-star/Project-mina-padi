#!/usr/bin/env bash
# frames/ + mix_raw.wav -> out/video.mp4 (one linear gain to about -14 LUFS, limiter at -1 dBFS)
set -e; mkdir -p out
I=$(ffmpeg -i mix_raw.wav -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
G=$(python3 -c "print(-14-($I))")
ffmpeg -v error -y -framerate 30 -i frames/f%04d.jpg -i mix_raw.wav -af "volume=${G}dB,alimiter=limit=0.89:level=false" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -ac 2 -shortest -movflags +faststart out/Orderan-Kuburan.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 out/Orderan-Kuburan.mp4
