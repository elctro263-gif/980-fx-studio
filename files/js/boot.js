// 980 FX Studio — boot (the license is checked first) — © 980
(async () => {
  let st = null; try { st = await api.licStatus(); } catch (e) { st = { ok: false, reason: 'none' }; }
  if (!st.ok) { LicenseGate.show(st); return; }
  const run = async (n, f) => { try { if (f) await f(); } catch (e) { console.error(n, e); } };
  for (const n of ['SoundsBoot', 'LabBoot', 'BloodfxBoot', 'BloodBoot', 'TextureBoot', 'CitizenBoot', 'KillBoot', 'RpfBoot']) await run(n, window[n]);
  window.FX_BOOTED = true;
  const pg = U.store.get('page', 'home'); U.go(document.querySelector(`#nav [data-pg="${pg}"]`) ? pg : 'home');
})();
