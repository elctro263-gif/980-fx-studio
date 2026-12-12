// 980 FX Studio — Home — © 980
{
  const { $, el, go } = U;
  const T = [
    ['citizen', 'Citizen', 'Live 3D sky: sky and cloud colours, clouds texture, Download Full Pack.'],
    ['sounds', 'Sounds', 'Multi-track weapon sound creator: Heavy, MK2, Headshot, Reload, Dual, Enemy.'],
    ['lab', 'Sound Lab', 'Change only what you want in a sound pack, history, batch library.'],
    ['bloodfx', 'BloodFX', 'Your particle into bloodfx.dat: head, body or everywhere.'],
    ['btex', 'BloodFx Texture', 'Edit every texture of core.ypt: colours, presets, layers, atlas frames.'],
    ['kill', 'Kill Effect', 'The screen when you kill: colours, edges, glow, live test.'],
    ['rpf', 'RPF Explorer', 'Open any RPF, view and edit YPT / YTD textures, save straight back.'],
  ];
  for (const [pg, t, d] of T) $('#tiles').append(el('div', { class: 'panel tile', onclick: () => go(pg) }, el('b', {}, t), el('span', { class: 'sub' }, d)));
}
