import json
import os
import sys
import bpy

# Usage: blender -b --python encode_mp4_blender.py -- <encode_jobs.json>
argv = sys.argv[sys.argv.index("--") + 1 :]
manifest_path = argv[0]

with open(manifest_path, "r", encoding="utf-8") as f:
    jobs = json.load(f)

scene = bpy.context.scene
# КРИТИЧНО: Standard вместо AgX, чтобы чистый белый #FFFFFF оставался белым, а не серым!
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0

scene.render.image_settings.media_type = "VIDEO"
scene.render.ffmpeg.format = "MPEG4"
scene.render.ffmpeg.codec = "H264"
scene.render.ffmpeg.constant_rate_factor = "HIGH"
scene.render.ffmpeg.ffmpeg_preset = "GOOD"
scene.render.ffmpeg.audio_codec = "AAC"
scene.render.ffmpeg.audio_bitrate = 192

if not scene.sequence_editor:
    scene.sequence_editor_create()

for job in jobs:
    frames_dir = job["frames"]
    audio_path = job["audio"]
    out_mp4 = job["out"]
    width = int(job["w"])
    height = int(job["h"])
    fps = int(job["fps"])

    files = sorted([f for f in os.listdir(frames_dir) if f.endswith(".png")])
    if not files:
        raise RuntimeError(f"No PNG frames in {frames_dir}")

    for strip in list(scene.sequence_editor.strips):
        scene.sequence_editor.strips.remove(strip)

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.frame_start = 1
    scene.frame_end = len(files)
    scene.render.filepath = out_mp4

    seq = scene.sequence_editor.strips.new_image(
        name="Frames",
        filepath=os.path.join(frames_dir, files[0]),
        channel=1,
        frame_start=1,
    )
    for fn in files[1:]:
        seq.elements.append(fn)

    if audio_path and os.path.exists(audio_path):
        snd = scene.sequence_editor.strips.new_sound(
            name="Music",
            filepath=audio_path,
            channel=2,
            frame_start=1,
        )
        snd.volume = 0.85

    bpy.ops.render.render(animation=True)
    print(f"ENCODED_OK: {out_mp4} ({len(files)} frames)")
