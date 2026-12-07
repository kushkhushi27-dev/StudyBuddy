import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Library,
  Search,
  ArrowLeft,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  FolderOpen,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import PYQViewer from '../components/pyq/PYQViewer.jsx';
import pyqService from '../services/pyqService.js';

const TYPE_BADGE = {
  MST1: 'sky',
  MST2: 'violet',
  END: 'rose',
  PRACTICAL: 'amber',
  OTHER: 'stone',
};

const TYPE_LABEL = {
  MST1: 'MST 1',
  MST2: 'MST 2',
  END: 'End Sem',
  PRACTICAL: 'Practical',
  OTHER: 'Other',
};

const chipClass = (active) =>
  `px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
    active
      ? 'bg-violet-500 text-white border-violet-500 shadow-md shadow-violet-200'
      : 'bg-white/80 text-stone-600 border-stone-200 hover:border-violet-300 hover:text-violet-600'
  }`;

const yearRange = (years) => {
  if (!years.length) return null;
  const min = years[years.length - 1];
  const max = years[0];
  return min === max ? `${max}` : `${min}–${max}`;
};

export default function PYQ() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [catalog, setCatalog] = useState(null);
  const [status, setStatus] = useState('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [semester, setSemester] = useState('all');
  const [viewer, setViewer] = useState(null);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    else setStatus('loading');
    try {
      const res = await pyqService.getCatalog(force);
      setCatalog(res.data);
      setStatus('ready');
    } catch {
      setStatus('error');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const subjects = useMemo(
    () =>
      (catalog?.semesters || []).flatMap((sem) =>
        sem.subjects.map((subject) => ({ ...subject, semesterLabel: sem.label }))
      ),
    [catalog]
  );

  const subjectId = searchParams.get('subject');
  const activeSubject = subjectId ? subjects.find((subject) => subject.id === subjectId) : null;

  // Opening a subject starts at the top; going back returns to where the list was left
  const savedScroll = useRef(0);
  const previousSubject = useRef(null);
  const activeId = activeSubject ? activeSubject.id : null;
  useLayoutEffect(() => {
    if (activeId && !previousSubject.current) window.scrollTo({ top: 0, behavior: 'instant' });
    else if (!activeId && previousSubject.current) window.scrollTo({ top: savedScroll.current, behavior: 'instant' });
    previousSubject.current = activeId;
  }, [activeId]);

  const openSubject = (id) => {
    savedScroll.current = window.scrollY;
    setSearchParams({ subject: id });
  };
  const closeSubject = () => setSearchParams({});
  const closeViewer = useCallback(() => setViewer(null), []);

  const visibleSemesters = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (catalog?.semesters || [])
      .filter((sem) => semester === 'all' || String(sem.number) === semester)
      .map((sem) => ({
        ...sem,
        subjects: sem.subjects.filter(
          (subject) =>
            !needle || subject.name.toLowerCase().includes(needle) || subject.code.toLowerCase().includes(needle)
        ),
      }))
      .filter((sem) => sem.subjects.length > 0);
  }, [catalog, query, semester]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {activeSubject ? (
        <SubjectView
          key={activeSubject.id}
          subject={activeSubject}
          onBack={closeSubject}
          onOpenPaper={(paper, tab) => setViewer({ paper, tab, subjectName: activeSubject.name })}
        />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl font-display font-bold text-stone-800 flex items-center gap-3">
                <Library className="w-8 h-8 text-violet-500" /> Previous Year Questions
              </h1>
              <p className="text-stone-500 mt-1">
                MST and End Sem papers, solutions and practical papers, organised by semester and subject.
              </p>
            </div>
            {status === 'ready' && catalog.totals.files > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="violet">{catalog.totals.subjects} subjects</Badge>
                <Badge variant="sky">{catalog.totals.papers} papers</Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => load(true)}
                  isLoading={refreshing}
                  aria-label="Refresh list"
                  title="Pick up newly added papers"
                >
                  {!refreshing && <RefreshCw className="w-4 h-4" />}
                </Button>
              </div>
            )}
          </div>

          {status === 'loading' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-36" />
              ))}
            </div>
          )}

          {status === 'error' && (
            <Card hover={false}>
              <div className="text-center py-10 text-stone-500">
                <AlertCircle className="w-12 h-12 mx-auto mb-3 text-rose-400" />
                <p className="mb-4">Could not load the question papers.</p>
                <Button variant="secondary" onClick={() => load()}>
                  Try again
                </Button>
              </div>
            </Card>
          )}

          {status === 'ready' && catalog.totals.files === 0 && (
            <Card hover={false}>
              <div className="text-center py-12 text-stone-400">
                <FolderOpen className="w-12 h-12 mx-auto mb-3 opacity-60" />
                <p className="text-stone-600 font-medium">No question papers yet.</p>
                <p className="text-sm mt-1">
                  Add papers to <code className="px-1.5 py-0.5 rounded bg-stone-100">backend/pyq-files</code> and refresh.
                </p>
              </div>
            </Card>
          )}

          {status === 'ready' && catalog.totals.files > 0 && (
            <>
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search a subject or code (e.g. Networks, MCA-225)"
                    className="w-full pl-12 pr-4 py-3 rounded-2xl bg-white/80 border border-stone-200 text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100 transition-all"
                  />
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={() => setSemester('all')} className={chipClass(semester === 'all')}>
                    All
                  </button>
                  {catalog.semesters.map((sem) => (
                    <button
                      key={sem.id}
                      onClick={() => setSemester(String(sem.number))}
                      className={chipClass(semester === String(sem.number))}
                    >
                      Sem {sem.number}
                    </button>
                  ))}
                </div>
              </div>

              {visibleSemesters.length === 0 ? (
                <Card hover={false}>
                  <div className="text-center py-10 text-stone-400">
                    <Search className="w-10 h-10 mx-auto mb-3 opacity-50" />
                    <p>No subjects match your search.</p>
                  </div>
                </Card>
              ) : (
                visibleSemesters.map((sem) => (
                  <section key={sem.id} className="space-y-3">
                    <h3 className="font-display font-bold text-stone-800 text-xl">{sem.label}</h3>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {sem.subjects.map((subject) => (
                        <SubjectCard key={subject.id} subject={subject} onOpen={() => openSubject(subject.id)} />
                      ))}
                    </div>
                  </section>
                ))
              )}
            </>
          )}

          {status === 'ready' && subjectId && !activeSubject && (
            <p className="text-sm text-stone-400">That subject is no longer in the list.</p>
          )}
        </>
      )}

      <AnimatePresence>
        {viewer && (
          <PYQViewer
            key={viewer.paper.id}
            paper={viewer.paper}
            subjectName={viewer.subjectName}
            initialTab={viewer.tab}
            onClose={closeViewer}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function SubjectCard({ subject, onOpen }) {
  const range = yearRange(subject.years);
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className="cursor-pointer flex flex-col justify-between gap-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
    >
      <div>
        <div className="flex items-center justify-between mb-2">
          {subject.code ? <Badge variant="violet">{subject.code}</Badge> : <Badge variant="stone">Elective</Badge>}
          <ChevronRight className="w-5 h-5 text-stone-300" />
        </div>
        <h4 className="font-display font-bold text-stone-800 leading-snug">{subject.name}</h4>
        <p className="text-sm text-stone-500 mt-1">
          {subject.paperCount} {subject.paperCount === 1 ? 'paper' : 'papers'}
          {range ? ` · ${range}` : ''}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {subject.examTypes.map((type) => (
          <Badge key={type} variant={TYPE_BADGE[type]}>
            {TYPE_LABEL[type]}
          </Badge>
        ))}
      </div>
    </Card>
  );
}

function SubjectView({ subject, onBack, onOpenPaper }) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [solutionsOnly, setSolutionsOnly] = useState(false);

  const papers = useMemo(
    () =>
      subject.papers.filter(
        (paper) =>
          (typeFilter === 'all' || paper.examType === typeFilter) &&
          (yearFilter === 'all' || String(paper.year) === yearFilter) &&
          (!solutionsOnly || paper.solutions.length > 0)
      ),
    [subject, typeFilter, yearFilter, solutionsOnly]
  );

  const groups = useMemo(() => {
    const map = new Map();
    papers.forEach((paper) => {
      const key = paper.year ? String(paper.year) : 'Notes & other';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(paper);
    });
    return [...map.entries()];
  }, [papers]);

  const hasSolutions = subject.papers.some((paper) => paper.solutions.length > 0);

  return (
    <>
      <div>
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-violet-600 transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> All subjects
        </button>
        <div className="flex items-center gap-2 flex-wrap mb-1">
          {subject.code && <Badge variant="violet">{subject.code}</Badge>}
          <Badge variant="stone">{subject.semesterLabel}</Badge>
        </div>
        <h1 className="text-3xl font-display font-bold text-stone-800">{subject.name}</h1>
        <p className="text-stone-500 mt-1">
          {subject.paperCount} {subject.paperCount === 1 ? 'paper' : 'papers'} · {subject.fileCount}{' '}
          {subject.fileCount === 1 ? 'file' : 'files'}
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setTypeFilter('all')} className={chipClass(typeFilter === 'all')}>
            All types
          </button>
          {subject.examTypes.map((type) => (
            <button key={type} onClick={() => setTypeFilter(type)} className={chipClass(typeFilter === type)}>
              {TYPE_LABEL[type]}
            </button>
          ))}
          {hasSolutions && (
            <button onClick={() => setSolutionsOnly((value) => !value)} className={chipClass(solutionsOnly)}>
              With solutions
            </button>
          )}
        </div>
        {subject.years.length > 1 && (
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setYearFilter('all')} className={chipClass(yearFilter === 'all')}>
              All years
            </button>
            {subject.years.map((year) => (
              <button
                key={year}
                onClick={() => setYearFilter(String(year))}
                className={chipClass(yearFilter === String(year))}
              >
                {year}
              </button>
            ))}
          </div>
        )}
      </div>

      {groups.length === 0 ? (
        <Card hover={false}>
          <div className="text-center py-10 text-stone-400">
            <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-50" />
            <p>No papers match these filters.</p>
          </div>
        </Card>
      ) : (
        groups.map(([label, items]) => (
          <section key={label} className="space-y-3">
            <h3 className="font-display font-bold text-stone-800 text-xl">{label}</h3>
            <div className="grid gap-3">
              {items.map((paper) => (
                <PaperRow key={paper.id} paper={paper} onOpen={onOpenPaper} />
              ))}
            </div>
          </section>
        ))
      )}
    </>
  );
}

function PaperRow({ paper, onOpen }) {
  const firstFile = paper.files[0] || paper.solutions[0];
  const Icon = firstFile?.kind === 'image' ? ImageIcon : FileText;
  const pageCount = paper.files.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/75 border border-white/70 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-11 h-11 rounded-2xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h4 className="font-display font-bold text-stone-800">{paper.title}</h4>
          <div className="flex items-center gap-1.5 flex-wrap mt-1">
            <Badge variant={TYPE_BADGE[paper.examType]}>{paper.examLabel}</Badge>
            {pageCount > 0 && (
              <span className="text-xs text-stone-400">
                {pageCount} {pageCount === 1 ? 'file' : 'files'}
              </span>
            )}
            {paper.solutions.length > 0 && <Badge variant="teal">Solution available</Badge>}
            {pageCount === 0 && <Badge variant="stone">Solution only</Badge>}
          </div>
        </div>
      </div>
      <div className="flex gap-2 shrink-0">
        {pageCount > 0 && (
          <Button size="sm" onClick={() => onOpen(paper, 'questions')}>
            View
          </Button>
        )}
        {paper.solutions.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => onOpen(paper, 'solutions')}>
            Solution
          </Button>
        )}
      </div>
    </motion.div>
  );
}
