import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import * as chrono from 'chrono-node';

interface ExtractedDate {
  date: Date;
  dateString: string; // YYYY-MM-DD format
  labelSuggestion: string;
  contextText: string;
  confidenceScore: number;
}

type Params = {
  text: string;
};

type Response = ExtractedDate[];

@Injectable()
export class ParseTextDatesUseCase implements IUseCase<Params, Response> {
  // Keywords that suggest important dates
  private readonly importantKeywords = [
    'vencimento',
    'vence',
    'prazo',
    'válido até',
    'validade',
    'entrega',
    'entregar',
    'até',
    'limite',
    'deadline',
    'pagamento',
    'pagar',
    'renovação',
    'renovar',
    'expiração',
    'expira',
    'término',
    'termina',
    'conclusão',
    'concluir',
    'vigência',
    'dias',
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
    'mes',
    'mês',
    'meses',
  ];

  public async execute(params: Params): Promise<Response> {
    const { text } = params;

    if (!text || text.trim().length === 0) {
      return [];
    }

    const extractedDates: ExtractedDate[] = [];
    const now = new Date();

    // Brazilian Portuguese parser: dd/mm/aaaa (the default English parser
    // reads 10/01/2027 as October 1st) and month names ("15 de março").
    const parsedResults = chrono.pt.parse(text, now, { forwardDate: true });

    // A range ("01/02/2027 - 31/01/2028") is one result; its end is often
    // the date that matters (end of a vigência), so suggest both ends.
    const components = parsedResults.flatMap((result) =>
      [result.start, result.end]
        .filter((component): component is chrono.ParsedComponents =>
          Boolean(component),
        )
        .map((component) => ({ result, component })),
    );

    for (const { result, component } of components) {
      const parsedDate = component.date();

      // Only include future dates
      if (parsedDate <= now) {
        continue;
      }

      // Extract context around the date (50 chars before and after)
      const dateIndex = result.index;
      const contextStart = Math.max(0, dateIndex - 50);
      const contextEnd = Math.min(
        text.length,
        dateIndex + result.text.length + 50,
      );
      let contextText = text.substring(contextStart, contextEnd).trim();

      // Clean up context
      contextText = contextText.replace(/\s+/g, ' ');
      if (contextStart > 0) {
        contextText = '...' + contextText;
      }
      if (contextEnd < text.length) {
        contextText = contextText + '...';
      }

      // Calculate confidence score based on context
      const confidenceScore = this.calculateConfidence(contextText, component);

      // Suggest label based on context
      const labelSuggestion = this.suggestLabel(contextText);

      // Format date as YYYY-MM-DD
      const year = parsedDate.getFullYear();
      const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
      const day = String(parsedDate.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;

      extractedDates.push({
        date: parsedDate,
        dateString,
        labelSuggestion,
        contextText,
        confidenceScore,
      });
    }

    // Remove duplicates (same date and similar context)
    const uniqueDates = this.removeDuplicates(extractedDates);

    // Sort by date (earliest first)
    uniqueDates.sort((a, b) => a.date.getTime() - b.date.getTime());

    return uniqueDates;
  }

  private calculateConfidence(
    contextText: string,
    component: chrono.ParsedComponents,
  ): number {
    let score = 0.5; // Base confidence

    // Increase confidence if important keywords are found
    const lowerContext = contextText.toLowerCase();
    for (const keyword of this.importantKeywords) {
      if (lowerContext.includes(keyword)) {
        score += 0.1;
        break; // Only count once
      }
    }

    // Increase confidence if date is explicit (has day, month, year)
    if (component.isCertain('day') && component.isCertain('month')) {
      score += 0.2;
    }

    // Increase confidence if year is certain
    if (component.isCertain('year')) {
      score += 0.1;
    }

    // Cap at 1.0
    return Math.min(score, 1.0);
  }

  private suggestLabel(contextText: string): string {
    const lowerContext = contextText.toLowerCase();

    // Check for specific keywords and suggest appropriate labels
    if (
      lowerContext.includes('vencimento') ||
      lowerContext.includes('vence') ||
      lowerContext.includes('pagamento')
    ) {
      return 'Vencimento';
    }

    if (lowerContext.includes('prazo') || lowerContext.includes('limite')) {
      return 'Prazo';
    }

    if (
      lowerContext.includes('validade') ||
      lowerContext.includes('válido até') ||
      lowerContext.includes('expiração') ||
      lowerContext.includes('expira')
    ) {
      return 'Validade';
    }

    if (lowerContext.includes('entrega') || lowerContext.includes('entregar')) {
      return 'Entrega';
    }

    if (
      lowerContext.includes('renovação') ||
      lowerContext.includes('renovar')
    ) {
      return 'Renovação';
    }

    if (
      lowerContext.includes('término') ||
      lowerContext.includes('termina') ||
      lowerContext.includes('conclusão')
    ) {
      return 'Término';
    }

    // Default label
    return 'Data Importante';
  }

  private removeDuplicates(dates: ExtractedDate[]): ExtractedDate[] {
    const seen = new Map<string, ExtractedDate>();

    for (const extractedDate of dates) {
      const key = extractedDate.dateString;

      if (!seen.has(key)) {
        seen.set(key, extractedDate);
      } else {
        // Keep the one with higher confidence
        const existing = seen.get(key)!;
        if (extractedDate.confidenceScore > existing.confidenceScore) {
          seen.set(key, extractedDate);
        }
      }
    }

    return Array.from(seen.values());
  }
}
