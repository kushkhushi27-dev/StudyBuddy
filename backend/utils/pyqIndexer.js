import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

/**
 * PYQ (Previous Year Questions) indexer.
 *
 * Expected folder layout (inside backend/pyq-files, or the folder set in PYQ_DIR):
 *
 *   Sem-1/
 *     MCA-121 (Computer Programming using C)/
 *       2024-1.pdf          -> MST 1 2024
 *       2024-2.jpg          -> MST 2 2024
 *       2024-3A.jpg         -> End Sem 2024 (part A)
 *       MST 1 2026.pdf      -> MST 1 2026
 *       END SEM IOT 2025.pdf
 *       2019-2 sol.pdf      -> solution for MST 2 2019
 *     Practical 2025/
 *       Practical Python/morning/IMG_001.jpg
 *
 * Nothing is stored in the database - the catalog is built straight from the
 * folder, so adding a new paper only means dropping a file into the right folder.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Read lazily: dotenv.config() runs after the route modules are imported.
export const getPyqRoot = () =>
  process.env.PYQ_DIR ? path.resolve(process.env.PYQ_DIR) : path.resolve(__dirname, '../pyq-files');

const PREVIEW_DIR = '_previews';
const CACHE_TTL_MS = 30 * 1000;

export const EXAM_TYPES = {
  MST1: { label: 'MST 1', order: 1 },
  MST2: { label: 'MST 2', order: 2 },
  END: { label: 'End Sem', order: 3 },
  PRACTICAL: { label: 'Practical', order: 4 },
  OTHER: { label: 'Other', order: 5 },
};

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);
const PDF_EXT = new Set(['.pdf']);
const DOC_EXT = new Set(['.doc', '.docx']);

const MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const naturalCompare = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
const slugify = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
const shortHash = (value) => crypto.createHash('sha1').update(value).digest('hex').slice(0, 16);
const tidyText = (value) =>
  String(value)
    .replace(/\s+/g, ' ')
    .replace(/\blnternet\b/g, 'Internet') // folder name typo ("lnternet of Things")
    .trim();

/**
 * Work out what a paper file is from its file name.
 *
 * Naming conventions understood:
 *   "2024-1", "2024-3A", "2018-1 sol-2"  ->  <year>-<1|2|3>[part]  (1 = MST 1, 2 = MST 2, 3 = End Sem)
 *   "MST 1 2026", "MST-2 IOT 2025", "2026_MST1_PY"
 *   "END SEM Python 2025", "CN 25 ET"
 *   "2024-Practical"
 *   anything with "sol" / "solution" / "answer key" is flagged as a solution
 */
export function parsePaperName(fileName) {
  let base = String(fileName).replace(/\.[^.]+$/, '');
  base = base.replace(/\s*\(\d+\)\s*$/, ''); // "2022-1(1)" browser/Drive copy suffix
  base = base.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  const lower = base.toLowerCase();

  const isSolution = /\b(sol|sols|solution|solutions|answer key|ans key)\b/.test(lower);

  let year = null;
  const fourDigit = lower.match(/(?<!\d)(20[0-3]\d)(?!\d)/);
  if (fourDigit) {
    year = Number(fourDigit[1]);
  } else {
    const twoDigit = lower.match(/\b(\d{2})\s*(?:et|mst|mid)\b/);
    if (twoDigit) year = 2000 + Number(twoDigit[1]);
  }

  let examType = 'OTHER';
  let part = '';
  let title = '';

  const yearDashNumber = lower.match(/(?<!\d)20[0-3]\d\s*-\s*([123])\s*([a-z])?(?![a-z0-9])/);
  const mst = lower.match(/mst[\s-]*([12])(?!\d)/);

  if (/possible questions/.test(lower)) {
    examType = 'OTHER';
    title = tidyText(base.replace(/^copy of\s+/i, ''));
    title = title.charAt(0).toUpperCase() + title.slice(1);
  } else if (/end[\s-]*(sem|term)|\bet\b/.test(lower)) {
    examType = 'END';
  } else if (mst) {
    examType = `MST${mst[1]}`;
  } else if (yearDashNumber) {
    examType = ['MST1', 'MST2', 'END'][Number(yearDashNumber[1]) - 1];
    part = (yearDashNumber[2] || '').toUpperCase();
  } else if (/practical/.test(lower)) {
    examType = 'PRACTICAL';
  } else if (/mid[\s-]*([12])/.test(lower)) {
    examType = `MST${lower.match(/mid[\s-]*([12])/)[1]}`;
  }

  return { year, examType, isSolution, part, title, base };
}

/** "MCA-121 (Computer Programming using C)" -> { code, name } */
export function parseSubjectFolder(folderName) {
  const match = String(folderName).match(/^([A-Za-z]{2,5}-\d{2,4})\s*\(\s*(.+?)\s*\)\s*$/);
  if (match) return { code: match[1].toUpperCase(), name: tidyText(match[2]) };
  return { code: '', name: tidyText(folderName) };
}

const parseSemesterFolder = (folderName) => {
  const match = String(folderName).match(/^sem(?:ester)?[\s_-]*(\d+)$/i);
  return match ? Number(match[1]) : null;
};

