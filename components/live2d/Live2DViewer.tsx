'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { detectEmotion, applyEmotionParams, EMOTION_MAP, type Emotion } from './Emotions';
import { setScene as setLive2DScene, getScene, type Scene, SCENE_CONFIGS } from '@/lib/live2d/scene-manager';

// ====== WebGL 检测 ======
function hasWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl') ||
      canvas.getContext('webgl2')
    );
  } catch {
    return false;
  }
}

// 动态导入，避免 SSR 问题
const loadPixiAndLive2D = async () => {
  await loadCubismCore();
  const PIXI = await import('pixi.js');
  const { Live2DModel } = await import('pixi-live2d-display/cubism4');
  Live2DModel.registerTicker(PIXI.Ticker);
  return { PIXI, Live2DModel };
};

interface Live2DViewerProps {
  modelPath: string;
  width?: number;
  height?: number;
  backgroundColor?: number;
  scale?: number;
  onMotionStart?: (motionName: string) => void;
  onClick?: () => void;
  autoIdle?: boolean;
  debug?: boolean;
  /** 当前情绪，外部设置后驱动表情变化 */
  emotion?: Emotion;
  /** 口型张合度 (0~1)，由外部 LipSync 驱动 */
  mouthOpen?: number;
  /** 当前场景（自动切换表情/眼球/呼吸），优先级高于 emotion */
  scene?: Scene;
}

function loadCubismCore(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as any).Live2DCubismCore) { resolve(); return; }
    const script = document.createElement('script');
    script.src = '/libs/live2dcubismcore.min.js';
    script.onload = () => {
      requestAnimationFrame(() => {
        (window as any).Live2DCubismCore ? resolve() : reject(new Error('Live2DCubismCore not found'));
      });
    };
    script.onerror = () => reject(new Error('Failed to load Cubism Core'));
    document.head.appendChild(script);
  });
}

// ====== 自动眨眼控制器 ======
class AutoBlinkController {
  private phase: 'idle' | 'closing' | 'opening' = 'idle';
  private progress = 0;
  private delayMs = 3000;
  private readonly minDelay = 2000;
  private readonly maxDelay = 6000;
  private readonly closeDuration = 120;
  private readonly openDuration = 160;

  constructor() { this.resetDelay(); }
  private resetDelay() { this.delayMs = this.minDelay + Math.random() * (this.maxDelay - this.minDelay); }

  update(dt: number): { eyeLOpen: number; eyeROpen: number } | null {
    if (this.phase === 'idle') {
      this.delayMs -= dt;
      if (this.delayMs <= 0) { this.phase = 'closing'; this.progress = 0; }
      return null;
    }
    if (this.phase === 'closing') {
      this.progress = Math.min(1, this.progress + dt / this.closeDuration);
      const v = 1 - this.progress;
      if (this.progress >= 1) { this.phase = 'opening'; this.progress = 0; }
      return { eyeLOpen: v, eyeROpen: v };
    }
    this.progress = Math.min(1, this.progress + dt / this.openDuration);
    const v = this.progress;
    if (this.progress >= 1) { this.phase = 'idle'; this.progress = 0; this.resetDelay(); }
    return { eyeLOpen: v, eyeROpen: v };
  }
}

// ====== 呼吸控制器 ======
class BreathController {
  private time = 0;
  update(dt: number): number {
    this.time += dt;
    return Math.sin((this.time % 3500) / 3500 * Math.PI * 2) * 1.5;
  }
}

// ====== 空闲眼球漫游控制器 ======
// 当鼠标不在容器内时，眼球会缓慢随机移动，模拟自然注视
class IdleEyeFocusController {
  private targetX = 0;   // 目标 X (-1~1)
  private targetY = 0;   // 目标 Y (-1~1)
  private currentX = 0;  // 当前 X
  private currentY = 0;  // 当前 Y
  private timer = 0;
  private readonly changeInterval = 2500; // 每2.5秒换一个目标点
  private readonly maxAngle = 25;         // 最大偏移角度
  private readonly lerpSpeed = 0.02;      // 平滑过渡速度
  private active = true;                  // 是否处于空闲状态（无鼠标交互）

  /** 鼠标进入容器时暂停漫游 */
  pause() { this.active = false; }
  /** 鼠标离开容器时恢复漫游 */
  resume() { this.active = true; this.timer = this.changeInterval; } // 立即开始新的目标

