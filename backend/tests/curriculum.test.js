import { jest } from '@jest/globals';
import request from 'supertest';
import { NIT_KKR_CURRICULA, UNAVAILABLE_PROGRAMMES, resolveBranchProfile } from '../data/nitKkrCurricula.js';

jest.unstable_mockModule('../config/db.js', () => ({
  default: jest.fn(() => Promise.resolve()),
}));

const Curriculum = (await import('../models/Curriculum.js')).default;
const User = (await import('../models/User.js')).default;
const jwt = (await import('jsonwebtoken')).default;
const { app } = await import('../server.js');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';

describe('NIT KKR Official Curriculum Dataset', () => {
  it('contains verified subjects across all major NIT KKR programmes without duplicates', () => {
    const programmes = new Set(NIT_KKR_CURRICULA.map((c) => c.programme));
    expect(programmes.has('B.Tech')).toBe(true);
    expect(programmes.has('MCA')).toBe(true);
    expect(programmes.has('MBA')).toBe(true);
    expect(programmes.has('M.Tech')).toBe(true);
    expect(programmes.has('M.Sc.')).toBe(true);
    expect(programmes.has('B.Arch.')).toBe(true);

    const seen = new Set();
    for (const c of NIT_KKR_CURRICULA) {
      const key = `${c.programme}|${c.branch}|${c.admissionBatch}|${c.semester}|${c.subjectCode}|${c.subjectName}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(c.sourceUrl).toMatch(/^https:\/\/nitkkr\.ac\.in\//);
      expect(['confirmed', 'proposed']).toContain(c.status);
    }
  });

  it('uses verified NIT KKR MCA 2024-25 S53.16 subjects instead of generic placeholders', () => {
    const mcaSem1 = NIT_KKR_CURRICULA.filter(
      (c) => c.programme === 'MCA' && c.semester === 1
    );
    const names = mcaSem1.map((c) => c.subjectName);
    expect(names).toContain('Computer Programming using C');
    expect(names).toContain('Python Programming');
    expect(names).toContain('Discrete Mathematical Structure');
    expect(names).not.toContain('Mathematical Foundations');
    expect(names).not.toContain('Communication Skills');
  });

  it('documents unavailable programmes/semesters explicitly', () => {
    const unavailableBranches = UNAVAILABLE_PROGRAMMES.map((u) => u.branch);
    expect(unavailableBranches).toContain('M.Sc. Chemistry');
    expect(unavailableBranches.some((b) => b.includes('B.Arch') || b.includes('Semesters 5 to 10'))).toBe(true);
  });

  it('normalizes legacy branch names to canonical programme & branch', () => {
    expect(resolveBranchProfile('Master of Computer Applications (MCA)')).toEqual({
      programme: 'MCA',
      branch: 'Master of Computer Applications (MCA)',
      defaultBatch: '2024-25 onwards (S 53.16 Revised)',
    });
    expect(resolveBranchProfile('Computer Science & Engineering (CSE)')).toEqual({
      programme: 'B.Tech',
      branch: 'Computer Science & Engineering',
      defaultBatch: '2025-26 onwards',
    });
  });
});

describe('Curriculum & Subjects API Endpoints', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('GET /api/curriculum/catalog returns programmes, branches, and unavailable notes', async () => {
    jest.spyOn(Curriculum, 'aggregate').mockResolvedValue([
      {
        _id: {
          programme: 'MCA',
          branch: 'Master of Computer Applications (MCA)',
          branchCode: 'MCA',
          department: 'Department of Computer Applications',
          admissionBatch: '2024-25 onwards (S 53.16 Revised)',
          status: 'confirmed',
          sourceUrl: 'https://nitkkr.ac.in/wp-content/uploads/2024/07/Table-Agenda.pdf',
        },
        semesters: [1, 2, 3, 4, 5, 6],
        subjectCount: 53,
      },
    ]);

    const res = await request(app).get('/api/curriculum/catalog');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.programmes).toContain('MCA');
    expect(res.body.branchesByProgramme.MCA).toContain('Master of Computer Applications (MCA)');
    expect(Array.isArray(res.body.unavailableProgrammes)).toBe(true);
  });

  it('GET /api/curriculum resolves matching batch and returns semester subjects', async () => {
    jest.spyOn(Curriculum, 'exists').mockResolvedValue({ _id: 'exists' });
    jest.spyOn(Curriculum, 'distinct').mockResolvedValue(['2025-26 onwards', '2023-24 onwards']);

    const mockCourses = [
      {
        _id: 'c1',
        programme: 'B.Tech',
        department: 'Department of Computer Engineering',
        branch: 'Computer Science & Engineering',
        admissionBatch: '2023-24 onwards',
        academicYear: '2024-25',
        semester: 3,
        subjectCode: 'CSPC201',
        subjectName: 'Design and Analysis of Algorithms',
        subjectType: 'Integrated',
        credits: 4,
        isCompulsory: true,
        status: 'confirmed',
        sourceUrl: 'https://nitkkr.ac.in/wp-content/uploads/2026/10/Scheme-and-Syllabus-of-B.Tech-Computer-Science-Engineering.pdf',
      },
    ];
    jest.spyOn(Curriculum, 'find').mockReturnValue({
      sort: () => ({ lean: () => Promise.resolve(mockCourses) }),
    });

    const res = await request(app).get('/api/curriculum').query({
      programme: 'B.Tech',
      branch: 'Computer Science & Engineering',
      admissionBatch: '2024-25',
      semester: 3,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.resolvedBatch).toBe('2023-24 onwards');
    expect(res.body.subjects).toEqual(['Design and Analysis of Algorithms']);
  });

  it('POST /api/admin/curriculum rejects duplicates with 409', async () => {
    const adminId = '507f1f77bcf86cd799439011';
    const token = jwt.sign({ id: adminId }, process.env.JWT_SECRET);
    jest.spyOn(User, 'findById').mockReturnValue({
      select: () => Promise.resolve({ _id: adminId, role: 'admin' }),
    });
    jest.spyOn(Curriculum, 'findOne').mockResolvedValue({ _id: 'dup1' });

    const res = await request(app)
      .post('/api/admin/curriculum')
      .set('Authorization', `Bearer ${token}`)
      .send({
        programme: 'MCA',
        branch: 'Master of Computer Applications (MCA)',
        admissionBatch: '2024-25 onwards (S 53.16 Revised)',
        semester: 1,
        subjectCode: 'MCA-121',
        subjectName: 'Computer Programming using C',
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/already exists/i);
  });
});
