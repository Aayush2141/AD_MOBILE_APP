/// <reference types="jest" />
import { isRequired, isValidDob, validateBiodata } from '../validation';
import { Biodata } from '../../types/biodata';

describe('validation utilities', () => {
  describe('isRequired', () => {
    it('returns false for empty or whitespace-only strings', () => {
      expect(isRequired('')).toBe(false);
      expect(isRequired('   ')).toBe(false);
    });

    it('returns true for non-empty strings', () => {
      expect(isRequired('Rahul')).toBe(true);
      expect(isRequired('  Rahul  ')).toBe(true);
    });
  });

  describe('isValidDob', () => {
    it('accepts valid DD/MM/YYYY calendar dates', () => {
      expect(isValidDob('15/08/2000')).toBe(true);
      expect(isValidDob('29/02/2000')).toBe(true); // leap year
    });

    it('rejects wrong formats and impossible calendar dates', () => {
      expect(isValidDob('2000-08-15')).toBe(false);
      expect(isValidDob('15-08-2000')).toBe(false);
      expect(isValidDob('31/02/2000')).toBe(false);
      expect(isValidDob('29/02/2001')).toBe(false); // non-leap year
      expect(isValidDob('15/13/2000')).toBe(false);
      expect(isValidDob('not-a-date')).toBe(false);
    });
  });

  describe('validateBiodata', () => {
    it('returns no errors when all fields are valid', () => {
      const valid: Biodata = {
        fullName: 'Rahul Sharma',
        dateOfBirth: '15/08/2000',
        fatherName: 'Suresh Sharma',
        documentReference: '7.8',
      };
      expect(validateBiodata(valid)).toEqual({});
    });

    it('returns errors for all missing required fields', () => {
      const empty: Biodata = {
        fullName: '',
        dateOfBirth: '',
        fatherName: '  ',
        documentReference: '',
      };
      const errors = validateBiodata(empty);
      expect(errors.fullName).toBeDefined();
      expect(errors.dateOfBirth).toBeDefined();
      expect(errors.fatherName).toBeDefined();
      expect(errors.documentReference).toBeDefined();
    });

    it('returns a specific DOB error for invalid date format', () => {
      const data: Biodata = {
        fullName: 'Rahul Sharma',
        dateOfBirth: '2000-08-15',
        fatherName: 'Suresh Sharma',
        documentReference: '712',
      };
      const errors = validateBiodata(data);
      expect(Object.keys(errors)).toEqual(['dateOfBirth']);
      expect(errors.dateOfBirth).toContain('DD/MM/YYYY');
    });
  });
});