  update(dt: number): { eyeBallX: number; eyeBallY: number } | null {
    if (!this.active) return null;

    this.timer -= dt;
    if (this.timer <= 0) {
      // 选择新的随机目标点（偏向中心区域，更自然）
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.3 + Math.random() * 0.6; // 0.3~0.9，偶尔看远处
      this.targetX = Math.cos(angle) * radius;
      this.targetY = Math.sin(angle) * radius * 0.6; // Y轴范围小一点（上下自然范围小）
      this.timer = this.changeInterval + Math.random() * 2000; // 2.5~4.5秒
    }

    // 平滑过渡到目标
    this.currentX += (this.targetX - this.currentX) * this.lerpSpeed;
    this.currentY += (this.targetY - this.currentY) * this.lerpSpeed;

    return {
      eyeBallX: this.currentX * this.maxAngle,
      eyeBallY: this.currentY * this.maxAngle,
    };
  }
}

// ====== BeatSync 节奏同步控制器 ======
// 模拟说话时的头部和身体微动，让数字人看起来在"说话"
class BeatSyncController {
  private time = 0;
  private active = false;
  private intensity = 0; // 0~1, 当前强度（平滑过渡）
  private readonly fadeIn = 300;   // 激活时渐入时间(ms)
  private readonly fadeOut = 500;  // 停用时渐出时间(ms)
  private activeTime = 0;

  /** 开始说话节奏 */
  start() { if (!this.active) { this.active = true; this.activeTime = 0; } }
  /** 停止说话节奏 */
  stop() { this.active = false; }

  update(dt: number): { angleX: number; angleY: number; angleZ: number; bodyY: number } | null {
    if (this.active) {
      this.activeTime += dt;
      // 渐入
      this.intensity = Math.min(1, this.intensity + dt / this.fadeIn);
    } else {
      // 渐出
      this.intensity = Math.max(0, this.intensity - dt / this.fadeOut);
      if (this.intensity <= 0) return null;
    }

    this.time += dt;
    const i = this.intensity;

    // 基础频率：约4Hz（自然语速的节拍）+ 低频呼吸感
    const beat = Math.sin(this.time * 0.008) * i * 3;        // 头部左右微摆
    const nod = Math.sin(this.time * 0.012) * i * 1.5;       // 点头微动
    const tilt = Math.sin(this.time * 0.005) * i * 1;        // 头部侧倾
    const body = Math.sin(this.time * 0.006) * i * 2;         // 身体轻微晃动

    // 偶尔加一个较大的动作（模拟强调语气词）
    const emphasis = Math.floor(this.time / 800) % 7 === 0 ? i * 4 : 0;

    return {
      angleX: beat + emphasis * 0.3,
      angleY: nod,
      angleZ: tilt,
      bodyY: body,
    };
  }
}

