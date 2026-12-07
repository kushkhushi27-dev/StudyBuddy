import { jest } from '@jest/globals';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import request from 'supertest';

// Auth is covered elsewhere - let requests through so the PYQ routes can be tested alone.
jest.unstable_mockModule('../middleware/authMiddleware.js', () => ({
  protect: (req, res, next) => next(),
  adminOnly: (req, res, next) => next(),
}));

const { parsePaperName, parseSubjectFolder, buildPyqIndex } = await import('../utils/pyqIndexer.js');
const { errorHandler } = await import('../middleware/errorMiddleware.js');
const { default: pyqRoutes } = await import('../routes/pyqRoutes.js');

describe('parsePaperName', () => {
  it.each([
    ['2024-1.pdf', 2024, 'MST1', false, ''],
    ['2024-2.jpg', 2024, 'MST2', false, ''],
    ['2023-3A.jpg', 2023, 'END', false, 'A'],
    ['2022-1(1).pdf', 2022, 'MST1', false, ''],
    ['2018-1 sol-4.jpg', 2018, 'MST1', true, ''],
    ['2019-2 sol.pdf', 2019, 'MST2', true, ''],
    ['2024-2 answer key.pdf', 2024, 'MST2', true, ''],
    ['MST 1 2026 .jpg', 2026, 'MST1', false, ''],
    ['MST-2 DISCRETE 2025.pdf', 2025, 'MST2', false, ''],
    ['2026_MST1_PY.pdf', 2026, 'MST1', false, ''],
    ['END SEM Python 2025.pdf', 2025, 'END', false, ''],
    ['CN 25 ET.pdf', 2025, 'END', false, ''],
    ['2024-Practical.jpg', 2024, 'PRACTICAL', false, ''],
  ])('%s', (name, year, examType, isSolution, part) => {
    expect(parsePaperName(name)).toMatchObject({ year, examType, isSolution, part });
  });

  it('keeps study notes as "other"', () => {
    const parsed = parsePaperName('Copy of possible questions from automata mid 2.pdf');
    expect(parsed.examType).toBe('OTHER');
    expect(parsed.title).toBe('Possible questions from automata mid 2');
  });
});

describe('parseSubjectFolder', () => {
  it('splits code and name', () => {
    expect(parseSubjectFolder('MCA-121 (Computer Programming using C)')).toEqual({
      code: 'MCA-121',
      name: 'Computer Programming using C',
    });
    expect(parseSubjectFolder('MCA-125 (lnternet of Things)').name).toBe('Internet of Things');
    expect(parseSubjectFolder('Neural Network and Fuzzy')).toEqual({ code: '', name: 'Neural Network and Fuzzy' });
  });
});

describe('PYQ index + API', () => {
  let root;
  let app;

  const write = (rel, content = 'x') => {
    const abs = path.join(root, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  };

  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'pyq-test-'));
    write('Sem-1/MCA-121 (Computer Programming using C)/2024-1.pdf', 'pdf-1');
    write('Sem-1/MCA-121 (Computer Programming using C)/2024-3A.jpg', 'imgA');
    write('Sem-1/MCA-121 (Computer Programming using C)/2024-3B.jpg', 'imgBB');
    write('Sem-1/MCA-121 (Computer Programming using C)/2024-3.docx', 'word');
    write('Sem-1/MCA-121 (Computer Programming using C)/2024-1 sol.pdf', 'solution');
    write('Sem-1/MCA-121 (Computer Programming using C)/.trashed-old.jpg', 'junk');
    write('Sem-1/MCA-121 (Computer Programming using C)/notes.txt', 'ignored');
    write('Sem-1/MCA-123 (Python Programming)/2024-2.jpg', 'py');
    write('Sem-1/Practical 2025/Practical Python/morning/IMG_1.jpg', 'p1');
    write('Sem-1/Practical 2025/Practical Python/morning/IMG_2.jpg', 'p22');
    write('Sem-2/MCA-131 (Something Else)/2023-3.pdf', 'sem2');
    write('Random folder/ignored.pdf', 'ignored');

    process.env.PYQ_DIR = root;
    app = express();
    app.use('/api/pyq', pyqRoutes);
    app.use(errorHandler);
  });

  afterAll(() => {
    delete process.env.PYQ_DIR;
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('builds semesters, subjects and grouped papers', () => {
    const { catalog } = buildPyqIndex(root);
    expect(catalog.semesters.map((s) => s.number)).toEqual([1, 2]);

    const c = catalog.semesters[0].subjects.find((s) => s.code === 'MCA-121');
    const titles = c.papers.map((p) => p.title);
    expect(titles).toEqual(['MST 1 2024', 'End Sem 2024']);

    const mst1 = c.papers[0];
    expect(mst1.files.map((f) => f.name)).toEqual(['2024-1.pdf']);
    expect(mst1.solutions.map((f) => f.name)).toEqual(['2024-1 sol.pdf']);

    const end = c.papers[1];
    expect(end.files.map((f) => f.name)).toEqual(['2024-3.docx', '2024-3A.jpg', '2024-3B.jpg']);
    // no pre-generated PDF preview for the .docx, so it is download-only
    expect(end.files[0].viewKind).toBeNull();
    expect(end.files[1].viewKind).toBe('image');
  });

  it('attaches practical photos to the matching subject', () => {
    const { catalog } = buildPyqIndex(root);
    const py = catalog.semesters[0].subjects.find((s) => s.code === 'MCA-123');
    const practical = py.papers.find((p) => p.examType === 'PRACTICAL');
    expect(practical.title).toBe('Practical 2025 · Morning');
    expect(practical.files).toHaveLength(2);
  });

  it('serves the catalog', async () => {
    const res = await request(app).get('/api/pyq');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.totals.subjects).toBe(3);
  });

  it('streams a file inline and as a download, and rejects unknown ids', async () => {
    const { catalog } = buildPyqIndex(root);
    const file = catalog.semesters[0].subjects[0].papers[0].files[0];

    const inline = await request(app).get(`/api/pyq/files/${file.id}`);
    expect(inline.statusCode).toBe(200);
    expect(inline.headers['content-type']).toMatch(/application\/pdf/);
    expect(inline.headers['content-disposition']).toMatch(/^inline/);

    const download = await request(app).get(`/api/pyq/files/${file.id}?download=1`);
    expect(download.headers['content-disposition']).toMatch(/^attachment/);

    const missing = await request(app).get('/api/pyq/files/..%2F..%2Fserver.js');
    expect(missing.statusCode).toBe(404);
  });
});
