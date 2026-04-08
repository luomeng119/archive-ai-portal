/**
 * Live2D 情绪动作映射
 * 
 * 参考：moeru-ai/airi/packages/stage-ui-live2d/src/constants/emotions.ts
 * 
 * 将 AI 回答的情绪标签映射为 Live2D 动作
 */

export type Emotion = 
  | 'happy' | 'sad' | 'angry' | 'think' 
  | 'surprise' | 'awkward' | 'question' 
  | 'curious' | 'neutral';

// Hiyori 模型只有 Idle 和 TapBody 两组动作
// 我们通过控制参数来实现不同情绪表情
export interface EmotionParams {
  /** 眼睛张开度 0-1 */
  eyeOpen?: number;
  /** 是否微笑 */
  eyeSmile?: number;
  /** 眉毛 Y 偏移 */
  browY?: number;
  /** 眉毛角度 */
  browAngle?: number;
  /** 嘴型 -1~1 (负=嘟嘴, 0=普通, 1=笑) */
  mouthForm?: number;
  /** 嘴巴张开 0-1 */
  mouthOpen?: number;
  /** 腮红 0-1 */
  cheek?: number;
  /** 动作组（如果模型支持） */
  motionGroup?: string;
  /** 过渡时长 ms */
  duration?: number;
}

// 情绪 → 参数映射
export const EMOTION_MAP: Record<Emotion, EmotionParams> = {
  happy: {
    eyeOpen: 0.8,
    eyeSmile: 1,
    browY: 0.3,
    mouthForm: 1,
    mouthOpen: 0.2,
    cheek: 0.6,
    motionGroup: 'TapBody', // Hiyori 只能用这个
    duration: 2000,
  },
  sad: {
    eyeOpen: 0.5,
    browY: -0.3,
    browAngle: -0.3,
    mouthForm: -0.3,
    cheek: 0,
    duration: 2500,
  },
  angry: {
    eyeOpen: 0.9,
    browY: -0.5,
    browAngle: -0.6,
    mouthForm: -0.5,
    cheek: 0,
    duration: 2000,
  },
  think: {
    eyeOpen: 0.6,
    browY: 0.2,
    browAngle: 0.2,
    mouthForm: -0.1,
    mouthOpen: 0.05,
    cheek: 0,
    duration: 3000,
  },
  surprise: {
    eyeOpen: 1.2,
    browY: 0.6,
    mouthOpen: 0.6,
    cheek: 0,
    motionGroup: 'TapBody',
    duration: 1500,
  },
  awkward: {
    eyeOpen: 0.6,
    browY: -0.1,
    mouthForm: 0.3,
    cheek: 0.3,
    duration: 2000,
  },
  question: {
    eyeOpen: 0.9,
    browY: 0.4,
    browAngle: 0.3,
    mouthOpen: 0.1,
    duration: 2000,
  },
  curious: {
    eyeOpen: 1,
    browY: 0.3,
    mouthOpen: 0.1,
    cheek: 0.1,
    duration: 2000,
  },
  neutral: {
    eyeOpen: 1,
    browY: 0,
    browAngle: 0,
    mouthForm: 0,
    mouthOpen: 0,
    cheek: 0,
    duration: 1000,
  },
};

/**
 * 从 AI 回答文本中推断情绪
 * 简单关键词匹配，后续可替换为 LLM 情绪分类
 */
export function detectEmotion(text: string): Emotion {
  const lower = text.toLowerCase();
  
  if (/高兴|开心|太好了|不错|很好|成功|完成|恭喜|棒|优秀/.test(text)) return 'happy';
  if (/难过|遗憾|抱歉|对不起|不好意思|失败|错误/.test(text)) return 'sad';
  if (/注意|重要|警告|必须|不能|禁止/.test(text)) return 'angry';
  if (/让我想想|思考|考虑|分析|根据/.test(text)) return 'think';
  if (/哇|竟然|没想到|出乎|天啊/.test(text)) return 'surprise';
  if (/呢？|吗？|什么|为什么|如何|怎么/.test(text)) return 'question';
  if (/有趣|好奇|探索|发现/.test(text)) return 'curious';
  
  return 'neutral';
}

/**
 * 将情绪参数应用到 Live2D coreModel
 */
export function applyEmotionParams(
  coreModel: any,
  params: EmotionParams,
  lerp = 0.3,
) {
  const set = (id: string, value: number) => {
    const current = coreModel.getParameterValueById(id) as number;
    coreModel.setParameterValueById(id, current + (value - current) * lerp);
  };

  if (params.eyeOpen !== undefined) {
    set('ParamEyeLOpen', params.eyeOpen);
    set('ParamEyeROpen', params.eyeOpen);
  }
  if (params.eyeSmile !== undefined) {
    set('ParamEyeLSmile', params.eyeSmile);
    set('ParamEyeRSmile', params.eyeSmile);
  }
  if (params.browY !== undefined) {
    set('ParamBrowLY', params.browY);
    set('ParamBrowRY', params.browY);
  }
  if (params.browAngle !== undefined) {
    set('ParamBrowLAngle', params.browAngle);
    set('ParamBrowRAngle', params.browAngle);
  }
  if (params.mouthForm !== undefined) {
    set('ParamMouthForm', params.mouthForm);
  }
  if (params.mouthOpen !== undefined) {
    set('ParamMouthOpenY', params.mouthOpen);
  }
  if (params.cheek !== undefined) {
    set('ParamCheek', params.cheek);
  }
}
