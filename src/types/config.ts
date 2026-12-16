/**
 * VODKA Graphics Configuration Types
 * Tipos TypeScript para configurações do jogo
 */

// Tipos base
export type BooleanValue = 'on' | 'off' | 'default' | boolean;
export type PercentageValue = string;
export type FloatValue = number;
export type IntValue = number;

// Configurações da seção [picture] - aplicam imediatamente
export interface PictureConfig {
  // Viewport & Render
  resolution: ResolutionValue;
  frame_rate: IntValue;
  display_mode: DisplayMode;
  sync_interval: IntValue;
  hdr: BooleanValue;

  // Upscaling (DLSS/FSR/XeSS)
  upscaler: UpscalerType;
  upscaler_mode: UpscalerMode;
  upscaler_sharpening: FloatValue;
  upscaler_sharpener: SharpenerType;

  // RT & Frame Generation
  ray_reconstruction: BooleanValue;
  frame_generation: IntValue;
  frame_generator: FrameGeneratorType;
  reflex: ReflexType;

  // Textures & LOD
  texture_detail: TextureDetail;

  // Dropdowns/Fallbacks
  draw_scale: PercentageValue;
  crowd_density: PercentageValue;
  traffic_density: PercentageValue;

  // Anti-aliasing
  taa: IntValue;

  // Motion Blur
  motion_blur: BooleanValue;
  motion_blur_limit: IntValue;
  motion_blur_scale: FloatValue;

  // Gamma
  gamma: IntValue;

  // Interface
  first_person: BooleanValue;
  hud_scale: string;
  panel_scale: PercentageValue;

  // System
  nvapi_cvv: BooleanValue;

  // Screen Effects
  depth_of_field: BooleanValue;
  vignette: BooleanValue;
  aim_vignette: BooleanValue;
  dark_edges: BooleanValue;
  heat_haze: BooleanValue;
  frame_warp: BooleanValue;
}

// Configurações da seção [untested]
export interface UntestedConfig {
  // Performance
  desired_fps: IntValue;

  // Shadows
  directional_shadow_quality: ShadowQuality;
  local_shadow_quality: ShadowQuality;
  shadow_soft_shadows: ShadowQuality;
  shadow_alpha_shadow_quality: ShadowQuality;
  shadow_grass_shadows: ShadowQuality;
  shadow_long_shadows: BooleanValue;
  shadow_particle_shadows: BooleanValue;
  shadow_alpha_tinted_shadows: BooleanValue;
  world_height_shadow_quality: IntValue;
  rt_directional_shadows: ShadowQuality;
  rt_local_shadows: ShadowQuality;
  rt_lod_light_shadows: BooleanValue;
  rt_dynamic_shadows: BooleanValue;

  // RT Structure
  bvh_quality: ShadowQuality;

  // Lighting & Atmosphere
  global_illumination_quality: GraphicsQuality;
  lighting_quality: GraphicsQuality;
  volumetrics_quality: IntValue;
  volumetrics_lighting_quality: GraphicsQuality;
  volumetrics_raymarch_resolution_unclamped: BooleanValue;
  alpha_transmission: GraphicsQuality;
  timecycle_quality: GraphicsQuality;

  // Reflections
  reflection_quality: GraphicsQuality;
  mirror_quality: GraphicsQuality;
  water_reflection_res_x: IntValue;
  water_reflection_res_y: IntValue;
  water_reflection_ssr: BooleanValue;
  water_lighting_quality: GraphicsQuality;
  water_quality: GraphicsQuality;
  water_simulation_quality: GraphicsQuality;
  water_surface_wave_sim_quality: GraphicsQuality;
  water_tessellation_quality: GraphicsQuality;

  // Geometry & Detail
  tessellation: GraphicsQuality;
  lod_scale: FloatValue;
  grass_lod: FloatValue;
  object_detail_distance: FloatValue;
  tex_lod_scale_global: FloatValue;
  tex_lod_scale_mat_high: FloatValue;
  tex_lod_scale_mat_med: FloatValue;
  tex_lod_scale_mat_low: FloatValue;
  tex_lod_scale_buildings: FloatValue;
  tex_lod_scale_objects: FloatValue;
  tex_lod_scale_hd_models: FloatValue;
  tex_lod_scale_orphan_hd: FloatValue;
  tex_lod_scale_lod: FloatValue;
  tex_lod_scale_slod1: FloatValue;
  tex_lod_scale_slod2: FloatValue;
  tex_lod_scale_slod3: FloatValue;
  tex_lod_scale_slod4: FloatValue;
  small_cull_threshold: FloatValue;
  decoration_texture_shift: IntValue;
  deepsurface_quality: GraphicsQuality;

