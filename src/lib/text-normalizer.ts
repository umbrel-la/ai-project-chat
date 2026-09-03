const stopWords = new Set(["что", "как", "когда", "где", "это", "про", "для", "по", "на", "и", "а", "с", "в", "у", "не", "ли", "меня", "объект"]);

export function normalizeText(value: string) {
  return value.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}+]+/gu, " ").replace(/\s+/g, " ").trim();
}

export function significantWords(value: string) {
  return normalizeText(value).split(" ").filter((word) => word.length > 2 && !stopWords.has(word));
}
