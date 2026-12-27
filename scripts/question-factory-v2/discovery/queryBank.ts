import queryBankData from './queryBank.json';
import type { ExamKey } from '../types';

export interface QueryBankSkillEntry {
  skillSlug: string;
  nameAr: string;
  nameEn: string;
}

export interface QueryBankSchema {
  defaultYear: number;
  arabicModifiers: string[];
  englishModifiers: string[];
  exams: Record<ExamKey, Record<string, QueryBankSkillEntry[]>>;
}

export interface GeneratedQuery {
  exam: ExamKey;
  section: string;
  skillSlug: string;
  language: 'ar' | 'en';
  modifier: string;
  year: number;
  query: string;
}

const BANK = queryBankData as QueryBankSchema;

export function loadQueryBank(): QueryBankSchema {
  return BANK;
}

export function generateDiscoveryQueries(params: {
  exam: ExamKey;
  section?: string;
  skillSlug?: string;
  year?: number;
  maxQueries?: number;
  bank?: QueryBankSchema;
}): GeneratedQuery[] {
  const bank = params.bank ?? BANK;
  const year = params.year ?? bank.defaultYear;
  const examSections = bank.exams[params.exam];
  if (!examSections) return [];

  const sectionNames = params.section
    ? Object.keys(examSections).filter((s) => s.toLowerCase() === params.section!.toLowerCase())
    : Object.keys(examSections);

  const queries: GeneratedQuery[] = [];
  for (const sec of sectionNames) {
    const skills = examSections[sec] ?? [];
    const filteredSkills = params.skillSlug
      ? skills.filter((sk) => sk.skillSlug === params.skillSlug)
      : skills;

    for (const sk of filteredSkills) {
      for (const mod of bank.arabicModifiers) {
        queries.push({
          exam: params.exam,
          section: sec,
          skillSlug: sk.skillSlug,
          language: 'ar',
          modifier: mod,
          year,
          query: `${mod} ${sk.nameAr} ${year}`,
        });
      }
      for (const mod of bank.englishModifiers) {
        queries.push({
          exam: params.exam,
          section: sec,
          skillSlug: sk.skillSlug,
          language: 'en',
          modifier: mod,
          year,
          query: `${sk.nameEn} ${mod} ${year}`,
        });
      }
    }
  }

  return params.maxQueries ? queries.slice(0, params.maxQueries) : queries;
}
