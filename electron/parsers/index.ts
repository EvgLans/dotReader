import fs from 'node:fs/promises';
import path from 'node:path';
import type { ParsedDocumentInput } from '../../src/types/models';
import { parseEpubBuffer } from './epubParser';
import { parseFb2Buffer } from './fb2Parser';
import { parsePdfBuffer } from './pdfParser';
import { parsePlainText, parseTxtBuffer } from './txtParser';
import { fetchAndParseUrl } from './urlParser';

export const SUPPORTED_FILE_EXTENSIONS = ['fb2', 'zip', 'epub', 'pdf', 'txt', 'md'];

export async function parseFileFromPath(filePath: string): Promise<ParsedDocumentInput> {
  const lower = filePath.toLowerCase();
  const buffer = await fs.readFile(filePath);

  if (lower.endsWith('.fb2') || lower.endsWith('.fb2.zip')) {
    return parseFb2Buffer(buffer, filePath);
  }
  if (lower.endsWith('.zip')) {
    // Пробуем как fb2.zip
    return parseFb2Buffer(buffer, filePath);
  }
  if (lower.endsWith('.epub')) {
    return parseEpubBuffer(buffer, filePath);
  }
  if (lower.endsWith('.pdf')) {
    return parsePdfBuffer(buffer, filePath);
  }
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return parseTxtBuffer(buffer, filePath);
  }

  const ext = path.extname(filePath) || 'без расширения';
  throw new Error(
    `Формат ${ext} пока не поддерживается. Поддерживаются: FB2, FB2.ZIP, EPUB, PDF, TXT, MD.`,
  );
}

export async function parseUrlInput(url: string): Promise<ParsedDocumentInput> {
  return fetchAndParseUrl(url);
}

export function parsePastedText(text: string, title?: string): ParsedDocumentInput {
  return parsePlainText(text, {
    title,
    sourceType: 'paste',
    sourceLabel: 'Вставленный текст',
  });
}
