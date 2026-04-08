/**
 * 场景化数字人配置系统
 * 
 * 定义 6 种场景状态，每种场景对应不同的表情、眼球、动作参数
 * 参考 TECHNICAL_SPECIFICATION.md 第五章 5.3 节
 */

export type Scene = 'welcome' | 'listening' | 'thinking' | 'speaking' | 'explaining' | 'idle';

export interface SceneConfig {
  /** 表情名称（映射到 Emotions.ts 的 Emotion） */
  expression: string;
  /** 眼球焦点：'user' | 'center' | 'lookAround' */
  eyeFocus: string;
  /** 呼吸幅度 (0~3) */
  breathAmplitude: number;
  /** 动作组（如果模型支持特定动作） */
  motion?: string;
  /** 情绪标签（传递给 Live2DViewer） */
  emotion: string;
  /** 场景描述 */
  description: string;
}

// 6种场景配置
export const SCENE_CONFIGS: Record<Scene, SceneConfig> = {
  welcome: {
    expression: 'happy',
    eyeFocus: 'user',
    breathAmplitude: 1.5,
    motion: 'TapBody',
    emotion: 'happy',
    description: '首次加载/打招呼：快乐表情，自然呼吸，注视用户中心，播放轻快动作',
  },
  listening: {
    expression: 'neutral',
    eyeFocus: 'user',
    breathAmplitude: 1.0,
    motion: undefined,
    emotion: 'neutral',
    description: '用户输入中：中性表情，自然呼吸，注视用户中心，等待输入完成',
  },
  thinking: {
    expression: 'think',
    eyeFocus: 'center',
    breathAmplitude: 0.8,
    motion: undefined,
    emotion: 'think',
    description: 'AI 生成中：思考表情，微弱呼吸，暂时不注视用户，表示正在处理',
  },
  speaking: {
    expression: 'happy',
    eyeFocus: 'user',
    breathAmplitude: 2.0,
    motion: undefined,
    emotion: 'happy',
    description: 'AI 输出中：快乐表情，明显呼吸，注视用户，表示正在说话',
  },
  explaining: {
    expression: 'curious',
    eyeFocus: 'user',
    breathAmplitude: 1.5,
    motion: undefined,
    emotion: 'curious',
    description: '详细解释时：好奇表情，自然呼吸，注视用户，提供更多信息',
  },
  idle: {
    expression: 'neutral',
    eyeFocus: 'lookAround',
    breathAmplitude: 1.2,
    motion: 'Idle',
    emotion: 'neutral',
    description: '空闲状态：中性表情，轻微呼吸，眼球漫游，模拟自然等待状态',
  },
};

// 当前场景状态（模块级单例）
let currentScene: Scene = 'idle';

// 获取当前场景
export function getScene(): Scene {
  return currentScene;
}

// 设置场景
export function setScene(scene: Scene): void {
  if (SCENE_CONFIGS[scene]) {
    currentScene = scene;
    if (typeof window !== 'undefined') {
      // 触发自定义事件，供 Live2DViewer 监听
      window.dispatchEvent(new CustomEvent('scenechange', { detail: { scene, config: SCENE_CONFIGS[scene] } }));
    }
  } else {
    console.warn(`[SceneManager] Unknown scene: ${scene}`);
  }
}

// 获取场景配置
export function getSceneConfig(scene: Scene): SceneConfig {
  return SCENE_CONFIGS[scene];
}

// 获取所有场景
export function getAllScenes(): Scene[] {
  return ['welcome', 'listening', 'thinking', 'speaking', 'explaining', 'idle'];
}

// 判断是否正在活跃状态（非idle）
export function isActiveScene(scene: Scene): boolean {
  return scene !== 'idle';
}
