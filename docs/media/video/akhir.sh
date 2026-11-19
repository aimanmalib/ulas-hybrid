#!/usr/bin/env bash
# P8: after `vp bunyi` + `vp gabung`: renormalise the narration mix to the PELAN target (-16.5 LUFS integrated, true peak -2 dBTP;
# the vp kit writes -14), measure it with ffmpeg ebur128, copy the final MP4 to the owner's drop folder, and cut the 10 s README GIF.
#   bash docs/media/video/akhir.sh <yyyymmdd>
set -euo pipefail
cd "$(dirname "$0")"
tarikh="$1"
masuk=keluar/ulas-demo-16x9-tanpa-muzik.mp4
akhir="keluar/ulas-video-${tarikh}.mp4"
ukur=$(ffmpeg -hide_banner -nostats -i "$masuk" -af loudnorm=I=-16.5:TP=-2:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
ii=$(jq -r .input_i <<<"$ukur"); itp=$(jq -r .input_tp <<<"$ukur"); ilra=$(jq -r .input_lra <<<"$ukur"); ith=$(jq -r .input_thresh <<<"$ukur")
ffmpeg -hide_banner -v error -y -i "$masuk" -c:v copy -af "loudnorm=I=-16.5:TP=-2:LRA=11:measured_I=$ii:measured_TP=$itp:measured_LRA=$ilra:measured_thresh=$ith:linear=true,aresample=48000" \
  -c:a aac -b:a 192k -movflags +faststart "$akhir"
echo "durasi_s=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$akhir")"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,sample_rate,bit_rate -of compact "$akhir"
# The AAC bit rate is a target (-b:a 192k); the encoder settles lower on speech. Report the measured stream bit_rate, not the target.
ffmpeg -hide_banner -nostats -i "$akhir" -filter_complex ebur128=peak=true -f null - 2>&1 | sed -n '/Summary:/,$p'
cp "$akhir" "${VIDEO_OUT:-.}/ulas-video-${tarikh}.mp4"
ffmpeg -hide_banner -v error -y -ss 66 -t 10 -i "$akhir" -vf "fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" ../ulas-demo.gif
ls -la ../ulas-demo.gif "${VIDEO_OUT:-.}/ulas-video-${tarikh}.mp4"
