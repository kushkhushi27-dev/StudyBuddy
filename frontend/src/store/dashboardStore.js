import { create } from 'zustand';
import analyticsService from '../services/analyticsService.js';
import recommendationService from '../services/recommendationService.js';
import examService from '../services/examService.js';
import noticeService from '../services/noticeService.js';
import markService from '../services/markService.js';

const useDashboardStore = create((set, get) => ({
  analytics: null,
  recommendations: [],
  exams: [],
  notices: [],
  examStatus: null,
  weakSubjects: [],
  quote: '',
  isLoading: false,
  error: null,

  quotes: [
    'Small steps every day lead to big results.',
    'Your future is created by what you do today, not tomorrow.',
    'Focus on being productive instead of busy.',
    'The secret of getting ahead is getting started.',
    'Discipline is the bridge between goals and accomplishment.',
    'Study hard, stay cozy, trust the process.',
  ],

  loadDashboard: async () => {
    set({ isLoading: true, error: null });
    try {
      const [analyticsRes, recRes, examRes, noticeRes, statusRes, weakRes] = await Promise.allSettled([
        analyticsService.getDashboardAnalytics(),
        recommendationService.getRecommendations(),
        examService.getExams('true', 'true'),
        noticeService.getNotices(),
        examService.getExamStatus(),
        markService.getWeakSubjects(),
      ]);

      const quote = get().quotes[Math.floor(Math.random() * get().quotes.length)];
      const allFailed = [analyticsRes, recRes, examRes, noticeRes, statusRes, weakRes].every(
        (res) => res.status === 'rejected'
      );

      set({
        analytics: analyticsRes.status === 'fulfilled' ? analyticsRes.value.data : null,
        recommendations: recRes.status === 'fulfilled' ? recRes.value.data.recommendations || [] : [],
        exams: examRes.status === 'fulfilled' ? examRes.value.data.exams || [] : [],
        notices: noticeRes.status === 'fulfilled' ? noticeRes.value.data.notices || [] : [],
        examStatus: statusRes.status === 'fulfilled' ? statusRes.value.data : null,
        weakSubjects: weakRes.status === 'fulfilled' ? weakRes.value.data.weakSubjects || [] : [],
        quote,
        isLoading: false,
        error: allFailed ? 'Unable to load dashboard data from server. Please try again.' : null,
      });
    } catch (error) {
      console.error('Dashboard load failed:', error);
      set({
        isLoading: false,
        error: error.response?.data?.message || 'Unable to load dashboard data.',
      });
    }
  },
}));

export default useDashboardStore;
