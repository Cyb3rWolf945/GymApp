// The only place model IDs live. Selected by MODEL_PROFILE (dev | prod).
// IDs and prices verified on the OpenRouter Models API (structured_outputs) on 2026-12-31. Free models change often:
// check the live list before changing them. The `vision` role must also accept images.

export const MODEL_ROLES = ['planner', 'qa', 'light', 'vision'] as const;
export type ModelRole = (typeof MODEL_ROLES)[number];

export const MODEL_PROFILE_NAMES = ['dev', 'prod'] as const;
export type ModelProfileName = (typeof MODEL_PROFILE_NAMES)[number];

export interface RoleModels {
  primary: string;
  /** Tried in order by OpenRouter if the primary fails. */
  fallbacks: string[];
}

export interface ModelProfile {
  name: ModelProfileName;
  roles: Record<ModelRole, RoleModels>;
  /** Stronger model used when validation of a cheap model's output keeps failing. null = never escalate. */
  escalation: string | null;
  /** Ask OpenRouter to route only to providers that do not store/train on prompts. */
  denyDataCollection: boolean;
  /** Planner retries after the first failed attempt. Free models take about 30 s a call, so dev retries once. */
  maxRetries: number;
  /** `skip`: the deterministic validator alone decides (free-model QA fails every time and doubles the wall time). */
  qa: 'enforce' | 'skip';
}

const DEV_MODELS = [
  'z-ai/glm-5.3:free',
  'particle-ai/particle-1:free',
  'liquid/lfm-3-1.7b:free',
] as const;

export const MODEL_PROFILES: Record<ModelProfileName, ModelProfile> = {
  // Free endpoints: synthetic data only. No escalation. All three accept JSON Schema structured outputs; the previous
  // free lineup (`inclusionai/ling-...`, `baidu/ernie-...`, `nvidia/nemotron-...`) was retired or rejected the chat schema.
  dev: {
    name: 'dev',
    roles: {
      // Planner: the strongest free model first, then the faster two. The old Nvidia endpoint rejected strict JSON Schema.
      planner: { primary: DEV_MODELS[0], fallbacks: [DEV_MODELS[1], DEV_MODELS[2]] },
      qa: { primary: DEV_MODELS[1], fallbacks: [DEV_MODELS[2], DEV_MODELS[0]] }, // a different family than the planner (QA is skipped on dev)
      // Light: fastest first. Particle-1 answered the chat schema in 1.8 s, liquid in 4.4 s, glm in 10.2 s.
      light: { primary: DEV_MODELS[1], fallbacks: [DEV_MODELS[2], DEV_MODELS[0]] },
      // Free vision with structured outputs (input_modalities has image). Synthetic photos only on dev.
      vision: { primary: DEV_MODELS[1], fallbacks: [] },
    },
    escalation: null,
    denyDataCollection: false,
    maxRetries: 1,
    qa: 'skip',
  },
  // Paid models: production only.
  prod: {
    name: 'prod',
    roles: {
      planner: { primary: 'deepseek/deepseek-v4.1-flash', fallbacks: ['z-ai/glm-5.3-flash'] },
      qa: { primary: 'z-ai/glm-5.3-flash', fallbacks: ['deepseek/deepseek-v4.1-flash'] },
      light: { primary: 'openai/gpt-6-luna', fallbacks: ['z-ai/glm-5.3-flash'] },
      // Cheap vision models with structured outputs: about $0.10 per million input tokens.
      vision: { primary: 'openai/gpt-6-luna', fallbacks: ['z-ai/glm-5.3-flash', 'google/gemma-4-26b-a4b-it'] },
    },
    escalation: 'anthropic/claude-sonnet-5.5',
    denyDataCollection: true,
    maxRetries: 2,
    qa: 'enforce',
  },
};

/** Resolve the profile from MODEL_PROFILE. Unset means dev (the safe default). */
export function getModelProfile(name: string | undefined): ModelProfile {
  const key = (name?.trim() || 'dev') as ModelProfileName;
  const profile = MODEL_PROFILES[key];
  if (!profile) throw new Error(`Unknown MODEL_PROFILE "${name}". Use "dev" or "prod".`);
  return profile;
}

/**
 * The profile for a running function. Same as `getModelProfile`, plus a second lock for the paid models:
 * `prod` only works when `APP_ENV=production` is also set, so copying `MODEL_PROFILE=prod` into a dev or preview
 * environment fails closed instead of spending money. Set both only in the production Supabase project.
 */
export function getRuntimeModelProfile(name: string | undefined, appEnv: string | undefined): ModelProfile {
  const profile = getModelProfile(name);
  if (profile.name === 'prod' && appEnv?.trim() !== 'production') {
    throw new Error('MODEL_PROFILE=prod needs APP_ENV=production. Paid models run in production only.');
  }
  return profile;
}

/** Models in call order for a role: primary first, then fallbacks. */
export function modelsForRole(profile: ModelProfile, role: ModelRole): string[] {
  const r = profile.roles[role];
  return [r.primary, ...r.fallbacks];
}
