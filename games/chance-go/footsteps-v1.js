export const footstepFamilies = Object.freeze({step_ice: 16, step_packed: 10, step_deep: 10});

export function stepEvent(softness, speed, hasSnowDepth) {
  if (softness >= 0.68) return 'step_deep';
  if (hasSnowDepth && softness <= 0.24 && speed >= 3.55) return 'step_ice';
  return 'step_packed';
}

export async function registerAstraSteps(foley) {
  const response = await fetch(new URL('./foley/astra/manifest.json', import.meta.url));
  if (!response.ok) throw new Error('Пакет шагов недоступен');
  const manifest = await response.json();
  if (manifest.version !== 1) throw new Error('Неподдерживаемый манифест шагов');
  for (const [family, count] of Object.entries(footstepFamilies)) {
    const files = manifest.groups?.[family];
    if (!Array.isArray(files) || files.length !== count || files.some(item => !/^astra\/(ice_fast|snow_packed|snow_deep)_\d{2}\.ogg$/.test(item.file))) {
      throw new Error('Неполная группа звуков шагов');
    }
    foley.registerStream(family, files.map(item => item.file));
  }
}

export function warmAstraSteps(foley) {
  return Promise.all(Object.keys(footstepFamilies).map(family => foley.warmStream(family)));
}
