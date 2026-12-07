import {
  buildRecommendations,
  buildDatabaseRecommendations,
} from '../services/recommendation/recommendationEngine.js';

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

describe('buildDatabaseRecommendations', () => {
  it('returns admin-uploaded database resources even when student subjects differ', () => {
    const dbResources = [
      {
        _id: 'res1',
        title: 'Admin OS Notes',
        description: 'Complete OS revision notes',
        type: 'notes',
        url: 'https://example.com/os',
        category: 'Operating Systems',
        tags: ['os'],
        source: 'admin',
        createdAt: new Date('2026-12-07T10:00:00Z'),
      },
    ];

    const recs = buildDatabaseRecommendations(dbResources, {
      subjects: ['Mathematics I', 'Physics'],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: [],
      userBranch: 'Computer Science & Engineering (CSE)',
      userRole: 'user',
    });

    expect(recs).toHaveLength(1);
    expect(recs[0].title).toBe('Admin OS Notes');
    expect(recs[0].reason).toBe('Complete OS revision notes');
  });

  it('filters database resources by branch when a specific branch is set', () => {
    const dbResources = [
      {
        _id: 'res1',
        title: 'CSE Resource',
        type: 'notes',
        url: 'https://example.com/cse',
        category: 'DSA',
        tags: ['dsa'],
        branch: 'Computer Science & Engineering (CSE)',
        source: 'admin',
      },
      {
        _id: 'res2',
        title: 'ME Resource',
        type: 'notes',
        url: 'https://example.com/me',
        category: 'Thermodynamics',
        tags: ['me'],
        branch: 'Mechanical Engineering (ME)',
        source: 'admin',
      },
    ];

    const recs = buildDatabaseRecommendations(dbResources, {
      subjects: ['Data Structures'],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: [],
      userBranch: 'Computer Science & Engineering (CSE)',
      userRole: 'user',
    });

    expect(recs.map((r) => r.title)).toEqual(['CSE Resource']);
  });

  it('returns empty array when no database resources exist', () => {
    const recs = buildDatabaseRecommendations([], {
      subjects: ['Data Structures'],
      weakSubjects: [],
      upcomingExams: [],
      topCategories: [],
    });

    expect(recs).toEqual([]);
  });
});
