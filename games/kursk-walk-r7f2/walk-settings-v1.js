const key = 'chance-walk-settings-v1';
const defaults = {snow: true, wind: true, drift: true, prints: true, quality: 'auto', temperature: 0, light: 100, fog: 100, distance: 100};

export function attachWalkSettings(panel) {
  const inputs = [...panel.querySelectorAll('input, select')];
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(key)) ?? {quality: localStorage.getItem('kursk-walk-quality')};
  } catch { /* Storage is optional in embedded browsers. */ }
  let revision = 0;
  const settings = {...defaults};
  function apply(values) {
    for (const input of inputs) {
      const {name, type} = input;
      const value = values[name];
      if (type === 'checkbox') input.checked = typeof value === 'boolean' ? value : defaults[name];
      else if (type === 'range') input.value = typeof value === 'number' && Number.isFinite(value) ? value : defaults[name];
      else input.value = ['auto', 'economy', 'full'].includes(value) ? value : defaults[name];
    }
  }
  function update(persist = true) {
    for (const input of inputs) {
      settings[input.name] = input.type === 'checkbox' ? input.checked : (input.type === 'range' ? input.valueAsNumber : input.value);
    }
    revision++;
    try { if (persist) localStorage.setItem(key, JSON.stringify(settings)); }
    catch { /* The current session still uses the selected values. */ }
  }
  apply(saved);
  update(false);
  panel.addEventListener('input', () => update());
  panel.querySelector('#settings-reset').addEventListener('click', () => {
    apply(defaults);
    update();
  });
  return {settings, get revision() { return revision; }};
}
