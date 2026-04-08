import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execAsync = promisify(exec);

/**
 * TTS API - 文本转语音
 * 
 * POST /api/tts
 * Body: { text: string, voice?: string }
 * 
 * 返回: audio/mp3 文件流（或 JSON 错误）
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const text = body.text?.trim();

    if (!text || text.length === 0) {
      return NextResponse.json({ error: 'text is required' }, { status: 400 });
    }

    if (text.length > 2000) {
      return NextResponse.json({ error: 'text too long (max 2000 chars)' }, { status: 400 });
    }

    const voice = body.voice || 'zh-CN-XiaoxiaoNeural'; // 默认女声

    // 使用 edge-tts 生成语音
    const tmpDir = '/tmp/archive-ai-tts';
    const outputFile = path.join(tmpDir, `tts-${Date.now()}.mp3`);

    // 确保临时目录存在
    await execAsync(`mkdir -p "${tmpDir}"`).catch(() => {});

    // 调用 edge-tts
    const cmd = `edge-tts --text "${text.replace(/"/g, '\\"')}" --voice "${voice}" --write-media "${outputFile}"`;
    
    const startTime = Date.now();
    const { stdout, stderr } = await execAsync(cmd, {
      timeout: 30000,
      maxBuffer: 10 * 1024 * 1024,
    });
    const elapsed = Date.now() - startTime;

    // 检查文件是否生成成功
    const fs = await import('fs');
    if (!fs.existsSync(outputFile)) {
      console.error('[TTS] edge-tts failed:', stderr);
      return NextResponse.json({ error: 'TTS generation failed', detail: stderr }, { status: 500 });
    }

    const fileBuffer = fs.readFileSync(outputFile);

    // 异步清理临时文件（不阻塞响应）
    setTimeout(() => {
      try { fs.unlinkSync(outputFile); } catch (_) {}
    }, 60000);

    if (process.env.NODE_ENV === 'development') console.log(`[TTS] Generated ${fileBuffer.length} bytes in ${elapsed}ms, text="${text.substring(0, 50)}..."`);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(fileBuffer.length),
        'Cache-Control': 'no-cache',
        'X-TTS-Voice': voice,
        'X-TTS-Duration': `${elapsed}ms`,
      },
    });

  } catch (error: any) {
    console.error('[TTS] Error:', error);
    
    // 超时处理
    if (error.code === 'ETIMEDOUT' || error.signal === 'SIGTERM') {
      return NextResponse.json({ error: 'TTS generation timeout (>30s)' }, { status: 504 });
    }

    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 },
    );
  }
}

// GET 方法返回可用音色列表
export async function GET() {
  return NextResponse.json({
    voices: [
      { id: 'zh-CN-XiaoxiaoNeural', name: '晓晓（女）', lang: 'zh-CN', gender: 'Female', default: true },
      { id: 'zh-CN-YunxiNeural', name: '云希（男）', lang: 'zh-CN', gender: 'Male' },
      { id: 'zh-CN-YunjianNeural', name: '云健（男）', lang: 'zh-CN', gender: 'Male' },
      { id: 'zh-CN-XiaoyiNeural', name: '晓伊（女）', lang: 'zh-CN', gender: 'Female' },
      { id: 'zh-CN-XiaochenNeural', name: '晓辰（男）', lang: 'zh-CN', gender: 'Male' },
      { id: 'zh-CN-XiaohanNeural', name: '晓涵（女）', lang: 'zh-CN', gender: 'Female' },
      { id: 'zh-CN-XiaomengNeural', name: '晓梦（女）', lang: 'zh-CN', gender: 'Female' },
      { id: 'zh-CN-XiaoshuangNeural', name: '晓双（女）', lang: 'zh-CN', gender: 'Female' },
      { id: 'zh-CN-XiaoqiuNeural', name: '晓秋（女）', lang: 'zh-CN', gender: 'Female' },
      { id: 'zh-CN-XiaoruiNeural', name: '晓睿（女）', lang: 'zh-CN', gender: 'Female' },
    ],
    engine: 'edge-tts',
    note: 'Qwen TTS 可通过环境变量 QWEN_TTS_API 启用',
  });
}
