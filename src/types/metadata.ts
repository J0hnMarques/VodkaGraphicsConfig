/**
 * Metadata central das configurações do VODKA.
 *
 * Esta tabela alimenta todas as telas com informação consistente:
 * - nome amigável em português (sem depender de transformação automática de identificador)
 * - descrição curta e objetiva
 * - tipo de controle usado na UI
 * - valores permitidos (quando é um dropdown/select)
 * - valor de referência "console XSX" quando conhecido
 * - se a alteração aplica na hora ou exige reinício
 *
 * IMPORTANTE: nenhum valor real do settings.ini é inventado aqui. O valor de
 * referência (consoleValue) só é preenchido quando vindo da análise dos presets
 * XSX documentados. Nunca substitui o valor carregado do arquivo.
 */

export type ControlType =
  | 'select'          // dropdown com opções definidas
  | 'boolean'         // on/off
  | 'number'          // campo numérico livre
  | 'float'           // campo decimal livre
  | 'range'           // slider
  | 'text';           // texto livre

export interface SettingMeta {
  key: string;
  label: string;          // Nome amigável em português
  description: string;    // Descrição curta e objetiva
  section: 'picture' | 'untested';
  category: string;       // Chave de categoria
  control: ControlType;
  options?: string[];     // Valores permitidos (select/boolean)
  consoleValue?: string | number;  // Valor de referência XSX (quando documentado)
  applyOnChange: boolean; // true = aplica na hora; false = precisa reiniciar
}

export const CATEGORIES: Record<string, { icon: string; title: string; hint: string }> = {
  viewport:      { icon: '🖥️', title: 'Tela e Resolução', hint: 'Resolução, FPS, modo de exibição e HDR' },
  upscaling:     { icon: '📐', title: 'Upscaling', hint: 'DLSS, FSR e XeSS: modo, nitidez e gerador' },
  rayTracing:    { icon: '💫', title: 'Ray Tracing', hint: 'Reconstrução de raios e geração de quadros' },
  textures:      { icon: '🖼️', title: 'Texturas e Distância', hint: 'Qualidade, streaming e distância de detalhe' },
  antiAliasing:  { icon: '🔲', title: 'Anti-Aliasing', hint: 'Suavização de bordas' },
  motionBlur:    { icon: '🌊', title: 'Desfoque de Movimento', hint: 'Motion blur e limites' },
  interface:     { icon: '🎮', title: 'Interface', hint: 'HUD, primeira pessoa e escala' },
  effects:       { icon: '✨', title: 'Efeitos de Tela', hint: 'Vinheta, DOF, brilho e outros efeitos' },
  gamma:         { icon: '☀️', title: 'Gama', hint: 'Brilho geral da imagem' },
  shadows:       { icon: '🌑', title: 'Sombras', hint: 'Sombras do sol, locais e ray-traced' },
  rtStructure:   { icon: '🏗️', title: 'Estrutura RT', hint: 'Precisão da cena ray-traced' },
  lighting:      { icon: '💡', title: 'Iluminação e Atmosfera', hint: 'Iluminação global, volumetria e clima' },
  reflections:   { icon: '🪞', title: 'Reflexos', hint: 'Espelhos e reflexos de tela' },
  water:         { icon: '💧', title: 'Água', hint: 'Superfície, reflexos e ondas' },
  geometry:      { icon: '📐', title: 'Geometria e Detalhe', hint: 'LOD, tesselação e distância de objetos' },
  vegetation:    { icon: '🌲', title: 'Vegetação e Ambiente', hint: 'Árvores, grama e impostores' },
  particles:     { icon: '✨', title: 'Partículas e Efeitos', hint: 'Partículas, pele e lens flares' },
  hair:          { icon: '💇', title: 'Cabelo', hint: 'Orçamento de memória e simulação' },
  vehicles:      { icon: '🚗', title: 'Veículos', hint: 'Texturas, LOD e dano de veículos' },
  character:     { icon: '🧍', title: 'Personagens', hint: 'Texturas de pessoas e acessórios' },
  weapons:       { icon: '🔫', title: 'Armas', hint: 'Qualidade de textura de armas' },
  misc:          { icon: '⚙️', title: 'Avançado', hint: 'Screen-space, streaming e GPU' },
};

