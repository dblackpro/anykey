const decimal = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const single = new RegExp('^' + decimal + '$');
const pair = new RegExp('^(' + decimal + ')\\s*(?:[,;]|\\n)\\s*(' + decimal + ')$');
const normalize = text => text.trim().replaceAll('−', '-');

export function splitCoordinatePair(text) {
  const parts = pair.exec(normalize(text));
  return parts ? [parts[1], parts[2]] : null;
}

export function readCoordinates(latitude, longitude) {
  const latText = normalize(latitude);
  const lonText = normalize(longitude);
  const lat = Number(latText);
  const lon = Number(lonText);
  if (!single.test(latText) || !(Math.abs(lat) <= 90)) return {invalid: 'latitude'};
  if (!single.test(lonText) || !(Math.abs(lon) <= 180)) return {invalid: 'longitude'};
  return {lon, lat};
}

export function readCoordinatePair(text) {
  const parts = text.split(',');
  if (parts.length !== 2 || parts.some(part => !part.trim())) return {invalid: 'pair'};
  return readCoordinates(parts[0], parts[1]);
}
