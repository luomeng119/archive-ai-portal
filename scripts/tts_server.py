#!/usr/bin/env python3
"""
Qwen3-TTS FastAPI Server
基于 Qwen3-TTS 模型的本地语音合成服务

启动: python3 tts_server.py --port 8001
接口: POST /tts {"text": "...", "voice_id": "vivian", "speed": 1.0}
返回: {"success": true, "audio_url": "/tmp/tts_xxx.wav"}
"""

import argparse
import asyncio
import os
import tempfile
import time
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional

# 使用 qwen3-tts conda 环境的 Python
CONDA_PYTHON = "/home/lm-3/miniconda3/envs/qwen3-tts/bin/python3.12"
TTS_SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_tts_generate.py")

app = FastAPI(title="Qwen3-TTS Server", version="1.0.0")

class TTSRequest(BaseModel):
    text: str
    voice_id: str = "vivian"
    speed: float = 1.0


class TTSResponse(BaseModel):
    success: bool
    audio_url: Optional[str] = None
    message: Optional[str] = None
    duration_ms: Optional[int] = None


@app.get("/")
def root():
    return {"message": "Qwen3-TTS Server", "version": "1.0.0", "status": "running"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/tts", response_model=TTSResponse)
async def generate_tts(req: TTSRequest):
    """生成语音文件"""
    if not req.text or not req.text.strip():
        raise HTTPException(status_code=400, detail="text 不能为空")
    
    if len(req.text) > 2000:
        raise HTTPException(status_code=400, detail="text 长度不能超过2000字符")
    
    # 输出文件路径
    output_path = f"/tmp/tts_{int(time.time()*1000)}.wav"
    
    start = time.time()
    
    try:
        # 调用子进程生成 TTS（使用 conda 环境中的 Python）
        import subprocess
        result = subprocess.run(
            [CONDA_PYTHON, TTS_SCRIPT,
             "--text", req.text,
             "--voice", req.voice_id,
             "--speed", str(req.speed),
             "--output", output_path],
            capture_output=True,
            text=True,
            timeout=120
        )
        
        if result.returncode != 0:
            raise RuntimeError(f"TTS 生成失败: {result.stderr}")
        
        elapsed = int((time.time() - start) * 1000)
        
        if not os.path.exists(output_path):
            raise RuntimeError("TTS 文件未生成")
        
        return TTSResponse(
            success=True,
            audio_url=output_path,
            duration_ms=elapsed
        )
        
    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=504, detail="TTS 生成超时(>120s)")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/voices")
def list_voices():
    """可用音色列表"""
    return {
        "voices": [
            {"id": "vivian", "name": "薇薇安（女声）", "lang": "zh-CN", "default": True},
            {"id": "serena", "name": "瑟琳娜（女声）", "lang": "zh-CN"},
            {"id": "uncle_fu", "name": "傅叔叔（男声）", "lang": "zh-CN"},
            {"id": "dylan", "name": "迪伦（男声）", "lang": "zh-CN"},
            {"id": "eric", "name": "埃里克（男声）", "lang": "zh-CN"},
        ],
        "engine": "qwen3-tts",
        "gpu": True
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Qwen3-TTS Server")
    parser.add_argument("--port", type=int, default=8001, help="服务端口 (default: 8001)")
    parser.add_argument("--host", default="0.0.0.0", help="监听地址")
    args = parser.parse_args()
    
    print(f"🎤 Qwen3-TTS Server starting on http://{args.host}:{args.port}")
    print(f"   GPU: RTX 4090 | Engine: qwen3-tts")
    
    uvicorn(app, host=args.host, port=args.port)
