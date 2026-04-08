/**
 * Live2D 口型同步 — 纯浏览器实现（无需 WASM）
 * 
 * 使用 Web Audio API AnalyserNode 分析音频音量 → 驱动嘴型张合
 * 不依赖外部 wLipSync 包（避免 webpack WASM 兼容问题）
 */

export interface TTSLipSyncPlayer {
  /** 播放音频 URL 并驱动口型 */
  play: (audioUrl: string) => Promise<void>;
  /** 停止播放 */
  stop: () => void;
  /** 获取当前嘴型张合度 (0-1) */
  getMouthOpen: () => number;
  /** 是否正在播放 */
  isPlaying: () => boolean;
}

/**
 * 创建 TTS 口型同步播放器
 * 
 * 原理：
 * 1. AudioContext + AnalyserNode 分析音频频谱
 * 2. 取平均音量作为嘴型张合度
 * 3. 平滑过渡避免抖动
 */
export function createTTSLipSyncPlayer(): TTSLipSyncPlayer {
  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let audioElement: HTMLAudioElement | null = null;
  let sourceNode: MediaElementAudioSourceNode | null = null;
  let playing = false;

  // 平滑参数
  let smoothedMouth = 0;
  const SMOOTH_FACTOR = 0.15; // 平滑系数（越小越平滑）
  const DATA_ARRAY = new Uint8Array(128);

  const ensureContext = () => {
    if (!audioContext) {
      audioContext = new AudioContext();
    }
    if (!analyser) {
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256; // 频率 bin 数量
      analyser.smoothingTimeConstant = 0.3; // 内部平滑
    }
  };

  const play = async (audioUrl: string) => {
    ensureContext();
    stop();

    audioElement = new Audio(audioUrl);
    audioElement.crossOrigin = 'anonymous';

    if (audioContext && analyser) {
      try {
        sourceNode = audioContext.createMediaElementSource(audioElement);
        sourceNode.connect(analyser);
        analyser.connect(audioContext.destination);
      } catch (e) {
        console.warn('[LipSync] 音频路由失败:', e);
        // 回退：直接播放（无口型）
      }
    }

    playing = true;
    smoothedMouth = 0;

    return new Promise<void>((resolve) => {
      if (audioElement) {
        audioElement.onended = () => { playing = false; resolve(); };
        audioElement.onerror = (e) => { playing = false; resolve(); };
        audioElement.play().then(() => resolve()).catch(() => resolve());
      } else {
        resolve();
      }
    });
  };

  const stop = () => {
    if (audioElement) {
      audioElement.pause();
      audioElement.src = '';
      audioElement = null;
    }
    if (sourceNode) {
      try { sourceNode.disconnect(); } catch (_) {}
      sourceNode = null;
    }
    playing = false;
    smoothedMouth = 0;
  };

  /**
   * 获取当前嘴型张合度 (0~1)
   * 基于音频音量分析，带平滑处理
   */
  const getMouthOpen = (): number => {
    if (!analyser || !playing) {
      // 未播放时缓慢闭合
      smoothedMouth *= 0.9;
      return Math.max(0, smoothedMouth);
    }

    analyser.getByteFrequencyData(DATA_ARRAY);

    // 计算平均音量 (0-255 → 0-1)
    let sum = 0;
    for (let i = 0; i < DATA_ARRAY.length; i++) {
      sum += DATA_ARRAY[i];
    }
    const avgVolume = sum / DATA_ARRAY.length / 255;

    // 映射到嘴型范围：需要一定音量才开始张嘴
    const threshold = 0.02; // 静音阈值
    const rawMouth = avgVolume > threshold 
      ? Math.min(1, (avgVolume - threshold) * 3.0) // 放大系数
      : 0;

    // 指数平滑
    smoothedMouth += (rawMouth - smoothedMouth) * SMOOTH_FACTOR;

    return smoothedMouth;
  };

  const isPlayingFn = () => playing;

  return { play, stop, getMouthOpen, isPlaying: isPlayingFn };
}
