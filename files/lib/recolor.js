// 980 FX Studio — texture recolour (same idea as the 980 colour packs) — © 980
(function (root) {
  'use strict';
  // textures recoloured in the 980 colour packs (980-Tan, 980-Blue, ...)
  const PACK = ['_explosion_clown_fireball_rgba', '_explosion_fireball', '_explosion_fireball_rgba', 'ptfx_blood_spray', 'ptfx_blood_spurt', 'ptfx_blood_squibs', 'ptfx_bubbles', 'ptfx_bubbles_sheet', 'ptfx_bubbles_trail_anim', 'ptfx_bullet_tracer', 'ptfx_cig_smoke_sheet', 'ptfx_embers_rgb', 'ptfx_exp_spark_glows', 'ptfx_fine_debris_sheet', 'ptfx_fire_tail', 'ptfx_fire_v2', 'ptfx_fire_v3', 'ptfx_flat_glow_rgb', 'ptfx_flipbook_fire_rgb', 'ptfx_flipbook_fire1_rgb', 'ptfx_glass_dots_sheet', 'ptfx_gloop', 'ptfx_glow', 'ptfx_glow_flat_rgb', 'ptfx_glow_impact_rgb', 'ptfx_glow_rgb', 'ptfx_heathaze_n', 'ptfx_insects_rgb', 'ptfx_lens_mud_splatter', 'ptfx_lens_snow_drop', 'ptfx_lens_water_drop', 'ptfx_lens_water_drop_blurry', 'ptfx_model_glass_shard1', 'ptfx_model_snow', 'ptfx_multi_sheet_006_mist', 'ptfx_muzzle_01', 'ptfx_muzzle_02', 'ptfx_muzzle_core_02', 'ptfx_muzzle_core_rgb', 'ptfx_ribbon_fire', 'ptfx_ribbon_gen_test', 'ptfx_ribbon_smoke', 'ptfx_ribbon_solid_pour', 'ptfx_ribbon_water_pour', 'ptfx_rubble', 'ptfx_smoke_billow_anim_rgba', 'ptfx_smoke_loop', 'ptfx_smoke_new_plumes', 'ptfx_smoke_sheet_6', 'ptfx_smoke_spikes', 'ptfx_smoke_static_rgba', 'ptfx_smoke_thin_anim', 'ptfx_smoke_wispy_anim', 'ptfx_sparks', 'ptfx_sparks_arcing_anim', 'ptfx_steam_anim', 'ptfx_water_dripping_rgb', 'ptfx_water_jets', 'ptfx_water_spike', 'ptfx_water_splash_kick', 'ptfx_water_splashes_sheet', 'ptfx_water_splashes_sheet_b', 'ptfx_water_splashes_sheet_c', 'ptfx_water_wake_blur', 'ptfx_white_wash_uni'];
  const PRESETS = { Black: '#202020', Blue: '#1a00ff', Bronze: '#cd7f32', Brown: '#8b4513', Burgundy: '#800020', Charcoal: '#36454f', Coral: '#ff7f50', Cream: '#fffdd0', Cyan: '#00ffff', Gold: '#ffd700', Gray: '#808080', Green: '#00ff00', Lavender: '#b57edc', Magenta: '#ff00ff', Maroon: '#800000', Mauve: '#e0b0ff', Mustard: '#ffdb58', NavyBlue: '#000080', Olive: '#808000', Orange: '#ff8000', Peach: '#ffcba4', Pink: '#ff69b4', Purple: '#8000ff', Red: '#ff0000', Rust: '#b7410e', Silver: '#c0c0c0', Tan: '#d2b48c', Teal: '#008080', Violet: '#8f00ff', Yellow: '#ffff00' };
  /** recolour: brightness of the original pixel x chosen colour x intensity; overflow spills to white. alpha kept */
  function recolor(src, hex, gain = 2, spill = true) {
    const n = parseInt(hex.slice(1), 16); const C = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const out = new Uint8ClampedArray(src.length);
    for (let i = 0; i < src.length; i += 4) {
      const l = (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255 * gain;
      let r = C[0] * l, g = C[1] * l, b = C[2] * l;
      if (spill) { const m = Math.max(r, g, b); if (m > 255) { const e = (m - 255) * 0.5; r += e; g += e; b += e; } }
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = src[i + 3];
    }
    return out;
  }
  const api = { PACK, PRESETS, recolor };
  if (typeof module !== 'undefined') module.exports = api; else root.Recolor = api;
})(this);
