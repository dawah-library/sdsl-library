---
name: ffmpeg-recipes
description: وصفات FFmpeg المجرَّبة لخطوط فيديو المكتبة: ضخ إطارات Playwright إلى ffmpeg، مزج الراوي والمؤثرات بأزمنة، تسوية الجهارة، الانتقالات xfade، القص والتحويل بين المقاسات، استخراج اللقطات والشبكات. استعمله عند كتابة أو إصلاح أي أمر ffmpeg في tools/.
---

# وصفات FFmpeg

```bash
# ١) إطارات JPEG من المتصفح عبر الأنبوب (motion-render.js)
ffmpeg -y -f image2pipe -c:v mjpeg -framerate 30 -i - -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -movflags +faststart out.mp4

# ٢) مزج راوٍ بمواضع ومؤثرات على خط زمني بطول الفيديو (motion-video.py mix)
ffmpeg -f lavfi -t 30 -i anullsrc=r=44100:cl=stereo -i v0.wav -i pop.wav \
  -filter_complex "[1:a]aresample=44100,aformat=channel_layouts=stereo,adelay=350|350[a1];[2:a]adelay=2100|2100[a2];[0:a][a1][a2]amix=inputs=3:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[m]" \
  -map "[m]" -c:a aac -b:a 160k out.m4a

# ٣) دمج الصورة والصوت بلا إعادة ترميز
ffmpeg -i v.mp4 -i a.m4a -map 0:v -map 1:a -c copy -shortest -movflags +faststart final.mp4

# ٤) مؤثر هوائي (لا نغمة)
ffmpeg -f lavfi -i "anoisesrc=color=pink:amplitude=0.6:d=0.55" -af "highpass=f=250,lowpass=f=3800,afade=t=in:d=0.28:curve=qsin,afade=t=out:st=0.28:d=0.27,volume=0.22" whoosh.wav

# ٥) انتقالات بين مقاطع جاهزة (book-video.py join)
ffmpeg -i a.mp4 -i b.mp4 -filter_complex "[0:v][1:v]xfade=transition=smoothleft:duration=0.7:offset=4.3[v];[0:a][1:a]acrossfade=d=0.7[a]" -map "[v]" -map "[a]" out.mp4

# ٦) لقطة وشبكة لقطات
ffmpeg -ss 2.5 -i out.mp4 -frames:v 1 still.jpg
ffmpeg -i out.mp4 -vf "fps=1/3,scale=360:-1,tile=4x2" sheet.png

# ٧) الجهارة والمدة والمواصفات
ffmpeg -i out.mp4 -af ebur128 -f null - 2>&1 | grep -A3 Integrated
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,pix_fmt out.mp4

# ٨) تحويل أفقي إلى عمودي بحواف ضبابية (لمقطع جاهز لا يُعاد تصييره)
ffmpeg -i in.mp4 -filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30[bg];[0:v]scale=1080:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2" -c:a copy out916.mp4
```
ملاحظات: `normalize=0` في amix ضروري وإلا خفت الراوي بعدد المدخلات؛ `-movflags +faststart` للتشغيل في المتصفح قبل اكتمال التنزيل؛ Safari على iPhone يحتاج `yuv420p` ونوع `video/mp4` (ممر `functions/au`).
