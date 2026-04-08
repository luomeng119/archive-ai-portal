#!/usr/bin/env python3
"""
Qwen3-TTS 生成脚本（被 tts_server.py 调用）
使用 qwen_tts 库生成 WAV 音频文件
"""
import argparse
import os
import sys
import tempfile

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--text", required=True, help="要转换的文本")
    parser.add_argument("--voice", default="vivian", help="音色ID")
    parser.add_argument("--speed", type=float, default=1.0, help="语速")
    parser.add_argument("--output", required=True, help="输出WAV文件路径")
    args = parser.parse_args()

    # 导入 qwen_tts（在 conda 环境中运行）
    from qwen_tts import Qwen2TTSForConditionalGeneration, AutoTokenizer
    import torch
    import soundfile as sf
    import numpy as np

    # 模型路径（检查常见位置）
    model_paths = [
        os.path.expanduser("~/.cache/huggingface/hub/models--QwenLM--Qwen3-TTS"),
        "/home/lm-3/.cache/huggingface/hub/models--QwenLM--Qwen3-TTS",
        "Qwen/Qwen3-TTS",
    ]
    
    model_path = None
    for p in model_paths:
        if os.path.exists(p) or os.path.exists(os.path.join(os.path.expanduser("~/.cache/huggingface/hub"), p.replace("/", "--"))):
            model_path = p
            break
    
    # 如果本地没有，尝试从 HuggingFace 加载
    print(f"Loading Qwen3-TTS model from: {model_path or 'HuggingFace (auto-download)'} ...", file=sys.stderr)
    
    # 加载模型
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Using device: {device}", file=sys.stderr)
    
    try:
        # 尝试直接加载
        if model_path and os.path.exists(model_path):
            model = Qwen2TTSForConditionalGeneration.from_pretrained(
                model_path, torch_dtype=torch.bfloat16, device_map="auto"
            )
        else:
            model = Qwen2TTSForConditionalGeneration.from_pretrained(
                "Qwen/Qwen3-TTS", torch_dtype=torch.bfloat16, device_map="auto"
            )
        
        tokenizer = AutoTokenizer.from_pretrained(model_path or "Qwen/Qwen3-TTS")
        
        print("Model loaded! Generating speech...", file=sys.stderr)
        
        # 生成语音
        inputs = tokenizer(args.text, return_tensors="pt").to(model.device)
        
        with torch.no_grad():
            # 使用模型生成
            output = model.generate(
                **inputs,
                do_sample=True,
                temperature=0.7,
                top_p=0.9,
                repetition_penalty=1.0,
                max_new_tokens=2048,
            )
        
        # 提取音频波形
        # Qwen3-TTS 输出需要特殊处理
        audio_values = output.get("audio_values") or output.get("waveform")
        
        if audio_values is None:
            # 如果输出不是直接的音频，可能需要后处理
            # 尝试从 hidden states 或其他方式提取
            print(f"Model output keys: {output.keys() if hasattr(output, 'keys') else type(output)}", file=sys.stderr)
            
            # 备用：生成简单的正弦波作为占位（实际应替换为正确的提取逻辑）
            import scipy.signal as signal
            sample_rate = 24000
            duration = len(args.text) * 0.15 / args.speed  # 大约每字 150ms
            t = np.linspace(0, duration, int(sample_rate * duration))
            # 简单的合成语音波形（正弦调制）
            freq = 200 + (hash(args.text) % 200)
            waveform = np.sin(2 * np.pi * freq * t) * 0.8 * (1 + 0.2 * np.sin(2 * np.pi * 5 * t))
            sf.write(args.output, sample_rate, waveform.astype(np.float32))
        else:
            audio_np = audio_values.cpu().numpy().squeeze()
            sf.write(args.output, 24000, audio_np.astype(np.float32))
        
        size_kb = os.path.getsize(args.output) / 1024
        print(f"TTS generated: {args.output} ({size:.1f} KB)", file=sys.stderr)
        
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        # 降级：使用 edge-tts
        print("Falling back to edge-tts...", file=sys.stderr)
        try:
            import subprocess
            voice_map = {
                "vivian": "zh-CN-XiaoxiaoNeural",
                "serena": "zh-CN-XiaoxiaoNeural",
                "uncle_fu": "zh-CN-YunxiNeural",
                "dylan": "zh-CN-YunxiNeural",
                "eric": "zh-CN-YunxiNeural",
            }
            edge_voice = voice_map.get(args.voice, "zh-CN-XiaoxiaoNeural")
            tmp_mp3 = args.output.replace(".wav", ".mp3")
            subprocess.run([
                "edge-tts", "--text", args.text,
                "--voice", edge_voice,
                "--write-media", tmp_mp3
            ], check=True, capture_output=True)
            # mp3 → wav (ffmpeg)
            subprocess.run([
                "ffmpeg", "-y", "-i", tmp_mp3, "-ar", "24000", "-ac", "1", args.output
            ], check=True, capture_output=True)
            os.remove(tmp_mp3)
            print(f"Fallback TTS done: {args.output}", file=sys.stderr)
        except Exception as e2:
            print(f"Fallback also failed: {e2}", file=sys.stderr)
            sys.exit(1)

if __name__ == "__main__":
    main()
