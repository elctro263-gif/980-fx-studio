// 980 FX Studio — weather timecycle (w_*.xml / citizen timecycle) reader & writer — © 980
(function (root) {
  'use strict';
  const CYC = /<cycle\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/cycle>/g;
  const REG = /<region\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/region>/g;
  const TAG = /<([A-Za-z0-9_]+)>([-\d.eE\s]+)<\/\1>/g;
  function cycles(text) {
    const out = []; let c; CYC.lastIndex = 0;
    while ((c = CYC.exec(text))) {
      const regions = []; let r; const re = new RegExp(REG.source, 'g'); const base = c.index + c[0].indexOf(c[2]);
      while ((r = re.exec(c[2]))) regions.push({ name: r[1], start: base + r.index, end: base + r.index + r[0].length });
      out.push({ name: c[1], regions });
    }
    return out;
  }
  function locRegion(text, cycle, region) {
    const c = cycles(text).find((x) => x.name === cycle); if (!c) return null;
    return c.regions.find((r) => r.name === region) || c.regions[0] || null;
  }
  /** { tag: number[] } for one cycle/region */
  function params(text, cycle, region) {
    const r = locRegion(text, cycle, region); if (!r) return {};
    const body = text.slice(r.start, r.end); const out = {}; let m; const re = new RegExp(TAG.source, 'g');
    while ((m = re.exec(body))) out[m[1]] = m[2].trim().split(/\s+/).map(Number);
    return out;
  }
  /** values: { tag: number[] } — writes whole arrays */
  function write(text, cycle, region, values) {
    const r = locRegion(text, cycle, region); if (!r) throw new Error('cycle/region not found');
    let body = text.slice(r.start, r.end);
    for (const k in values) {
      const re = new RegExp('<' + k + '>([-\\d.eE\\s]+)</' + k + '>');
      const v = values[k].map((x) => (+x).toFixed(6)).join(' ');
      if (re.test(body)) body = body.replace(re, '<' + k + '>' + v + '</' + k + '>');
    }
    return text.slice(0, r.start) + body + text.slice(r.end);
  }
  // sky colours shown in the editor: label -> candidate tag bases (first one that exists is used)
  const SKY = [
    ['Sky Zenith', ['sky_zenith_col']],
    ['Zenith Transition', ['sky_zenith_transition_col']],
    ['East Horizon', ['sky_azimuth_east_col', 'sky_east_horizon_col']],
    ['Horizon Transition', ['sky_azimuth_transition_col', 'sky_horizon_transition_col']],
    ['West Horizon', ['sky_azimuth_west_col', 'sky_west_horizon_col']],
    ['Cloud Mid', ['sky_cloud_mid_col']],
    ['Cloud Base', ['sky_cloud_base_col']],
    ['Cloud Shadow', ['sky_cloud_shadow_col', 'sky_cloud_filler_col']],
    ['Small Clouds', ['sky_small_cloud_col']],
  ];
  const LIGHT = [
    ['Sun Light', ['light_dir_col']],
    ['Sun Disc', ['sky_sun_col']],
    ['Moon', ['sky_moon_col']],
    ['Ambient Up', ['light_natural_amb_up']],
    ['Ambient Down', ['light_natural_amb_down']],
    ['Artificial Light', ['light_artificial_int_down', 'light_artificial_ext_down']],
    ['Fog', ['fog_col', 'fog_base_col']],
    ['Fog (sun side)', ['fog_sun_col']],
    ['Moon Glow', ['sky_moon_glow_col', 'moon_glow_col']],
  ];
  const DENSITY = ['sky_cloud_density_mult', 'sky_cloud_density_bias', 'sky_cloud_detail_strength', 'sky_cloud_overall_strength'];
  function skyMap(p, list = SKY) {
    return list.map(([label, cands]) => { const base = cands.find((b) => p[b + '_r'] && p[b + '_g'] && p[b + '_b']); return { label, base: base || null }; });
  }
  const api = { cycles, params, write, skyMap, SKY, LIGHT, DENSITY };
  if (typeof module !== 'undefined') module.exports = api; else root.Weather = api;
})(this);
