import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Sparkles } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import useAuthStore from '../store/authStore.js';
import { BRANCH_OPTIONS } from '../utils/branches.js';
import subjectService from '../services/subjectService.js';

export default function Register() {
  const navigate = useNavigate();
  const { register, isAuthenticated, isLoading, error, clearError } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [catalog, setCatalog] = useState(null);
  const [previewData, setPreviewData] = useState({ courses: [], status: '', resolvedBatch: '' });
  const [previewLoading, setPreviewLoading] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    college: 'NIT Kurukshetra',
    programme: '',
    branch: '',
    admissionBatch: '',
    semester: '1',
    dailyStudyGoal: 120,
  });

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard');
    return () => clearError();
  }, [isAuthenticated, navigate, clearError]);

  useEffect(() => {
    let cancelled = false;
    subjectService
      .getCatalog()
      .then(({ data }) => {
        if (cancelled) return;
        setCatalog(data);
        const firstProg = data.programmes?.[0] || 'B.Tech';
        const firstBranch = data.branchesByProgramme?.[firstProg]?.[0] || '';
        const firstBatch = data.batchesByBranch?.[`${firstProg}::${firstBranch}`]?.[0] || '';
        setForm((prev) => ({
          ...prev,
          programme: prev.programme || firstProg,
          branch: prev.branch || firstBranch,
          admissionBatch: prev.admissionBatch || firstBatch,
        }));
      })
      .catch(() => {
        if (!cancelled) setCatalog(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const programmeOptions = useMemo(
    () => catalog?.programmes || ['B.Tech', 'MCA', 'MBA', 'M.Tech', 'M.Sc.', 'B.Arch.'],
    [catalog]
  );

  const branchOptions = useMemo(() => {
    if (catalog?.branchesByProgramme && form.programme) {
      return (catalog.branchesByProgramme[form.programme] || []).map((b) => ({
        value: b,
        label: b,
      }));
    }
    return BRANCH_OPTIONS;
  }, [catalog, form.programme]);

  const batchOptions = useMemo(() => {
    if (catalog?.batchesByBranch && form.programme && form.branch) {
      return catalog.batchesByBranch[`${form.programme}::${form.branch}`] || [];
    }
    return [];
  }, [catalog, form.programme, form.branch]);

  const semesterOptions = useMemo(() => {
    if (catalog?.semestersByBranch && form.programme && form.branch) {
      const sems = catalog.semestersByBranch[`${form.programme}::${form.branch}`] || [];
      if (sems.length > 0) return sems;
    }
    return [1, 2, 3, 4, 5, 6, 7, 8];
  }, [catalog, form.programme, form.branch]);

  useEffect(() => {
    let cancelled = false;
    if (form.branch && form.semester) {
      setPreviewLoading(true);
      subjectService
        .previewSubjects(form.branch, form.semester, form.programme, form.admissionBatch)
        .then(({ data }) => {
          if (!cancelled) {
            setPreviewData({
              courses: data.courses || [],
              subjects: data.subjects || [],
              status: data.status || '',
              resolvedBatch: data.resolvedBatch || '',
            });
          }
        })
        .catch(() => {
          if (!cancelled) setPreviewData({ courses: [], subjects: [], status: '', resolvedBatch: '' });
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false);
        });
    } else {
      setPreviewData({ courses: [], subjects: [], status: '', resolvedBatch: '' });
    }
    return () => {
      cancelled = true;
    };
  }, [form.programme, form.branch, form.admissionBatch, form.semester]);

  const handleProgrammeChange = (programme) => {
    const branches = catalog?.branchesByProgramme?.[programme] || [];
    const nextBranch = branches[0] || '';
    const nextBatches = catalog?.batchesByBranch?.[`${programme}::${nextBranch}`] || [];
    const nextSems = catalog?.semestersByBranch?.[`${programme}::${nextBranch}`] || [1];
    setForm((prev) => ({
      ...prev,
      programme,
      branch: nextBranch,
      admissionBatch: nextBatches[0] || '',
      semester: String(nextSems[0] || 1),
    }));
  };

  const handleBranchChange = (branch) => {
    const nextBatches = catalog?.batchesByBranch?.[`${form.programme}::${branch}`] || [];
    const nextSems = catalog?.semestersByBranch?.[`${form.programme}::${branch}`] || [1];
    setForm((prev) => ({
      ...prev,
      branch,
      admissionBatch: nextBatches[0] || '',
      semester: nextSems.includes(Number(prev.semester)) ? prev.semester : String(nextSems[0] || 1),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await register({
        ...form,
        semester: Number(form.semester) || 1,
        dailyStudyGoal: Number(form.dailyStudyGoal) || 120,
      });
      navigate('/dashboard');
    } catch {
      // handled by store
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-mesh">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg glass-card rounded-[2.5rem] p-8 md:p-10"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-3xl bg-gradient-to-br from-violet-500 to-rose-400 flex items-center justify-center text-white shadow-xl">
            <Sparkles className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-display font-bold text-stone-800 mb-2">Join StudyBuddy</h1>
          <p className="text-stone-500">Start your cozy productivity journey today.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Full Name"
            placeholder="Your name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-[38px] text-stone-400 hover:text-stone-600"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="College"
              placeholder="College"
              value={form.college}
              onChange={(e) => setForm({ ...form, college: e.target.value })}
            />
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">Programme</label>
              <select
                value={form.programme}
                onChange={(e) => handleProgrammeChange(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
                required
              >
                <option value="">Select programme</option>
                {programmeOptions.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">Branch / Specialization</label>
              <select
                value={form.branch}
                onChange={(e) => handleBranchChange(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
                required
              >
                <option value="">Select branch</option>
                {branchOptions.map((b) => (
                  <option key={b.value} value={b.value}>{b.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">Admission Batch</label>
              <select
                value={form.admissionBatch}
                onChange={(e) => setForm({ ...form, admissionBatch: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
              >
                <option value="">Latest Applicable</option>
                {batchOptions.map((batch) => (
                  <option key={batch} value={batch}>{batch}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">Semester</label>
              <select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
                required
              >
                {semesterOptions.map((sem) => (
                  <option key={sem} value={sem}>Semester {sem}</option>
                ))}
              </select>
            </div>
            <Input
              label="Daily Goal (mins)"
              type="number"
              placeholder="120"
              value={form.dailyStudyGoal}
              onChange={(e) => setForm({ ...form, dailyStudyGoal: e.target.value })}
            />
          </div>

          {previewLoading && (
            <p className="text-xs text-stone-400">Loading NIT KKR syllabus preview...</p>
          )}

          {!previewLoading && previewData.courses?.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-stone-700">
                  Official Subjects ({previewData.resolvedBatch || 'Latest Scheme'})
                </label>
                {previewData.status === 'proposed' && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    Proposed Scheme
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-xl bg-white/40 border border-stone-100">
                {previewData.courses.filter((c) => c.isCompulsory).map((course) => (
                  <span
                    key={`${course.subjectCode}-${course.subjectName}`}
                    className="px-2.5 py-1 rounded-full bg-violet-100 text-violet-700 text-xs font-medium"
                  >
                    {course.subjectCode}: {course.subjectName}
                  </span>
                ))}
              </div>
            </div>
          )}

          {!previewLoading && form.branch && form.semester && previewData.status === 'unavailable' && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl p-2.5">
              Official syllabus for {form.branch} Semester {form.semester} is not published in machine-readable format on NIT KKR yet. You can still register and track sessions under General.
            </p>
          )}

          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-3 rounded-xl bg-rose-50 text-rose-600 text-sm">
              {error}
            </motion.div>
          )}

          <Button type="submit" variant="cozy" size="lg" className="w-full" isLoading={isLoading}>
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-stone-500 text-sm">
          Already have an account?{' '}
          <Link to="/login" className="text-violet-600 font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
