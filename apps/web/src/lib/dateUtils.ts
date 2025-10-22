/**
 * Formata o score de confiança como porcentagem
 */
export function formatConfidenceScore(score: number): string {
  return `${Math.round(score * 100)}%`;
}

/**
 * Retorna classes CSS baseadas no score de confiança
 */
export function getConfidenceColor(score: number): {
  badge: string;
  text: string;
} {
  if (score >= 0.8) {
    return {
      badge:
        "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
      text: "text-green-700 dark:text-green-300",
    };
  } else if (score >= 0.5) {
    return {
      badge:
        "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
      text: "text-yellow-700 dark:text-yellow-300",
    };
  } else {
    return {
      badge: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
      text: "text-red-700 dark:text-red-300",
    };
  }
}

/**
 * Trunca texto de contexto para exibição
 */
export function truncateContext(text: string, maxLength: number = 80): string {
  if (!text || text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength) + "...";
}

/**
 * Destaca a data encontrada no texto de contexto
 * Retorna array com partes do texto e indicadores de highlight
 */
export function highlightDateInContext(
  contextText: string
): Array<{ text: string; highlight: boolean }> {
  if (!contextText) {
    return [{ text: "", highlight: false }];
  }

  // Padrões comuns de data em português
  const datePatterns = [
    // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY
    /\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}/g,
    // DD de MMMM de YYYY
    /\d{1,2}\s+de\s+\w+\s+de\s+\d{4}/gi,
    // MMMM de YYYY
    /\w+\s+de\s+\d{4}/gi,
    // DD/MM, DD-MM
    /\d{1,2}[\/\-\.]\d{1,2}/g,
  ];

  let matches: Array<{ start: number; end: number }> = [];

  // Encontra todas as ocorrências de padrões de data
  for (const pattern of datePatterns) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match;
    while ((match = regex.exec(contextText)) !== null) {
      matches.push({
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }

  // Remove duplicatas e ordena
  matches = matches
    .filter(
      (match, index, self) =>
        index ===
        self.findIndex((m) => m.start === match.start && m.end === match.end)
    )
    .sort((a, b) => a.start - b.start);

  if (matches.length === 0) {
    return [{ text: contextText, highlight: false }];
  }

  // Constrói o array de partes com highlights
  const parts: Array<{ text: string; highlight: boolean }> = [];
  let lastIndex = 0;

  for (const match of matches) {
    // Adiciona texto antes da data
    if (match.start > lastIndex) {
      parts.push({
        text: contextText.substring(lastIndex, match.start),
        highlight: false,
      });
    }

    // Adiciona a data com highlight
    parts.push({
      text: contextText.substring(match.start, match.end),
      highlight: true,
    });

    lastIndex = match.end;
  }

  // Adiciona texto restante
  if (lastIndex < contextText.length) {
    parts.push({
      text: contextText.substring(lastIndex),
      highlight: false,
    });
  }

  return parts;
}