  // Vegetation & Environment
  tree_quality: GraphicsQuality;
  tree_tessellation_enabled: BooleanValue;
  grass_shadows: DisplayMode;
  fur_display_quality: GraphicsQuality;
  imposter_quality: GraphicsQuality;

  // Particles & Effects
  particle_quality: GraphicsQuality;
  subsurface_scatter_quality: GraphicsQuality;
  lens_flares_screen_res_div_exponent: IntValue;

  // Hair
  hair_gpu_memory_budget: GraphicsQuality;
  hair_simulation_quality: GraphicsQuality;

  // Vehicles
  vehicle_max_texture_quality: GraphicsQuality;
  vehicle_lod_bias: FloatValue;
  vehicle_hd_count: IntValue;
  vehicle_texture_limit: GraphicsQuality;
  damage_models_enabled: BooleanValue;

  // Textures (Quality preset values)
  texture_quality: GraphicsQuality;
  people_texture_limit: GraphicsQuality;
  people_props_texture_limit: GraphicsQuality;
  weapon_max_texture_quality: GraphicsQuality;
  weapon_texture_limit: GraphicsQuality;
  pom_quality: GraphicsQuality;
  decal_quality: GraphicsQuality;

  // Screen-Space & Misc
  ssro_sample_count: IntValue;
  directional_screen_space_shadow_quality: IntValue;
  sharpen_intensity: FloatValue;
  manual_mip_bias: FloatValue;
  texture_level_bias: FloatValue;
  max_tex_upgrades_per_frame: IntValue;
  texture_streaming_quality: GraphicsQuality;
  transfer_queues_enabled: BooleanValue;
  async_compute_enabled: BooleanValue;
  vrs_enabled: BooleanValue;
  map_msaa: BooleanValue;
}

// Configuração completa do jogo
export interface VodkaConfig {
  picture: PictureConfig;
  untested: UntestedConfig;
}

// Variáveis de ambiente Tauri
export interface EnvironmentConfig {
  win32?: {
    LARP_RESOLUTION?: string;
    LARP_FRAME_RATE?: string;
    LARP_RESOLUTION_SCALE?: string;
    LARP_FRAME_GENERATION?: string;
  };
}

// Tipos específicos
export type ResolutionValue = 'default' | '3840x2160' | '2560x1440' | '1920x1080' | '3440x1440' | '2560x1600' | '1920x1200' | '1680x1050' | '1664x936' | '1280x800' | '1280x720';
export type DisplayMode = 'default' | 'borderless' | 'windowed';
export type UpscalerType = 'default' | 'off' | 'dlss' | 'fsr' | 'xess';
export type UpscalerMode = 'default' | 'native' | 'ultra quality' | 'quality' | 'balanced' | 'performance' | 'ultra performance';
export type SharpenerType = 'default' | 'rcas' | 'cas';
export type ReflexType = 'default' | 'off' | 'on' | 'boost';
export type TextureDetail = 'default' | 'full' | '1 level down' | '2 levels down';
export type ShadowQuality = 'ultra' | 'high' | 'medium' | 'low' | 'default';
export type GraphicsQuality = 'ultra' | 'high' | 'medium' | 'low' | 'default';
export type FrameGeneratorType = 'default' | 'dlss' | 'fsr' | 'xess';

// Categorias para organização da UI
export const CONFIG_CATEGORIES = {
  viewport: {
    icon: '🖥️',
    title: 'Viewport',
    section: 'picture'
  },
  render: {
    icon: '🎨',
    title: 'Rendering',
    section: 'picture'
  },
  upscaling: {
    icon: '📐',
    title: 'Upscaling',
    section: 'picture'
  },
  rt: {
    icon: '💫',
    title: 'Ray Tracing',
    section: 'untested'
  },
  shadows: {
    icon: '🌑',
    title: 'Shadows',
    section: 'untested'
  },
  lighting: {
    icon: '💡',
    title: 'Lighting',
    section: 'untested'
  },
  water: {
    icon: '💧',
    title: 'Water',
    section: 'untested'
  },
  textures: {
    icon: '🖼️',
    title: 'Textures',
    section: 'untested'
  },
  settings: {
    icon: '⚙️',
    title: 'Settings',
    section: 'picture'
  }
};
