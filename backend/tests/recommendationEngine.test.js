import { buildRecommendations } from '../services/recommendation/recommendationEngine.js';

describe('buildRecommendations', () => {
  it('returns only resources matching the focus subject when one is provided', () => {
    const signals = {
      focusSubject: 'DSA',
      subjects: ['Mass Transfer'],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: ['Mass Transfer'],
    };

    const recs = buildRecommendations(signals);

    expect(recs.length).toBeGreaterThan(0);
    recs.forEach((rec) => {
      const terms = [rec.category.toLowerCase(), ...(rec.tags || []).map((t) => t.toLowerCase())];
      expect(terms).toContain('dsa');
    });
  });

  it('does not let unrelated top categories leak into focus-subject results', () => {
    const signals = {
      focusSubject: 'Chemical Engineering',
      subjects: [],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: ['DSA'],
    };

    const recs = buildRecommendations(signals);

    recs.forEach((rec) => {
      expect(rec.category.toLowerCase()).not.toBe('dsa');
      expect(rec.tags || []).not.toContain('dsa');
    });
  });

  it('matches branch-level focus subjects to resources tagged with the branch code', () => {
    const signals = {
      focusSubject: 'Chemical Engineering',
      subjects: [],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: [],
    };

    const recs = buildRecommendations(signals);

    expect(recs.length).toBeGreaterThan(0);
    recs.forEach((rec) => {
      const terms = [rec.category.toLowerCase(), ...(rec.tags || []).map((t) => t.toLowerCase())];
      expect(terms).toContain('che');
    });
  });

  it('still uses Pomodoro top categories when no focus subject is given', () => {
    const signals = {
      focusSubject: undefined,
      subjects: [],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: ['DSA'],
    };

    const recs = buildRecommendations(signals);

    expect(recs.length).toBeGreaterThan(0);
    const dsaRec = recs.find((rec) => rec.category.toLowerCase() === 'dsa');
    expect(dsaRec).toBeDefined();
  });

  it('returns resources for electrical engineering subjects', () => {
    const signals = {
      focusSubject: 'Electrical Machines I',
      subjects: [],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: [],
    };

    const recs = buildRecommendations(signals);

    expect(recs.length).toBeGreaterThan(0);
    recs.forEach((rec) => {
      const terms = [rec.category.toLowerCase(), ...(rec.tags || []).map((t) => t.toLowerCase())];
      expect(terms).toContain('ee');
    });
  });

  it('returns resources for mechanical engineering subjects', () => {
    const signals = {
      focusSubject: 'Machine Design I',
      subjects: [],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: [],
    };

    const recs = buildRecommendations(signals);

    expect(recs.length).toBeGreaterThan(0);
    recs.forEach((rec) => {
      const terms = [rec.category.toLowerCase(), ...(rec.tags || []).map((t) => t.toLowerCase())];
      expect(terms).toContain('me');
    });
  });

  it('returns resources for civil engineering subjects', () => {
    const signals = {
      focusSubject: 'Structural Analysis I',
      subjects: [],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: [],
    };

    const recs = buildRecommendations(signals);

    expect(recs.length).toBeGreaterThan(0);
    recs.forEach((rec) => {
      const terms = [rec.category.toLowerCase(), ...(rec.tags || []).map((t) => t.toLowerCase())];
      expect(terms).toContain('ce');
    });
  });
});
