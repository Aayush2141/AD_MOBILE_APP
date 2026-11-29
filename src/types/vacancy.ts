/**
 * vacancy.ts — TypeScript type definitions for DRDO RAC advertised vacancies.
 */

import { DocumentType } from './document';

export interface Vacancy {
  /** Unique identifier for the vacancy */
  id: string;
  /** Job title / post name */
  title: string;
  /** DRDO laboratory or department name */
  department: string;
  /** Application deadline in ISO 8601 date format (YYYY-MM-DD) */
  lastDate: string;
  /** Document types required for this vacancy */
  requiredDocuments: DocumentType[];
}
