/**
 * verificationService.ts — Document verification orchestrator.
 *
 * Pull vs Push:
 *   The app currently simulates polling job status (pull) via timed stage
 *   transitions and an onProgress callback. In production with long-running
 *   IDP jobs, a WebSocket subscription or push notification listener would
 *   replace this polling loop to stream stage updates from the server.
 */

import { USE_MOCK } from '../constants/config';
import { Biodata } from '../types/biodata';
import {
  DocumentType,
  ExtractedField,
  VerificationJobStatus,
  VerificationResult,
} from '../types/document';
import { compareFields } from '../utils/compareFields';
import { extractDocumentFields } from './apiClient';
import { PickedFile } from './filePicker';

/** Returns a set of hardcoded ExtractedField objects for the given type. */
function getMockFields(type: DocumentType): ExtractedField[] {
  switch (type) {
    case 'marksheet':
      return [
        { key: 'candidate_name', value: 'Rahul Sharma',              confidence: 0.97, matchesBiodata: true },
        { key: 'father_name',    value: 'Suresh Sharma',             confidence: 0.95, matchesBiodata: true },
        { key: 'date_of_birth',  value: '2000-08-15',                confidence: 0.96, matchesBiodata: true },
        { key: 'cgpa',           value: '7.8',                       confidence: 0.92, matchesBiodata: true },
        { key: 'university',     value: 'Delhi Technological Univ.', confidence: 0.98, matchesBiodata: true },
      ];
    case 'gate':
      return [
        { key: 'candidate_name', value: 'Rahul Sharma',        confidence: 0.96, matchesBiodata: true },
        { key: 'father_name',    value: 'Suresh Sharma',       confidence: 0.94, matchesBiodata: true },
        { key: 'gate_score',     value: '712',                 confidence: 0.99, matchesBiodata: true },
        { key: 'discipline',     value: 'Electronics & Comm.', confidence: 0.97, matchesBiodata: true },
      ];
    default:
      return [
        { key: 'candidate_name',     value: 'Rahul Sharma', confidence: 0.97, matchesBiodata: true },
        { key: 'father_name',        value: 'Suresh Sharma', confidence: 0.93, matchesBiodata: true },
        { key: 'date_of_birth',      value: '15/08/2000',    confidence: 0.91, matchesBiodata: true },
        { key: 'certificate_number', value: 'CERT-2023-01',  confidence: 0.89, matchesBiodata: true },
      ];
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface VerifyDocumentOptions {
  onProgress?: (status: VerificationJobStatus) => void;
  /** Optional override for deterministic testing/retries */
  simulateFailureChance?: number;
  /** Reuse an existing verification id when retrying a failed job */
  verificationId?: string;
}

/**
 * verifyDocument — runs the document verification lifecycle:
 * uploading -> extracting -> verifying -> done (or failed).
 */
export async function verifyDocument(
  documentType: DocumentType,
  file: PickedFile,
  biodata: Biodata,
  options: VerifyDocumentOptions = {},
): Promise<VerificationResult> {
  const { onProgress, simulateFailureChance = 0.15, verificationId } = options;
  const startTime = Date.now();

  if (USE_MOCK) {
    onProgress?.('uploading');
    await wait(450);

    onProgress?.('extracting');
    await wait(550);

    // Small random chance of transient failure so retry flow can be exercised
    if (Math.random() < simulateFailureChance) {
      onProgress?.('failed');
      throw new Error('Document extraction timed out. Please retry.');
    }

    onProgress?.('verifying');
    await wait(400);

    const extractedFields = getMockFields(documentType);
    const result = compareFields(
      biodata,
      extractedFields,
      documentType,
      Date.now() - startTime,
      verificationId,
    );
    onProgress?.('done');
    return result;
  }

  onProgress?.('uploading');
  onProgress?.('extracting');

  try {
    const apiResponse = await extractDocumentFields({
      documentType,
      file: {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      },
    });

    onProgress?.('verifying');
    const extractedFields: ExtractedField[] = apiResponse.fields.map((f) => ({
      key: f.key,
      value: f.value,
      confidence: f.confidence,
      matchesBiodata: true,
    }));

    const result = compareFields(
      biodata,
      extractedFields,
      documentType,
      apiResponse.processingTimeMs ?? Date.now() - startTime,
      verificationId,
    );
    onProgress?.('done');
    return result;
  } catch (err) {
    onProgress?.('failed');
    throw err;
  }
}
