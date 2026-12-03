export const normalizeScientificName = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase();

/** A search result is not an identity match: require the active avian species itself. */
export function selectExactPhotoTaxon(results: unknown, scientificName: string) {
  if (!Array.isArray(results)) return undefined;
  const expected = normalizeScientificName(scientificName);
  return results.find(t => t && typeof t.name === 'string'
    && normalizeScientificName(t.name) === expected
    && t.rank === 'species' && t.is_active === true && t.iconic_taxon_name === 'Aves'
    && typeof (t.default_photo?.medium_url || t.default_photo?.square_url) === 'string'
    && (t.default_photo?.medium_url || t.default_photo?.square_url).startsWith('https://'));
}

export async function fetchExactSpeciesPhoto(scientificName: string): Promise<{photoUrl?:string;commonName?:string}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(scientificName)}&rank=species&locale=en`, {signal:controller.signal});
    if (!response.ok) return {};
    const data = await response.json();
    const taxon = selectExactPhotoTaxon(data.results, scientificName);
    if (!taxon) return {};
    return {photoUrl:taxon.default_photo.medium_url || taxon.default_photo.square_url,
      commonName:typeof taxon.preferred_common_name === 'string' ? taxon.preferred_common_name : undefined};
  } catch { return {}; }
  finally { clearTimeout(timer); }
}