const fileKind = (ext) => {
  if (IMAGE_EXT.has(ext)) return 'image';
  if (PDF_EXT.has(ext)) return 'pdf';
  if (DOC_EXT.has(ext)) return 'doc';
  return 'other';
};

// Title for files whose exam type could not be worked out from the name (e.g. just "2023.jpg").
const otherTitle = ({ base, year, isSolution }) => {
  const text = tidyText(base);
  if (year && text === String(year)) return `Paper ${year}`;
  return isSolution ? text : text.charAt(0).toUpperCase() + text.slice(1);
};

const isHidden = (name) => name.startsWith('.') || name.startsWith('_') || name === 'Thumbs.db';

const listDir = (dir) => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
};

/** Match a "Practical <X>" folder to a subject of the same semester (python / iot / c ...). */
const findSubjectForPractical = (token, subjects) => {
  const wanted = token.toLowerCase().trim();
  if (!wanted) return null;

  const initials = (name) =>
    name
      .split(/\s+/)
      .map((word) => word[0] || '')
      .join('')
      .toLowerCase();

  return (
    subjects.find((subject) => {
      const name = subject.name.toLowerCase();
      if (wanted.length === 1) return new RegExp(`\\b${wanted}\\b`).test(name);
      return name.includes(wanted) || initials(subject.name) === wanted;
    }) || null
  );
};

const makeFileEntry = ({ root, abs, fileIndex }) => {
  const rel = path.relative(root, abs).split(path.sep).join('/');
  const ext = path.extname(abs).toLowerCase();
  const kind = fileKind(ext);
  const stat = fs.statSync(abs);
  const id = shortHash(rel);
  const name = path.basename(abs);

  const entry = { id, name, ext: ext.replace('.', ''), kind, size: stat.size, viewKind: null, viewId: null };
  fileIndex.set(id, { rel, name, mime: MIME[ext] || 'application/octet-stream' });

  if (kind === 'image' || kind === 'pdf') {
    entry.viewKind = kind;
    entry.viewId = id;
  } else if (kind === 'doc') {
    // Word files are previewed through a PDF copy generated ahead of time.
    const previewRel = `${PREVIEW_DIR}/${rel}.pdf`;
    const previewAbs = path.join(root, ...previewRel.split('/'));
    if (fs.existsSync(previewAbs)) {
      const previewId = shortHash(previewRel);
      fileIndex.set(previewId, { rel: previewRel, name: `${name}.pdf`, mime: 'application/pdf' });
      entry.viewKind = 'pdf';
      entry.viewId = previewId;
    }
  }
  return entry;
};