export const SETTINGS_META: SettingMeta[] = [
  // ===== [picture] =====
  { key: 'resolution', label: 'Resolução', section: 'picture', category: 'viewport', control: 'select',
    description: 'Resolução de renderização da janela do jogo.', applyOnChange: false, consoleValue: 'default' },
  { key: 'frame_rate', label: 'Limite de FPS', section: 'picture', category: 'viewport', control: 'select',
    options: ['default', '20', '30', '40', '60'], description: 'Limite de quadros por segundo alvo.', applyOnChange: true, consoleValue: 60 },
  { key: 'display_mode', label: 'Modo de Exibição', section: 'picture', category: 'viewport', control: 'select',
    options: ['default', 'borderless', 'windowed'], description: 'Modo de janela do jogo.', applyOnChange: false, consoleValue: 'borderless' },
  { key: 'sync_interval', label: 'VSync', section: 'picture', category: 'viewport', control: 'select',
    options: ['default', '0', '1'], description: 'Intervalo de sincronização vertical.', applyOnChange: true, consoleValue: 1 },
  { key: 'hdr', label: 'HDR', section: 'picture', category: 'viewport', control: 'boolean',
    description: 'Saída HDR10 (requer HDR ativado no Windows).', applyOnChange: false, consoleValue: 'on' },

  { key: 'upscaler', label: 'Upscaler', section: 'picture', category: 'upscaling', control: 'select',
    options: ['default', 'off', 'dlss', 'fsr', 'xess'], description: 'Tecnologia de upscaling de imagem.', applyOnChange: true, consoleValue: 'dlss' },
  { key: 'upscaler_mode', label: 'Modo do Upscaler', section: 'picture', category: 'upscaling', control: 'select',
    options: ['default', 'native', 'ultra quality', 'quality', 'balanced', 'performance', 'ultra performance'],
    description: 'Qualidade de renderização do upscaling.', applyOnChange: true, consoleValue: 'balanced' },
  { key: 'upscaler_sharpening', label: 'Nitidez do Upscaler', section: 'picture', category: 'upscaling', control: 'range',
    description: 'Intensidade da nitidez aplicada após o upscaling.', applyOnChange: true, consoleValue: 0.3 },
  { key: 'upscaler_sharpener', label: 'Filtro de Nitidez', section: 'picture', category: 'upscaling', control: 'select',
    options: ['default', 'rcas', 'cas'], description: 'Filtro de nitidez usado com DLSS.', applyOnChange: true, consoleValue: 'rcas' },

  { key: 'ray_reconstruction', label: 'Ray Reconstruction', section: 'picture', category: 'rayTracing', control: 'boolean',
    description: 'DLSS para limpar reflexos e sombras ray-traced.', applyOnChange: true, consoleValue: 'on' },
  { key: 'frame_generation', label: 'Geração de Quadros', section: 'picture', category: 'rayTracing', control: 'select',
    options: ['default', 'off', '2', '3', '4'], description: 'Multiplicador de geração de quadros (2x a 4x).', applyOnChange: true, consoleValue: 2 },
  { key: 'frame_generator', label: 'Gerador de Quadros', section: 'picture', category: 'rayTracing', control: 'select',
    options: ['default', 'dlss', 'fsr', 'xess'], description: 'Tecnologia usada para gerar quadros.', applyOnChange: true, consoleValue: 'dlss' },
  { key: 'reflex', label: 'NVIDIA Reflex', section: 'picture', category: 'rayTracing', control: 'select',
    options: ['default', 'off', 'on', 'boost'], description: 'Modo de baixa latência.', applyOnChange: true, consoleValue: 'boost' },

  { key: 'texture_detail', label: 'Detalhe de Texturas', section: 'picture', category: 'textures', control: 'select',
    options: ['default', 'full', '1 level down', '2 levels down'], description: 'Níveis de textura mais grossos que o pedido.', applyOnChange: true, consoleValue: 'full' },
  { key: 'draw_scale', label: 'Distância de Desenho', section: 'picture', category: 'textures', control: 'select',
    description: 'Escala de distância de objetos, grama e culling.', applyOnChange: true, consoleValue: '80%' },
  { key: 'crowd_density', label: 'Densidade de Pedestres', section: 'picture', category: 'textures', control: 'select',
    description: 'Escala de pedestres e cenários (0% a 150%).', applyOnChange: true, consoleValue: '85%' },
  { key: 'traffic_density', label: 'Densidade de Tráfego', section: 'picture', category: 'textures', control: 'select',
    description: 'Escala de veículos na rua e estacionados.', applyOnChange: true, consoleValue: '75%' },

  { key: 'taa', label: 'Anti-Aliasing Temporal', section: 'picture', category: 'antiAliasing', control: 'select',
    options: ['default', '0', '1', '2'], description: 'Suavização temporal (0 desliga).', applyOnChange: true, consoleValue: 1 },

  { key: 'motion_blur', label: 'Motion Blur', section: 'picture', category: 'motionBlur', control: 'boolean',
    description: 'Desfoque de movimento do jogo.', applyOnChange: true, consoleValue: 'on' },
  { key: 'motion_blur_limit', label: 'Limite do Motion Blur', section: 'picture', category: 'motionBlur', control: 'select',
    options: ['default', '4', '8', '12', '16', '24', '32'], description: 'Comprimento máximo do desfoque.', applyOnChange: true, consoleValue: 16 },
  { key: 'motion_blur_scale', label: 'Escala do Motion Blur', section: 'picture', category: 'motionBlur', control: 'select',
    options: ['default', '0.25', '0.5', '0.75', '1', '1.5', '2'], description: 'Intensidade do desfoque de movimento.', applyOnChange: true, consoleValue: 1.0 },

  { key: 'gamma', label: 'Gama', section: 'picture', category: 'gamma', control: 'range',
    description: 'Brilho geral da imagem (0 a 30).', applyOnChange: true, consoleValue: 14 },

  { key: 'first_person', label: 'Primeira Pessoa', section: 'picture', category: 'interface', control: 'boolean',
    description: 'Força a câmera em primeira pessoa.', applyOnChange: true, consoleValue: 'off' },
  { key: 'first_person_fov', label: 'Campo de Visão (1ª pessoa)', section: 'picture', category: 'interface', control: 'number',
    description: 'Campo de visão usado quando a câmera está em primeira pessoa.', applyOnChange: true },
  { key: 'scaling_mode', label: 'Modo de Escala', section: 'picture', category: 'viewport', control: 'select',
    description: 'Como a imagem renderizada é escalada para a janela.', applyOnChange: false },
  { key: 'hud_scale', label: 'Escala do HUD', section: 'picture', category: 'interface', control: 'select',
    description: 'Escala dos elementos da interface.', applyOnChange: true, consoleValue: 'default' },
  { key: 'panel_scale', label: 'Escala do Painel', section: 'picture', category: 'interface', control: 'select',
    description: 'Escala do overlay de desempenho.', applyOnChange: true, consoleValue: '100%' },

  { key: 'nvapi_cvv', label: 'NVAPI CVV', section: 'picture', category: 'effects', control: 'boolean',
    description: 'Recurso de otimização via NVIDIA API.', applyOnChange: true, consoleValue: 'on' },
  { key: 'depth_of_field', label: 'Profundidade de Campo', section: 'picture', category: 'effects', control: 'boolean',
    description: 'Desfoque de fundo (DOF).', applyOnChange: true, consoleValue: 'off' },
  { key: 'vignette', label: 'Vinheta', section: 'picture', category: 'effects', control: 'boolean',
    description: 'Escurecimento nas bordas da tela.', applyOnChange: true, consoleValue: 'off' },
  { key: 'aim_vignette', label: 'Vinheta de Mira', section: 'picture', category: 'effects', control: 'boolean',
    description: 'Vinheta ao mirar.', applyOnChange: true, consoleValue: 'off' },
  { key: 'dark_edges', label: 'Bordas Escuras', section: 'picture', category: 'effects', control: 'boolean',
    description: 'Escurecimento nas bordas em cenas.', applyOnChange: true, consoleValue: 'off' },
  { key: 'heat_haze', label: 'Calor no Ar', section: 'picture', category: 'effects', control: 'boolean',
    description: 'Distorção de calor na imagem.', applyOnChange: true, consoleValue: 'on' },
  { key: 'frame_warp', label: 'Frame Warp', section: 'picture', category: 'effects', control: 'boolean',
    description: 'Otimização de latência por warp de quadros.', applyOnChange: true, consoleValue: 'on' },

  // ===== [untested] =====
  { key: 'desired_fps', label: 'FPS Desejado', section: 'untested', category: 'viewport', control: 'number',
    description: 'Limite de quadros alvo para a simulação.', applyOnChange: true, consoleValue: 60 },

  { key: 'directional_shadow_quality', label: 'Sombras Direcionais', section: 'untested', category: 'shadows', control: 'select',
    description: 'Resolução das sombras do sol.', applyOnChange: false, consoleValue: 'high' },
  { key: 'local_shadow_quality', label: 'Sombras Locais', section: 'untested', category: 'shadows', control: 'select',
    description: 'Sombras de luzes, postes e lojas. Ultra consome +2,2 GB de VRAM.', applyOnChange: false, consoleValue: 'high' },
  { key: 'shadow_soft_shadows', label: 'Suavização de Sombras', section: 'untested', category: 'shadows', control: 'select',
    description: 'Suavidade das bordas das sombras.', applyOnChange: false, consoleValue: 'high' },
  { key: 'shadow_alpha_shadow_quality', label: 'Sombras Transparentes', section: 'untested', category: 'shadows', control: 'select',
    description: 'Sombras de superfícies translúcidas (folhagem, cercas).', applyOnChange: true, consoleValue: 'medium' },
  { key: 'shadow_grass_shadows', label: 'Sombras na Grama', section: 'untested', category: 'shadows', control: 'select',
    description: 'Sombras projetadas na grama.', applyOnChange: true, consoleValue: 'medium' },
  { key: 'shadow_long_shadows', label: 'Sombras Longas', section: 'untested', category: 'shadows', control: 'boolean',
    description: 'Sombras longas ao pôr do sol (custo quase zero).', applyOnChange: true, consoleValue: 'off' },
  { key: 'shadow_particle_shadows', label: 'Sombras de Partículas', section: 'untested', category: 'shadows', control: 'boolean',
    description: 'Sombras de fumaça e partículas.', applyOnChange: true, consoleValue: 'on' },
  { key: 'shadow_alpha_tinted_shadows', label: 'Sombras Coloridas', section: 'untested', category: 'shadows', control: 'boolean',
    description: 'Sombras coloridas através de vidro.', applyOnChange: true, consoleValue: 'on' },
  { key: 'world_height_shadow_quality', label: 'Sombras de Terreno', section: 'untested', category: 'shadows', control: 'number',
    description: 'Sombras de elevações do terreno à distância.', applyOnChange: true, consoleValue: 0 },
  { key: 'rt_directional_shadows', label: 'Sombras RT do Sol', section: 'untested', category: 'shadows', control: 'select',
    description: 'Sombras ray-traced do sol. Requer reinício.', applyOnChange: false, consoleValue: 'low' },
  { key: 'rt_local_shadows', label: 'Sombras RT Locais', section: 'untested', category: 'shadows', control: 'select',
    description: 'Sombras ray-traced de luzes locais.', applyOnChange: false, consoleValue: 'low' },
  { key: 'rt_lod_light_shadows', label: 'Sombras RT Distantes', section: 'untested', category: 'shadows', control: 'boolean',
    description: 'Sombras ray-traced de luzes distantes.', applyOnChange: true, consoleValue: 'off' },
  { key: 'rt_dynamic_shadows', label: 'Sombras RT Dinâmicas', section: 'untested', category: 'shadows', control: 'boolean',
    description: 'Sombras ray-traced de objetos em movimento.', applyOnChange: true, consoleValue: 'on' },

  { key: 'bvh_quality', label: 'Qualidade BVH', section: 'untested', category: 'rtStructure', control: 'select',
    description: 'Precisão da cena ray-traced (afeta reflexos).', applyOnChange: true, consoleValue: 'high' },

  { key: 'global_illumination_quality', label: 'Iluminação Global', section: 'untested', category: 'lighting', control: 'select',
    description: 'Luz indireta refletida em paredes e chão. Ultra é caro.', applyOnChange: false, consoleValue: 'medium' },
  { key: 'lighting_quality', label: 'Qualidade de Luz', section: 'untested', category: 'lighting', control: 'select',
    description: 'Qualidade geral da iluminação.', applyOnChange: true, consoleValue: 'medium' },
  { key: 'volumetrics_quality', label: 'Volumetria', section: 'untested', category: 'lighting', control: 'number',
    description: 'Qualidade de névoa e luz no ar.', applyOnChange: true, consoleValue: 4 },
  { key: 'volumetrics_lighting_quality', label: 'Luz Volumétrica', section: 'untested', category: 'lighting', control: 'select',
    description: 'Cones de luz em névoa (postes, faróis).', applyOnChange: false, consoleValue: 'medium' },
  { key: 'volumetrics_raymarch_resolution_unclamped', label: 'Volumetria em Resolução Total', section: 'untested', category: 'lighting', control: 'boolean',
    description: 'Calcula névoa em resolução cheia. Piora a imagem.', applyOnChange: false, consoleValue: 'off' },
  { key: 'alpha_transmission', label: 'Transmissão de Luz', section: 'untested', category: 'lighting', control: 'select',
    description: 'Luz passando por folhas finas (contraluz).', applyOnChange: true, consoleValue: 'high' },
  { key: 'timecycle_quality', label: 'Qualidade do Clima', section: 'untested', category: 'lighting', control: 'select',
    description: 'Sistema de luz e cor da hora/condição do tempo.', applyOnChange: true, consoleValue: 'medium' },

  { key: 'reflection_quality', label: 'Qualidade de Reflexos', section: 'untested', category: 'reflections', control: 'select',
    description: 'Reflexos gerais (acima de low vaza VRAM).', applyOnChange: false, consoleValue: 'high' },
  { key: 'mirror_quality', label: 'Espelhos', section: 'untested', category: 'reflections', control: 'select',
    description: 'Qualidade de espelhos (retrovisores). Requer reinício.', applyOnChange: false, consoleValue: 'high' },
  { key: 'ssro_sample_count', label: 'Amostras SSRO', section: 'untested', category: 'reflections', control: 'number',
    description: 'Passos de reflexos em tela (screen-space).', applyOnChange: true, consoleValue: 2 },

  { key: 'water_reflection_res_x', label: 'Reflexo da Água (Largura)', section: 'untested', category: 'water', control: 'number',
    description: 'Largura da resolução dos reflexos da água.', applyOnChange: true, consoleValue: 512 },
  { key: 'water_reflection_res_y', label: 'Reflexo da Água (Altura)', section: 'untested', category: 'water', control: 'number',
    description: 'Altura da resolução dos reflexos da água.', applyOnChange: true, consoleValue: 256 },
  { key: 'water_reflection_ssr', label: 'Reflexos na Água (SSR)', section: 'untested', category: 'water', control: 'boolean',
    description: 'Reflexos de tela na superfície da água.', applyOnChange: true, consoleValue: 'on' },
  { key: 'water_lighting_quality', label: 'Luz na Água', section: 'untested', category: 'water', control: 'select',
    description: 'Como a luz reage na e sob a superfície.', applyOnChange: false, consoleValue: 'high' },
  { key: 'water_quality', label: 'Qualidade da Água', section: 'untested', category: 'water', control: 'select',
    description: 'Qualidade geral da superfície da água.', applyOnChange: true, consoleValue: 4 },
  { key: 'water_simulation_quality', label: 'Simulação da Água', section: 'untested', category: 'water', control: 'select',
    description: 'Física das ondas ao redor de barcos. Ultra +400 MB.', applyOnChange: false, consoleValue: 'high' },
  { key: 'water_surface_wave_sim_quality', label: 'Ondas no Mar', section: 'untested', category: 'water', control: 'select',
    description: 'Simulação de ondas em mar aberto.', applyOnChange: true, consoleValue: 'high' },
  { key: 'water_tessellation_quality', label: 'Tesselação da Água', section: 'untested', category: 'water', control: 'select',
    description: 'Detalhe geométrico da superfície da água.', applyOnChange: true, consoleValue: 'low' },

  { key: 'tessellation', label: 'Tesselação', section: 'untested', category: 'geometry', control: 'select',
    description: 'Geometria fina em superfícies (meio-fio, chão).', applyOnChange: true, consoleValue: 'high' },
  { key: 'lod_scale', label: 'Distância de Detalhe (LOD)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância em que objetos mantêm detalhe total. O ajuste mais importante.', applyOnChange: true, consoleValue: 1 },
  { key: 'grass_lod', label: 'Grama Distante (LOD)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Detalhe da grama à distância.', applyOnChange: true, consoleValue: 1 },
  { key: 'object_detail_distance', label: 'Distância de Objetos', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de detalhe de objetos pequenos.', applyOnChange: true, consoleValue: 1 },
  { key: 'tex_lod_scale_global', label: 'Distância de Texturas (Geral)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância em que as texturas ficam mais grossas (geral).', applyOnChange: true, consoleValue: 1 },
  { key: 'tex_lod_scale_mat_high', label: 'Distância de Texturas (Alta)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para materiais de alta qualidade.', applyOnChange: true, consoleValue: 0.25 },
  { key: 'tex_lod_scale_mat_med', label: 'Distância de Texturas (Média)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para materiais médios.', applyOnChange: true, consoleValue: 0.5 },
  { key: 'tex_lod_scale_mat_low', label: 'Distância de Texturas (Baixa)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para materiais simples.', applyOnChange: true, consoleValue: 1 },
  { key: 'tex_lod_scale_buildings', label: 'Distância de Texturas (Prédios)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas apenas para prédios.', applyOnChange: true, consoleValue: 1 },
  { key: 'tex_lod_scale_objects', label: 'Distância de Texturas (Objetos)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para objetos soltos.', applyOnChange: true, consoleValue: 1 },
  { key: 'tex_lod_scale_hd', label: 'Distância de Texturas (HD)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para modelos HD.', applyOnChange: true, consoleValue: 1 },
  { key: 'tex_lod_scale_orphan_hd', label: 'Distância de Texturas (HD Livre)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas HD sem vínculo fixo.', applyOnChange: true, consoleValue: 1 },
  { key: 'tex_lod_scale_lod', label: 'Distância de Texturas (LOD)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para modelos LOD.', applyOnChange: true, consoleValue: 2 },
  { key: 'tex_lod_scale_slod1', label: 'Distância de Texturas (SLOD 1)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para modelos distantes nível 1.', applyOnChange: true, consoleValue: 4 },
  { key: 'tex_lod_scale_slod2', label: 'Distância de Texturas (SLOD 2)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para modelos distantes nível 2.', applyOnChange: true, consoleValue: 8 },
  { key: 'tex_lod_scale_slod3', label: 'Distância de Texturas (SLOD 3)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para modelos distantes nível 3.', applyOnChange: true, consoleValue: 16 },
  { key: 'tex_lod_scale_slod4', label: 'Distância de Texturas (SLOD 4)', section: 'untested', category: 'geometry', control: 'float',
    description: 'Distância de texturas para modelos distantes nível 4.', applyOnChange: true, consoleValue: 32 },
  { key: 'small_cull_threshold', label: 'Limiar de Objetos Pequenos', section: 'untested', category: 'geometry', control: 'number',
    description: 'Tamanho mínimo de objetos pequenos desenhados.', applyOnChange: true, consoleValue: 1 },
  { key: 'decoration_resolution_shift', label: 'Detalhes de Decoração', section: 'untested', category: 'geometry', control: 'number',
    description: 'Resolução de detalhes decorativos (3 níveis abaixo economizam ~350 MB).', applyOnChange: false, consoleValue: 0 },
  { key: 'deepsurface_quality', label: 'Superfícies Deformáveis', section: 'untested', category: 'geometry', control: 'select',
    description: 'Areia e lama deformáveis. Ultra +370 MB.', applyOnChange: false, consoleValue: 'high' },

  { key: 'tree_quality', label: 'Qualidade das Árvores', section: 'untested', category: 'vegetation', control: 'select',
    description: 'Folhagem e galhos. High causa pop-in.', applyOnChange: true, consoleValue: 'medium' },
  { key: 'tree_tessellation_enabled', label: 'Tesselação de Troncos', section: 'untested', category: 'vegetation', control: 'boolean',
    description: 'Geometria fina para troncos de árvores.', applyOnChange: true, consoleValue: 'off' },
  { key: 'grass_shadows', label: 'Sombras de Grama', section: 'untested', category: 'vegetation', control: 'select',
    description: 'Sombras na grama (modo de exibição).', applyOnChange: true, consoleValue: 'default' },
  { key: 'fur_display_quality', label: 'Pelo de Animais', section: 'untested', category: 'vegetation', control: 'select',
    description: 'Qualidade de pelo de animais.', applyOnChange: true, consoleValue: 'medium' },
  { key: 'imposter_quality', label: 'Impostores Distantes', section: 'untested', category: 'vegetation', control: 'select',
    description: 'Qualidade dos sprites de árvores/prédios distantes.', applyOnChange: true, consoleValue: 'medium' },

  { key: 'particle_quality', label: 'Qualidade de Partículas', section: 'untested', category: 'particles', control: 'select',
    description: 'Fumaça, faíscas e poeira.', applyOnChange: true, consoleValue: 'medium' },
  { key: 'subsurface_scatter_quality', label: 'Pele (Subsurface)', section: 'untested', category: 'particles', control: 'select',
    description: 'Luz sob a pele (ex.: orelhas avermelhadas).', applyOnChange: false, consoleValue: 'medium' },
  { key: 'lens_flares_screen_res_div_exponent', label: 'Resolução de Lens Flares', section: 'untested', category: 'particles', control: 'number',
    description: 'Resolução de brilhos de lente (0 = cheia).', applyOnChange: true, consoleValue: 2 },

  { key: 'hair_gpu_memory_budget', label: 'Orçamento de Cabelo', section: 'untested', category: 'hair', control: 'select',
    description: 'Orçamento de memória para cabelo.', applyOnChange: true, consoleValue: 'high' },
  { key: 'hair_simulation_quality', label: 'Simulação de Cabelo', section: 'untested', category: 'hair', control: 'select',
    description: 'Movimento do cabelo com o vento.', applyOnChange: true, consoleValue: 'high' },

  { key: 'vehicle_max_texture_quality', label: 'Texturas de Veículos', section: 'untested', category: 'vehicles', control: 'select',
    description: 'Resolução das texturas dos carros.', applyOnChange: true, consoleValue: 'ultra' },
  { key: 'vehicle_lod_bias', label: 'LOD de Veículos', section: 'untested', category: 'vehicles', control: 'float',
    description: 'Quando carros trocam para modelos simples.', applyOnChange: true, consoleValue: 0 },
  { key: 'vehicle_hd_count', label: 'Veículos HD Simultâneos', section: 'untested', category: 'vehicles', control: 'number',
    description: 'Quantos carros mantêm modelo HD ao mesmo tempo.', applyOnChange: true, consoleValue: 2 },
  { key: 'vehicle_texture_limit', label: 'Limite de Textura (Veículos)', section: 'untested', category: 'vehicles', control: 'select',
    description: 'Limite de texturas para veículos.', applyOnChange: true, consoleValue: 'ultra' },
  { key: 'damage_models_enabled', label: 'Modelos de Dano', section: 'untested', category: 'vehicles', control: 'boolean',
    description: 'Danos visíveis nos veículos.', applyOnChange: true, consoleValue: 'on' },

  { key: 'texture_quality', label: 'Qualidade de Texturas', section: 'untested', category: 'character', control: 'select',
    description: 'Resolução geral das texturas.', applyOnChange: true, consoleValue: 'ultra' },
  { key: 'ped_max_texture_quality', label: 'Texturas de Pessoas', section: 'untested', category: 'character', control: 'select',
    description: 'Resolução de roupas e pele dos personagens.', applyOnChange: true, consoleValue: 'ultra' },
  { key: 'ped_prop_max_texture_quality', label: 'Texturas de Acessórios', section: 'untested', category: 'character', control: 'select',
    description: 'Texturas de bonés, óculos e acessórios.', applyOnChange: true, consoleValue: 'ultra' },
  { key: 'weapon_max_texture_quality', label: 'Texturas de Armas', section: 'untested', category: 'weapons', control: 'select',
    description: 'Resolução das texturas de armas.', applyOnChange: true, consoleValue: 'medium' },
  { key: 'weapon_texture_limit', label: 'Limite de Textura (Armas)', section: 'untested', category: 'weapons', control: 'select',
    description: 'Limite de texturas para armas.', applyOnChange: true, consoleValue: 'ultra' },
  { key: 'pom_quality', label: 'Profundidade de Chão', section: 'untested', category: 'character', control: 'select',
    description: 'Relevo falso em asfalto e calçadas.', applyOnChange: true, consoleValue: 'medium' },
  { key: 'decal_quality', label: 'Decais', section: 'untested', category: 'character', control: 'select',
    description: 'Lixo, rachaduras e marcações pintadas.', applyOnChange: true, consoleValue: 'high' },

  { key: 'ssro_sample_count', label: 'Amostras SSRO', section: 'untested', category: 'misc', control: 'number',
    description: 'Passos de reflexos em tela (screen-space).', applyOnChange: true, consoleValue: 2 },
  { key: 'directional_screen_space_shadow_quality', label: 'Sombras de Contato (SS)', section: 'untested', category: 'misc', control: 'number',
    description: 'Sombras de contato do sol em screen-space.', applyOnChange: true, consoleValue: 0 },
  { key: 'sharpen_intensity', label: 'Intensidade de Nitidez', section: 'untested', category: 'misc', control: 'float',
    description: 'Nitidez geral aplicada na imagem.', applyOnChange: true, consoleValue: 0 },
  { key: 'manual_mip_bias', label: 'MIP Bias Manual', section: 'untested', category: 'misc', control: 'float',
    description: 'Ajuste manual de MIP (bias de textura).', applyOnChange: true, consoleValue: 0 },
  { key: 'texture_level_bias', label: 'Nível de Textura (Bias)', section: 'untested', category: 'misc', control: 'float',
    description: 'Bias de nível de textura.', applyOnChange: true, consoleValue: 0 },
  { key: 'max_tex_upgrades_per_frame', label: 'Uploads de Textura por Quadro', section: 'untested', category: 'misc', control: 'number',
    description: 'Quantas texturas carregam por quadro (streaming).', applyOnChange: true, consoleValue: 5 },
  { key: 'texture_streaming_quality', label: 'Streaming de Texturas', section: 'untested', category: 'misc', control: 'select',
    description: 'Rapidez de carregamento e descarregamento de texturas.', applyOnChange: true, consoleValue: 'medium' },
  { key: 'transfer_queues_enabled', label: 'Filas de Transferência', section: 'untested', category: 'misc', control: 'boolean',
    description: 'Usa filas de transferência de GPU.', applyOnChange: true, consoleValue: 'on' },
  { key: 'async_compute_enabled', label: 'Compute Assíncrono', section: 'untested', category: 'misc', control: 'boolean',
    description: 'Computação assíncrona na GPU.', applyOnChange: true, consoleValue: 'on' },
  { key: 'vrs_enabled', label: 'VRS', section: 'untested', category: 'misc', control: 'boolean',
    description: 'Rate shading variável. Pode quebrar vidros.', applyOnChange: true, consoleValue: 'off' },
  { key: 'map_msaa', label: 'MSAA no Mapa', section: 'untested', category: 'misc', control: 'boolean',
    description: 'Multi-sample anti-aliasing no mapa.', applyOnChange: true, consoleValue: 'off' },
  { key: 'graphics_quality_preset', label: 'Preset Gráfico do Jogo', section: 'untested', category: 'misc', control: 'select',
    description: 'Preset global do menu do jogo (0 = mais baixo, 3 = mais alto).', applyOnChange: true },
];

export const SETTINGS_META_MAP: Record<string, SettingMeta> = Object.fromEntries(
  SETTINGS_META.map(m => [m.key, m])
);

export function getMeta(key: string): SettingMeta | undefined {
  return SETTINGS_META_MAP[key];
}

/**
 * Formata um valor para exibição, tratando ausência como "Padrão".
 * Nunca altera o valor real — apenas a representação visual.
 */
export function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'Padrão';
  if (value === 'default') return 'Padrão';
  if (value === 'on') return 'Ligado';
  if (value === 'off') return 'Desligado';
  if (typeof value === 'boolean') return value ? 'Ligado' : 'Desligado';
  return String(value);
}

/** Compara dois valores ignorando a representação "Padrão" para ausência. */
export function valueEquals(a: unknown, b: unknown): boolean {
  const norm = (v: unknown) => (v === undefined || v === null || v === '' || v === 'default' ? 'default' : v);
  return String(norm(a)) === String(norm(b));
}
