// Avoid hardcoding business vocab. Latest list wins.
export type Vocabulary = Readonly<Record<string, string>>;

export type Translate = (key: string, values?: Readonly<Record<string, string | number>>) => string;

export function mergeVocabulary(...layers: ReadonlyArray<Vocabulary | undefined>): Vocabulary {
  const merged: Record<string, string> = {};
  for (const layer of layers) {
    if (layer) Object.assign(merged, layer);
  }
  return Object.freeze(merged);
}

export function createTranslator(vocabulary: Vocabulary): Translate {
  return (key, values) => {
    const text = vocabulary[key] ?? key;
    if (!values) return text;
    return text.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in values ? String(values[name]) : match,
    );
  };
}
