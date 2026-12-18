// Ordered hints: the first eligible nonempty text wins.
export function normalizeHints(value) {
    if (typeof value === 'string') return value.trim() ? [{text:value}] : [];
    if (!Array.isArray(value)) return [];
    return value.filter(hint=>hint && typeof hint.text === 'string');
}

export function resolveHint(value, eligible) {
    return normalizeHints(value).find(hint=>hint.text.trim() && eligible(hint.when))?.text;
}
