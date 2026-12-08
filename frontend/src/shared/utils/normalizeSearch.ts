const DIACRITICS_PATTERN = /[̀-ͯ]/g;

export function normalizeSearch(text: string) {
  return text.normalize("NFD").replace(DIACRITICS_PATTERN, "").toLowerCase();
}
