import { useEffect, useState, useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Shield,
  Users,
  FileText,
  Bell,
  Megaphone,
  Search,
  Mail,
  Calendar,
  BookOpen,
  Trash2,
  ExternalLink,
  GraduationCap,
} from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Badge from '../components/ui/Badge.jsx';
import useAuthStore from '../store/authStore.js';
import adminService from '../services/adminService.js';
import { BRANCH_OPTIONS } from '../utils/branches.js';

export default function Admin() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [examForm, setExamForm] = useState({
    title: '',
    subject: '',
    date: '',
    time: '',
    venue: '',
    type: 'other',
  });
  const [noticeForm, setNoticeForm] = useState({ title: '', content: '', category: 'general' });
  const [resourceForm, setResourceForm] = useState({
    title: '',
    url: '',
    category: '',
    type: 'notes',
    description: '',
    tags: '',
    branch: '',
  });
  const [announcement, setAnnouncement] = useState({ title: '', message: '', type: 'general' });

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');

  const [resources, setResources] = useState([]);
  const [exams, setExams] = useState([]);
  const [notices, setNotices] = useState([]);
  const [activeTab, setActiveTab] = useState('resources');

  const [curriculumSubjects, setCurriculumSubjects] = useState([]);
  const [curriculumLoading, setCurriculumLoading] = useState(false);
  const [curriculumMeta, setCurriculumMeta] = useState({
    programmes: [],
    branches: [],
    batches: [],
    unavailableProgrammes: [],
  });
  const [curriculumFilter, setCurriculumFilter] = useState({
    programme: 'all',
    branch: 'all',
    admissionBatch: 'all',
    semester: 'all',
    status: 'all',
    search: '',
  });
  const [curriculumForm, setCurriculumForm] = useState({
    programme: 'B.Tech',
    department: 'Department of Computer Engineering',
    branch: 'Computer Science & Engineering',
    admissionBatch: '2025-26 onwards',
    academicYear: '2025-26',
    semester: '1',
    subjectCode: '',
    subjectName: '',
    subjectType: 'Theory',
    credits: '3',
    isCompulsory: true,
    electiveGroup: '',
    status: 'confirmed',
    sourceUrl: 'https://nitkkr.ac.in/scheme/',
  });

  const loadAdminOverview = useCallback(async () => {
    try {
      const [statsRes, resourcesRes, examsRes, noticesRes] = await Promise.allSettled([
        adminService.getStats(),
        adminService.getResources(),
        adminService.getExams(),
        adminService.getNotices(),
      ]);

      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data.stats);
      if (resourcesRes.status === 'fulfilled') setResources(resourcesRes.value.data.resources || []);
      if (examsRes.status === 'fulfilled') setExams(examsRes.value.data.exams || []);
      if (noticesRes.status === 'fulfilled') setNotices(noticesRes.value.data.notices || []);
    } catch (error) {
      console.error('Failed to load admin overview', error);
    }
  }, []);

  const loadCurriculum = useCallback(async (filterState) => {
    setCurriculumLoading(true);
    try {
      const { data } = await adminService.getCurriculum(filterState);
      setCurriculumSubjects(data.subjects || []);
      setCurriculumMeta({
        programmes: data.filters?.programmes || [],
        branches: data.filters?.branches || [],
        batches: data.filters?.batches || [],
        unavailableProgrammes: data.unavailableProgrammes || [],
      });
    } catch (error) {
      console.error('Failed to load curriculum', error);
    } finally {
      setCurriculumLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    loadAdminOverview();
  }, [user, loadAdminOverview]);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    const timer = setTimeout(() => loadCurriculum(curriculumFilter), 250);
    return () => clearTimeout(timer);
  }, [user, curriculumFilter, loadCurriculum]);

  const fetchUsers = async (search = '') => {
    setUsersLoading(true);
    try {
      const { data } = await adminService.getUsers(search);
      setUsers(data.users || []);
    } catch (error) {
      console.error('Failed to fetch users', error);
      setUsers([]);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role !== 'admin') return;
    const timer = setTimeout(() => fetchUsers(userSearch), 300);
    return () => clearTimeout(timer);
  }, [userSearch, user]);

  if (user?.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      await adminService.createExam(examForm);
      setFeedback({ type: 'success', text: 'Exam created and saved to database successfully.' });
      setExamForm({ title: '', subject: '', date: '', time: '', venue: '', type: 'other' });
      await loadAdminOverview();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to create exam',
      });
    }
    setLoading(false);
  };

  const handleCreateNotice = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      await adminService.createNotice(noticeForm);
      setFeedback({ type: 'success', text: 'Notice created and saved to database successfully.' });
      setNoticeForm({ title: '', content: '', category: 'general' });
      await loadAdminOverview();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to create notice',
      });
    }
    setLoading(false);
  };

  const handleCreateResource = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      await adminService.createResource(resourceForm);
      setFeedback({ type: 'success', text: 'Study resource uploaded and saved to database successfully.' });
      setResourceForm({
        title: '',
        url: '',
        category: '',
        type: 'notes',
        description: '',
        tags: '',
        branch: '',
      });
      await loadAdminOverview();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to upload resource',
      });
    }
    setLoading(false);
  };

  const handleDeleteResource = async (id) => {
    try {
      await adminService.deleteResource(id);
      setFeedback({ type: 'success', text: 'Resource deleted.' });
      await loadAdminOverview();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to delete resource',
      });
    }
  };

  const handleDeleteExam = async (id) => {
    try {
      await adminService.deleteExam(id);
      setFeedback({ type: 'success', text: 'Exam deleted.' });
      await loadAdminOverview();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to delete exam',
      });
    }
  };

  const handleDeleteNotice = async (id) => {
    try {
      await adminService.deleteNotice(id);
      setFeedback({ type: 'success', text: 'Notice deleted.' });
      await loadAdminOverview();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to delete notice',
      });
    }
  };

  const handleAddCurriculumSubject = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      await adminService.createCurriculumSubject({
        ...curriculumForm,
        semester: Number(curriculumForm.semester) || 1,
        credits: Number(curriculumForm.credits) || 0,
      });
      setFeedback({ type: 'success', text: 'Official curriculum subject added!' });
      setCurriculumForm((prev) => ({
        ...prev,
        subjectCode: '',
        subjectName: '',
        electiveGroup: '',
      }));
      await Promise.all([loadAdminOverview(), loadCurriculum(curriculumFilter)]);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to add curriculum subject',
      });
    }
    setLoading(false);
  };

  const handleToggleCurriculumStatus = async (item) => {
    try {
      const nextStatus = item.status === 'confirmed' ? 'proposed' : 'confirmed';
      await adminService.updateCurriculumSubject(item._id, { status: nextStatus });
      setFeedback({ type: 'success', text: `Marked ${item.subjectCode} as ${nextStatus}.` });
      await loadCurriculum(curriculumFilter);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to update curriculum status',
      });
    }
  };

  const handleDeleteCurriculumSubject = async (id) => {
    try {
      await adminService.deleteCurriculumSubject(id);
      setFeedback({ type: 'success', text: 'Curriculum subject deleted.' });
      await Promise.all([loadAdminOverview(), loadCurriculum(curriculumFilter)]);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to delete curriculum subject',
      });
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const { data } = await adminService.broadcastAnnouncement(announcement);
      setFeedback({ type: 'success', text: `Announcement broadcast to ${data.count} users.` });
      setAnnouncement({ title: '', message: '', type: 'general' });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Failed to broadcast',
      });
    }
    setLoading(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="w-8 h-8 text-violet-600" />
        <div>
          <h1 className="text-3xl font-display font-bold text-stone-800">Admin Panel</h1>
          <p className="text-stone-500">Manage academic data, study resources, and announcements.</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-2xl text-sm font-medium ${
            feedback.type === 'error'
              ? 'bg-rose-50 text-rose-700 border border-rose-100'
              : 'bg-teal-50 text-teal-800 border border-teal-100'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <Card className="!p-4 text-center">
            <Users className="w-6 h-6 mx-auto text-violet-600 mb-2" />
            <p className="text-2xl font-bold text-stone-800">{stats.users}</p>
            <p className="text-xs text-stone-500">Users</p>
          </Card>
          <Card className="!p-4 text-center">
            <GraduationCap className="w-6 h-6 mx-auto text-violet-600 mb-2" />
            <p className="text-2xl font-bold text-stone-800">{stats.curriculumSubjects ?? 0}</p>
            <p className="text-xs text-stone-500">Syllabus Courses</p>
          </Card>
          <Card className="!p-4 text-center">
            <BookOpen className="w-6 h-6 mx-auto text-violet-600 mb-2" />
            <p className="text-2xl font-bold text-stone-800">{stats.resources ?? 0}</p>
            <p className="text-xs text-stone-500">Resources</p>
          </Card>
          <Card className="!p-4 text-center">
            <FileText className="w-6 h-6 mx-auto text-violet-600 mb-2" />
            <p className="text-2xl font-bold text-stone-800">{stats.exams}</p>
            <p className="text-xs text-stone-500">Exams</p>
          </Card>
          <Card className="!p-4 text-center">
            <Bell className="w-6 h-6 mx-auto text-violet-600 mb-2" />
            <p className="text-2xl font-bold text-stone-800">{stats.notices}</p>
            <p className="text-xs text-stone-500">Notices</p>
          </Card>
          <Card className="!p-4 text-center">
            <Megaphone className="w-6 h-6 mx-auto text-violet-600 mb-2" />
            <p className="text-2xl font-bold text-stone-800">{stats.sessions}</p>
            <p className="text-xs text-stone-500">Sessions</p>
          </Card>
        </div>
      )}

      <Card>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
          <div>
            <h3 className="font-display font-bold text-stone-800 text-lg">Registered Users</h3>
            <p className="text-sm text-stone-500">
              {usersLoading ? 'Loading users...' : `${users.length} user${users.length === 1 ? '' : 's'} found`}
            </p>
          </div>
          <div className="relative max-w-xs w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              placeholder="Search by name, email, college..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/60 border border-stone-200 text-sm text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
            />
          </div>
        </div>

        {users.length === 0 && !usersLoading ? (
          <p className="text-center text-stone-400 py-8">No users found.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-stone-100">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">College / Branch</th>
                  <th className="px-4 py-3 font-medium">Sem</th>
                  <th className="px-4 py-3 font-medium">Level</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-violet-50/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-stone-800">{u.name}</td>
                    <td className="px-4 py-3 text-stone-600">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-stone-400" />
                        {u.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      <div className="flex flex-col">
                        <span>{u.college || '-'}</span>
                        {u.branch && <span className="text-xs text-stone-400">{u.branch}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{u.semester || '-'}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 text-xs font-medium">
                        Lvl {u.level || 1}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '-'}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <h3 className="font-display font-bold text-stone-800 mb-4">Create Exam</h3>
          <form onSubmit={handleCreateExam} className="space-y-3">
            <Input
              placeholder="Exam title"
              value={examForm.title}
              onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
              required
            />
            <Input
              placeholder="Subject (e.g. Operating Systems, General)"
              value={examForm.subject}
              onChange={(e) => setExamForm({ ...examForm, subject: e.target.value })}
            />
            <Input
              type="date"
              value={examForm.date}
              onChange={(e) => setExamForm({ ...examForm, date: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="Time (e.g. 10:00 AM)"
                value={examForm.time}
                onChange={(e) => setExamForm({ ...examForm, time: e.target.value })}
              />
              <Input
                placeholder="Venue (e.g. LHC-101)"
                value={examForm.venue}
                onChange={(e) => setExamForm({ ...examForm, venue: e.target.value })}
              />
            </div>
            <select
              value={examForm.type}
              onChange={(e) => setExamForm({ ...examForm, type: e.target.value })}
              className="w-full px-4 py-2 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
            >
              <option value="other">Other</option>
              <option value="midterm">Midterm</option>
              <option value="endterm">End Term</option>
              <option value="quiz">Quiz</option>
              <option value="practical">Practical</option>
            </select>
            <Button type="submit" variant="cozy" className="w-full" disabled={loading}>
              Create Exam
            </Button>
          </form>
        </Card>

        <Card>
          <h3 className="font-display font-bold text-stone-800 mb-4">Create Notice</h3>
          <form onSubmit={handleCreateNotice} className="space-y-3">
            <Input
              placeholder="Notice title"
              value={noticeForm.title}
              onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
              required
            />
            <textarea
              placeholder="Content"
              value={noticeForm.content}
              onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}
              className="w-full px-4 py-2 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300 min-h-[118px]"
            />
            <select
              value={noticeForm.category}
              onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value })}
              className="w-full px-4 py-2 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
            >
              <option value="general">General</option>
              <option value="exam">Exam</option>
              <option value="academic">Academic</option>
              <option value="postponement">Postponement</option>
              <option value="revision">Revision</option>
            </select>
            <Button type="submit" variant="cozy" className="w-full" disabled={loading}>
              Create Notice
            </Button>
          </form>
        </Card>
      </div>

      <Card>
        <h3 className="font-display font-bold text-stone-800 mb-4">Upload Study Resource</h3>
        <form onSubmit={handleCreateResource} className="space-y-3">
          <div className="grid md:grid-cols-2 gap-3">
            <Input
              placeholder="Resource title (e.g. OS Unit 1-3 Notes)"
              value={resourceForm.title}
              onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
              required
            />
            <Input
              placeholder="Resource URL (https://...)"
              value={resourceForm.url}
              onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
              required
            />
          </div>
          <div className="grid md:grid-cols-3 gap-3">
            <Input
              placeholder="Category / Subject (e.g. DSA, Operating Systems)"
              value={resourceForm.category}
              onChange={(e) => setResourceForm({ ...resourceForm, category: e.target.value })}
              required
            />
            <select
              value={resourceForm.type}
              onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value })}
              className="w-full px-4 py-2 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
            >
              <option value="notes">Notes</option>
              <option value="article">Article</option>
              <option value="video">Video</option>
              <option value="playlist">Playlist</option>
              <option value="channel">YouTube Channel</option>
              <option value="sheet">Sheet</option>
              <option value="course">Course</option>
              <option value="practice">Practice</option>
              <option value="tutorial">Tutorial</option>
              <option value="other">Other</option>
            </select>
            <select
              value={resourceForm.branch}
              onChange={(e) => setResourceForm({ ...resourceForm, branch: e.target.value })}
              className="w-full px-4 py-2 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
            >
              <option value="">All Branches</option>
              {BRANCH_OPTIONS.map((b) => (
                <option key={b.value} value={b.value}>{b.label}</option>
              ))}
            </select>
          </div>
          <Input
            placeholder="Tags (comma-separated, e.g. os, midsem, notes)"
            value={resourceForm.tags}
            onChange={(e) => setResourceForm({ ...resourceForm, tags: e.target.value })}
          />
          <textarea
            placeholder="Short description / reason for recommendation"
            value={resourceForm.description}
            onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })}
            className="w-full px-4 py-2 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300 min-h-[72px]"
          />
          <Button type="submit" variant="cozy" className="w-full" disabled={loading}>
            Upload Resource
          </Button>
        </form>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="font-display font-bold text-stone-800 text-lg">Uploaded Academic Data</h3>
          <div className="flex gap-2">
            {[
              { id: 'resources', label: `Resources (${resources.length})` },
              { id: 'exams', label: `Exams (${exams.length})` },
              { id: 'notices', label: `Notices (${notices.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-violet-500 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-violet-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'resources' && (
          <div className="space-y-2">
            {resources.length === 0 ? (
              <p className="text-center text-stone-400 py-6 text-sm">No study resources uploaded yet.</p>
            ) : (
              resources.map((res) => (
                <div key={res._id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/60">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-stone-800 text-sm truncate">{res.title}</p>
                      <Badge variant="violet">{res.category}</Badge>
                      <Badge variant="stone">{res.type}</Badge>
                    </div>
                    {res.description && (
                      <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">{res.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-xl text-stone-500 hover:text-violet-600 hover:bg-violet-50"
                      title="Open resource"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteResource(res._id)}
                      className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete resource"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'exams' && (
          <div className="space-y-2">
            {exams.length === 0 ? (
              <p className="text-center text-stone-400 py-6 text-sm">No admin exams uploaded yet.</p>
            ) : (
              exams.map((exam) => (
                <div key={exam._id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/60">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-stone-800 text-sm">{exam.title}</p>
                      <Badge variant="sky">{exam.type}</Badge>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {exam.subject} • {exam.date ? new Date(exam.date).toLocaleDateString() : 'Date TBA'}
                      {exam.time ? ` • ${exam.time}` : ''}
                      {exam.venue ? ` • ${exam.venue}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteExam(exam._id)}
                    className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                    title="Delete exam"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'notices' && (
          <div className="space-y-2">
            {notices.length === 0 ? (
              <p className="text-center text-stone-400 py-6 text-sm">No admin notices uploaded yet.</p>
            ) : (
              notices.map((notice) => (
                <div key={notice._id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/60">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-stone-800 text-sm">{notice.title}</p>
                      <Badge variant="amber">{notice.category}</Badge>
                    </div>
                    {notice.content && (
                      <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">{notice.content}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteNotice(notice._id)}
                    className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                    title="Delete notice"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display font-bold text-stone-800 text-lg flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-violet-600" />
              NIT KKR Official Curriculum Manager
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              View, add, or update official scheme & syllabus subjects by programme, branch, batch, and semester.
            </p>
          </div>
          <Badge variant="violet">{curriculumSubjects.length} shown</Badge>
        </div>

        <form onSubmit={handleAddCurriculumSubject} className="p-4 rounded-2xl bg-white/60 border border-stone-100 space-y-3 mb-5">
          <p className="text-xs font-semibold text-stone-700">Add Official Subject / Elective</p>
          <div className="grid md:grid-cols-3 gap-3">
            <Input
              placeholder="Programme (e.g. B.Tech, MCA, MBA)"
              value={curriculumForm.programme}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, programme: e.target.value })}
              required
            />
            <Input
              placeholder="Branch / Specialization"
              value={curriculumForm.branch}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, branch: e.target.value })}
              required
            />
            <Input
              placeholder="Department"
              value={curriculumForm.department}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, department: e.target.value })}
            />
          </div>
          <div className="grid md:grid-cols-4 gap-3">
            <Input
              placeholder="Admission Batch (e.g. 2025-26 onwards)"
              value={curriculumForm.admissionBatch}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, admissionBatch: e.target.value })}
              required
            />
            <Input
              placeholder="Academic Year (e.g. 2025-26)"
              value={curriculumForm.academicYear}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, academicYear: e.target.value })}
              required
            />
            <Input
              type="number"
              min="1"
              max="12"
              placeholder="Semester"
              value={curriculumForm.semester}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, semester: e.target.value })}
              required
            />
            <Input
              type="number"
              step="0.5"
              min="0"
              placeholder="Credits"
              value={curriculumForm.credits}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, credits: e.target.value })}
            />
          </div>
          <div className="grid md:grid-cols-4 gap-3">
            <Input
              placeholder="Subject Code (e.g. MCA-121)"
              value={curriculumForm.subjectCode}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, subjectCode: e.target.value })}
              required
            />
            <Input
              placeholder="Subject Name"
              value={curriculumForm.subjectName}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, subjectName: e.target.value })}
              required
            />
            <select
              value={curriculumForm.subjectType}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, subjectType: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-sm text-stone-700"
            >
              <option value="Theory">Theory</option>
              <option value="Lab">Lab</option>
              <option value="Integrated">Integrated (Theory+Lab)</option>
              <option value="Elective">Elective</option>
              <option value="Open Elective">Open Elective</option>
              <option value="Project">Project</option>
              <option value="Seminar">Seminar</option>
              <option value="Audit">Audit</option>
            </select>
            <select
              value={curriculumForm.status}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, status: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-sm text-stone-700"
            >
              <option value="confirmed">Confirmed Scheme</option>
              <option value="proposed">Proposed Scheme</option>
            </select>
          </div>
          <div className="grid md:grid-cols-3 gap-3 items-center">
            <Input
              placeholder="Official Source URL (https://nitkkr.ac.in/...)"
              value={curriculumForm.sourceUrl}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, sourceUrl: e.target.value })}
            />
            <Input
              placeholder="Elective Group (optional)"
              value={curriculumForm.electiveGroup}
              onChange={(e) => setCurriculumForm({ ...curriculumForm, electiveGroup: e.target.value })}
            />
            <label className="flex items-center gap-2 text-xs text-stone-700 font-medium px-2">
              <input
                type="checkbox"
                checked={curriculumForm.isCompulsory}
                onChange={(e) => setCurriculumForm({ ...curriculumForm, isCompulsory: e.target.checked })}
                className="accent-violet-600"
              />
              Compulsory Core Subject
            </label>
          </div>
          <Button type="submit" variant="cozy" size="sm" disabled={loading}>
            Add to Official Curriculum
          </Button>
        </form>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 mb-3">
          <select
            value={curriculumFilter.programme}
            onChange={(e) =>
              setCurriculumFilter((prev) => ({
                ...prev,
                programme: e.target.value,
                branch: 'all',
                admissionBatch: 'all',
              }))
            }
            className="px-3 py-2 rounded-xl bg-white/70 border border-stone-200 text-xs text-stone-700"
          >
            <option value="all">All Programmes</option>
            {curriculumMeta.programmes.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select
            value={curriculumFilter.branch}
            onChange={(e) =>
              setCurriculumFilter((prev) => ({ ...prev, branch: e.target.value, admissionBatch: 'all' }))
            }
            className="px-3 py-2 rounded-xl bg-white/70 border border-stone-200 text-xs text-stone-700"
          >
            <option value="all">All Branches</option>
            {curriculumMeta.branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select
            value={curriculumFilter.admissionBatch}
            onChange={(e) => setCurriculumFilter((prev) => ({ ...prev, admissionBatch: e.target.value }))}
            className="px-3 py-2 rounded-xl bg-white/70 border border-stone-200 text-xs text-stone-700"
          >
            <option value="all">All Batches</option>
            {curriculumMeta.batches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select
            value={curriculumFilter.semester}
            onChange={(e) => setCurriculumFilter((prev) => ({ ...prev, semester: e.target.value }))}
            className="px-3 py-2 rounded-xl bg-white/70 border border-stone-200 text-xs text-stone-700"
          >
            <option value="all">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>Sem {s}</option>
            ))}
          </select>
          <select
            value={curriculumFilter.status}
            onChange={(e) => setCurriculumFilter((prev) => ({ ...prev, status: e.target.value }))}
            className="px-3 py-2 rounded-xl bg-white/70 border border-stone-200 text-xs text-stone-700"
          >
            <option value="all">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="proposed">Proposed</option>
          </select>
          <input
            type="text"
            placeholder="Search code or subject..."
            value={curriculumFilter.search}
            onChange={(e) => setCurriculumFilter((prev) => ({ ...prev, search: e.target.value }))}
            className="px-3 py-2 rounded-xl bg-white/70 border border-stone-200 text-xs text-stone-700"
          />
        </div>

        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {curriculumLoading ? (
            <p className="text-center text-stone-400 py-6 text-sm">Loading curriculum records...</p>
          ) : curriculumSubjects.length === 0 ? (
            <p className="text-center text-stone-400 py-6 text-sm">No matching curriculum records found.</p>
          ) : (
            curriculumSubjects.map((item) => (
              <div key={item._id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/60 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-stone-800">{item.subjectCode}</span>
                    <span className="font-medium text-stone-800">{item.subjectName}</span>
                    <Badge variant={item.status === 'confirmed' ? 'sage' : 'amber'}>{item.status}</Badge>
                    <Badge variant="violet">{item.subjectType}</Badge>
                    {!item.isCompulsory && <Badge variant="rose">Optional/Elective</Badge>}
                  </div>
                  <p className="text-stone-500 mt-1">
                    {item.programme} · {item.branch} · {item.admissionBatch} · Sem {item.semester} · {item.credits} Credits
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {item.sourceUrl && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-violet-600"
                      title="Open official syllabus PDF"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleCurriculumStatus(item)}
                    className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-violet-100 text-stone-600 hover:text-violet-700 font-medium"
                  >
                    {item.status === 'confirmed' ? 'Mark Proposed' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCurriculumSubject(item._id)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Delete subject"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {curriculumMeta.unavailableProgrammes.length > 0 && (
          <div className="mt-4 p-3 rounded-2xl bg-amber-50/70 border border-amber-100 text-xs text-amber-900">
            <p className="font-semibold mb-1">Programmes / Semesters Pending Official NIT KKR Text Syllabi:</p>
            <ul className="list-disc pl-4 space-y-0.5 text-amber-800">
              {curriculumMeta.unavailableProgrammes.map((u) => (
                <li key={`${u.programme}-${u.branch}`}>
                  <span className="font-medium">{u.programme} – {u.branch}:</span> {u.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card>
        <h3 className="font-display font-bold text-stone-800 mb-4">Broadcast Announcement</h3>
        <form onSubmit={handleBroadcast} className="space-y-3">
          <Input
            placeholder="Announcement title"
            value={announcement.title}
            onChange={(e) => setAnnouncement({ ...announcement, title: e.target.value })}
            required
          />
          <textarea
            placeholder="Message"
            value={announcement.message}
            onChange={(e) => setAnnouncement({ ...announcement, message: e.target.value })}
            className="w-full px-4 py-2 rounded-xl bg-white/60 border border-stone-200 text-stone-700 focus:outline-none focus:ring-2 focus:ring-violet-300 min-h-[100px]"
            required
          />
          <Button type="submit" variant="cozy" className="w-full" disabled={loading}>
            Broadcast to All Users
          </Button>
        </form>
      </Card>
    </div>
  );
}