export function Live2DViewer({
  modelPath, width = 400, height = 500,
  backgroundColor = 0x00000000, scale = 0.5,
  onMotionStart, onClick, autoIdle = true, debug = false,
  emotion,
  mouthOpen = 0,
  scene,
}: Live2DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<any>(null);
  const modelRef = useRef<any>(null);
  const coreModelRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [webGLSupported, setWebGLSupported] = useState<boolean | null>(null);

  const blinkRef = useRef(new AutoBlinkController());
  const breathRef = useRef(new BreathController());
  const eyeFocusRef = useRef(new IdleEyeFocusController());
  const beatSyncRef = useRef(new BeatSyncController());
  const animFrameRef = useRef<number>(0);
  const lastTimeRef = useRef(performance.now());
  // 情绪过渡状态
  const emotionStateRef = useRef<{ current: Emotion; transitionStart: number; duration: number }>({
    current: 'neutral', transitionStart: 0, duration: 1000,
  });

  // WebGL 检测（客户端）
  useEffect(() => {
    setWebGLSupported(hasWebGLSupport());
  }, []);

  // ===== 场景变化处理 =====
  // 当外部传入 scene prop 时，自动驱动表情/眼球/呼吸切换
  const currentSceneRef = useRef<Scene | undefined>(undefined);
  useEffect(() => {
    if (scene !== undefined && scene !== currentSceneRef.current) {
      currentSceneRef.current = scene;
      const config = SCENE_CONFIGS[scene];
      if (!config) return;

      // 同步注册 scene manager
      setLive2DScene(scene);

      // 触发情绪变化（复用 emotion 逻辑）
      const sceneEmotion = config.emotion as Emotion;
      if (sceneEmotion !== emotionStateRef.current.current) {
        const params = EMOTION_MAP[sceneEmotion];
        emotionStateRef.current = {
          current: sceneEmotion,
          transitionStart: performance.now(),
          duration: params?.duration || 2000,
        };
        // 场景变化时启动 BeatSync（speaking/explaining场景）
        if (scene === 'speaking' || scene === 'explaining') {
          beatSyncRef.current.start();
        } else {
          beatSyncRef.current.stop();
        }
        if (debug) console.log('[Live2D] scene changed:', scene, config);
      }

      // 控制眼球漫游
      if (config.eyeFocus === 'user') {
        eyeFocusRef.current.pause();
      } else if (config.eyeFocus === 'lookAround') {
        eyeFocusRef.current.resume();
      }
    }
  }, [scene, debug]);

  // 模型初始化
  useEffect(() => {
    // 不支持 WebGL 时跳过模型加载，显示降级 UI
    if (webGLSupported === false) {
      setIsLoading(false);
      return;
    }
    if (!containerRef.current) return;
    let isMounted = true;

    const init = async () => {
      try {
        setIsLoading(true); setError(null);
        const { PIXI, Live2DModel } = await loadPixiAndLive2D();
        if (!isMounted) return;

        const app = new PIXI.Application({
          width, height, backgroundColor, antialias: true,
          resolution: window.devicePixelRatio || 1, autoDensity: true, transparent: true,
        });
        if (!isMounted) { app.destroy(); return; }

        const canvas = app.view as HTMLCanvasElement;
        canvas.style.display = 'block';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        containerRef.current!.appendChild(canvas);
        appRef.current = app;

        const model = await Live2DModel.from(modelPath, { autoInteract: true });
        if (!isMounted) { model.destroy(); app.destroy(); return; }
        modelRef.current = model;
        coreModelRef.current = model.internalModel.coreModel;
        app.stage.addChild(model);

        // 自适应缩放 + 居中
        const origW = model.width;
        const origH = model.height;
        const fitScale = Math.min((width * 0.9) / origW, (height * 0.9) / origH);
        model.scale.set(fitScale);
        model.x = (width - model.width) / 2;
        model.y = (height - model.height) / 2;

        if (debug) {
          console.log('[Live2D] motions:', Object.keys(model.internalModel.motionManager.definitions));
        }

        // 点击互动
        model.interactive = true;
        model.buttonMode = true;
        model.on('hit', (hitAreas: string[]) => {
          if (debug) console.log('[Live2D] hit:', hitAreas);
          try {
            const groups = Object.keys(model.internalModel.motionManager.definitions);
            if (groups.includes('TapBody')) {
              model.motion('TapBody'); onMotionStart?.('TapBody');
            } else {
              playRandomMotion(model, groups, onMotionStart, debug);
            }
          } catch (e) { if (debug) console.log('[Live2D] motion err:', e); }
          onClick?.();
        });
        model.on('pointerdown', () => {
          try {
            const groups = Object.keys(model.internalModel.motionManager.definitions);
            playRandomMotion(model, groups, onMotionStart, debug);
          } catch (_) {}
          onClick?.();
        });

        // 空闲动作
        if (autoIdle) {
          const motions = Object.keys(model.internalModel.motionManager.definitions);
          const idleMotion = motions.find(m => m.toLowerCase() === 'idle') || motions[0];
          if (idleMotion) model.motion(idleMotion);
        }

        setIsLoading(false);
      } catch (err) {
        console.error('[Live2D] 加载失败:', err);
        setError(err instanceof Error ? err.message : '模型加载失败');
        setIsLoading(false);
      }
    };
    init();
    return () => {
      isMounted = false;
      cancelAnimationFrame(animFrameRef.current);
      if (modelRef.current) { modelRef.current.destroy(); modelRef.current = null; }
      if (appRef.current) { appRef.current.destroy(true); appRef.current = null; }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelPath]);

  // ===== 情绪变化触发 =====
  useEffect(() => {
    if (emotion && emotion !== emotionStateRef.current.current) {
      const params = EMOTION_MAP[emotion];
      emotionStateRef.current = {
        current: emotion,
        transitionStart: performance.now(),
        duration: params.duration || 2000,
      };
      // 播放动作（如果有）
      if (params.motionGroup && modelRef.current) {
        try { modelRef.current.motion(params.motionGroup); } catch (_) {}
      }
      // 启动 BeatSync 说话节奏
      beatSyncRef.current.start();
      if (debug) console.log('[Live2D] emotion:', emotion, params);
    }
  }, [emotion, debug]);

  // ===== 情绪结束后停止 BeatSync =====
  useEffect(() => {
    if (!emotion || emotion === 'neutral') {
      beatSyncRef.current.stop();
    }
  }, [emotion]);

  // ===== 鼠标跟踪 + 眨眼 + 呼吸 + 情绪动画循环 =====
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onMouseMove = (e: MouseEvent) => {
      if (!modelRef.current) return;
      const rect = container.getBoundingClientRect();
      modelRef.current.focus(e.clientX - rect.left, e.clientY - rect.top);
      eyeFocusRef.current.pause(); // 鼠标交互时暂停眼球漫游
    };
    const onMouseLeave = () => {
      if (!modelRef.current) return;
      modelRef.current.focus(width / 2, height / 2);
      eyeFocusRef.current.resume(); // 鼠标离开时恢复眼球漫游
    };

    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('mouseleave', onMouseLeave);

    const animate = () => {
      const now = performance.now();
      const dt = now - lastTimeRef.current;
      lastTimeRef.current = now;
      const cm = coreModelRef.current;

      if (cm) {
        // 眨眼
        const blink = blinkRef.current.update(dt);
        if (blink) {
          cm.setParameterValueById('ParamEyeLOpen', blink.eyeLOpen);
          cm.setParameterValueById('ParamEyeROpen', blink.eyeROpen);
        }
        // 呼吸
        cm.setParameterValueById('ParamBreath', breathRef.current.update(dt));

        // 眼球漫游（空闲时）
        const eyeFocus = eyeFocusRef.current.update(dt);
        if (eyeFocus) {
          cm.setParameterValueById('ParamEyeBallX', eyeFocus.eyeBallX);
          cm.setParameterValueById('ParamEyeBallY', eyeFocus.eyeBallY);
        }

        // 情绪表情过渡（先处理，防止同帧 BeatSync 已 stop 又被启动）
        const es = emotionStateRef.current;
        if (es.current !== 'neutral') {
          const params = EMOTION_MAP[es.current];
          const elapsed = now - es.transitionStart;
          applyEmotionParams(cm, params, 0.08);
          if (elapsed > es.duration) {
            emotionStateRef.current = { current: 'neutral', transitionStart: now, duration: 1000 };
            beatSyncRef.current.stop(); // 情绪结束时自动停止 BeatSync
            if (debug) console.log('[Live2D] emotion reset to neutral');
          }
        }

        // BeatSync 说话节奏（动画循环驱动，无需 React state）
        const beat = beatSyncRef.current.update(dt);
        if (beat) {
          const baseX = cm.getParameterValueById('ParamAngleX') || 0;
          const baseY = cm.getParameterValueById('ParamAngleY') || 0;
          const baseZ = cm.getParameterValueById('ParamAngleZ') || 0;
          cm.setParameterValueById('ParamAngleX', baseX * 0.92 + beat.angleX * 0.08);
          cm.setParameterValueById('ParamAngleY', baseY * 0.92 + beat.angleY * 0.08);
          cm.setParameterValueById('ParamAngleZ', baseZ * 0.92 + beat.angleZ * 0.08);
        }

        // 口型同步（外部 TTS 驱动）
        if (mouthOpen > 0.01) {
          cm.setParameterValueById('ParamMouthOpenY', mouthOpen);
        } else if (cm.getParameterValueById('ParamMouthOpenY') > 0) {
          // 无口型时缓慢闭合
          const current = cm.getParameterValueById('ParamMouthOpenY');
          cm.setParameterValueById('ParamMouthOpenY', Math.max(0, current - dt * 0.003));
        }
      }

      animFrameRef.current = requestAnimationFrame(animate);
    };
    animFrameRef.current = requestAnimationFrame(animate);

    return () => {
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('mouseleave', onMouseLeave);
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [width, height, debug]);

  return (
    <div ref={containerRef} className="relative cursor-pointer"
      style={{ width, height, overflow: 'hidden', borderRadius: '12px' }}>

      {/* ===== WebGL 不支持时的降级 UI ===== */}
      {webGLSupported === false && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-white rounded-lg border border-blue-100 z-10">
          {/* 静态数字人图片 */}
          <div className="w-24 h-24 mb-3 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center">
            <svg className="w-12 h-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
          </div>
          <p className="text-sm font-medium text-gray-700 mb-1">🎋 数字人助手</p>
          <p className="text-xs text-gray-500 text-center px-4 max-w-[200px]">
            您的浏览器不支持 WebGL，数字人模型无法加载。
            但对话功能正常可用！
          </p>
          <a
            href="https://get.webgl.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 text-xs text-blue-500 hover:text-blue-600 underline"
          >
            如何启用 WebGL →
          </a>
        </div>
      )}

      {isLoading && webGLSupported !== false && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-blue-50 to-white z-10">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <p className="text-sm text-gray-600">加载数字人中...⏳</p>
          </div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-50 rounded-lg border border-red-200 z-10">
          <div className="text-center p-4">
            <p className="text-red-600 font-medium mb-1">⚠️ 加载失败</p>
            <p className="text-xs text-red-500">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function playRandomMotion(model: any, groups: string[], onMotionStart?: (n: string) => void, debug = false) {
  const nonIdle = groups.filter(g => !g.toLowerCase().includes('idle'));
  if (nonIdle.length > 0) {
    const group = nonIdle[Math.floor(Math.random() * nonIdle.length)];
    model.motion(group);
    onMotionStart?.(group);
    if (debug) console.log('[Live2D] play:', group);
  }
}

export default Live2DViewer;