const dedupeBySize = (files) => {
  const seen = new Set();
  return files.filter((file) => {
    const key = `${file.ext}:${file.size}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/** Collect loose paper files of one subject into papers (grouped by year + exam type). */
class PaperCollector {
  constructor(subjectId) {
    this.subjectId = subjectId;
    this.groups = new Map();
  }

  add({ year, examType, session = '', title = '', groupKey, isSolution }, file) {
    const key = groupKey || `${year || 'na'}|${examType}|${session}`;
    if (!this.groups.has(key)) {
      this.groups.set(key, { year, examType, session, title, files: [], solutions: [] });
    }
    const group = this.groups.get(key);
    (isSolution ? group.solutions : group.files).push(file);
  }

  toPapers() {
    return [...this.groups.values()].map((group) => {
      const files = dedupeBySize(group.files.sort((a, b) => naturalCompare(a.name, b.name)));
      const solutions = dedupeBySize(group.solutions.sort((a, b) => naturalCompare(a.name, b.name)));
      const examLabel = EXAM_TYPES[group.examType].label;

      let paperTitle = group.title;
      if (!paperTitle) {
        paperTitle = [examLabel, group.year, group.session && `· ${group.session}`].filter(Boolean).join(' ');
      }

      return {
        id: shortHash(`${this.subjectId}|${paperTitle}|${group.year}|${group.examType}|${group.session}`),
        title: paperTitle,
        year: group.year,
        examType: group.examType,
        examLabel,
        session: group.session,
        files,
        solutions,
      };
    });
  }
}

const sortPapers = (papers) =>
  papers.sort((a, b) => {
    const yearDiff = (b.year || 0) - (a.year || 0);
    if (yearDiff !== 0) return yearDiff;
    const typeDiff = EXAM_TYPES[a.examType].order - EXAM_TYPES[b.examType].order;
    if (typeDiff !== 0) return typeDiff;
    return naturalCompare(a.title, b.title);
  });

/** Build the full catalog by walking the PYQ folder. */
export function buildPyqIndex(root = getPyqRoot()) {
  const fileIndex = new Map();
  const semesters = [];

  const semesterDirs = listDir(root)
    .filter((entry) => entry.isDirectory() && !isHidden(entry.name))
    .map((entry) => ({ entry, number: parseSemesterFolder(entry.name) }))
    .filter((item) => item.number !== null)
    .sort((a, b) => a.number - b.number);

  for (const { entry: semEntry, number } of semesterDirs) {
    const semDir = path.join(root, semEntry.name);
    const subjects = [];
    const collectors = new Map();
    const practicalContainers = [];

    for (const child of listDir(semDir)) {
      if (!child.isDirectory() || isHidden(child.name)) continue;

      if (/^practical/i.test(child.name)) {
        practicalContainers.push(child);
        continue;
      }

      const { code, name } = parseSubjectFolder(child.name);
      const id = `sem${number}-${slugify(code || name)}`;
      const subject = { id, code, name, semester: number, papers: [] };
      const collector = new PaperCollector(id);
      subjects.push(subject);
      collectors.set(id, collector);

      const walk = (dir) => {
        for (const item of listDir(dir)) {
          if (isHidden(item.name)) continue;
          const abs = path.join(dir, item.name);
          if (item.isDirectory()) {
            walk(abs);
            continue;
          }
          const ext = path.extname(item.name).toLowerCase();
          if (fileKind(ext) === 'other') continue;

          const parsed = parsePaperName(item.name);
          const groupKey =
            parsed.examType === 'OTHER'
              ? `other|${slugify(parsed.title || parsed.base)}|${parsed.isSolution}`
              : null;
          collector.add(
            { ...parsed, title: parsed.examType === 'OTHER' ? parsed.title || otherTitle(parsed) : '', groupKey },
            makeFileEntry({ root, abs, fileIndex })
          );
        }
      };
      walk(path.join(semDir, child.name));
    }

    // "Practical 2025/<Practical Python>/<morning>/IMG_xxx.jpg"
    for (const container of practicalContainers) {
      const containerDir = path.join(semDir, container.name);
      const yearMatch = container.name.match(/(20[0-3]\d)/);
      const year = yearMatch ? Number(yearMatch[1]) : null;

      for (const subjectDir of listDir(containerDir)) {
        if (!subjectDir.isDirectory() || isHidden(subjectDir.name)) continue;
        const token = subjectDir.name.replace(/^practical[\s_-]*/i, '');

        let subject = findSubjectForPractical(token, subjects);
        if (!subject) {
          const name = `Practical - ${tidyText(token || subjectDir.name)}`;
          const id = `sem${number}-${slugify(name)}`;
          subject = { id, code: '', name, semester: number, papers: [] };
          subjects.push(subject);
          collectors.set(id, new PaperCollector(id));
        }
        const collector = collectors.get(subject.id);

        const walk = (dir, session) => {
          for (const item of listDir(dir)) {
            if (isHidden(item.name)) continue;
            const abs = path.join(dir, item.name);
            if (item.isDirectory()) {
              walk(abs, tidyText(item.name).replace(/^./, (c) => c.toUpperCase()));
              continue;
            }
            if (fileKind(path.extname(item.name).toLowerCase()) === 'other') continue;
            collector.add(
              { year, examType: 'PRACTICAL', session, isSolution: false },
              makeFileEntry({ root, abs, fileIndex })
            );
          }
        };
        walk(path.join(containerDir, subjectDir.name), '');
      }
    }

    for (const subject of subjects) {
      subject.papers = sortPapers(collectors.get(subject.id).toPapers()).filter(
        (paper) => paper.files.length + paper.solutions.length > 0
      );
      const years = subject.papers.map((paper) => paper.year).filter(Boolean);
      subject.years = [...new Set(years)].sort((a, b) => b - a);
      subject.paperCount = subject.papers.length;
      subject.fileCount = subject.papers.reduce((sum, paper) => sum + paper.files.length + paper.solutions.length, 0);
      subject.examTypes = [...new Set(subject.papers.map((paper) => paper.examType))].sort(
        (a, b) => EXAM_TYPES[a].order - EXAM_TYPES[b].order
      );
    }

    const visibleSubjects = subjects
      .filter((subject) => subject.paperCount > 0)
      .sort(
        (a, b) =>
          (a.code ? 0 : 1) - (b.code ? 0 : 1) || naturalCompare(a.code || a.name, b.code || b.name)
      );

    if (visibleSubjects.length > 0) {
      semesters.push({ id: `sem-${number}`, number, label: `Semester ${number}`, subjects: visibleSubjects });
    }
  }

  const totals = semesters.reduce(
    (acc, sem) => {
      acc.subjects += sem.subjects.length;
      sem.subjects.forEach((subject) => {
        acc.papers += subject.paperCount;
        acc.files += subject.fileCount;
      });
      return acc;
    },
    { subjects: 0, papers: 0, files: 0 }
  );

  return { catalog: { semesters, totals, examTypes: EXAM_TYPES }, fileIndex, root };
}

let cache = { at: 0, root: null, value: null };

/** Cached index - rebuilt at most every 30 s so newly added files appear without a restart. */
export function getPyqIndex({ force = false } = {}) {
  const root = getPyqRoot();
  const fresh = cache.value && cache.root === root && Date.now() - cache.at < CACHE_TTL_MS;
  if (!force && fresh) return cache.value;
  cache = { at: Date.now(), root, value: buildPyqIndex(root) };
  return cache.value;
}
