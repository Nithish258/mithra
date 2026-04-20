import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  BookOpen,
  CheckCircle,
  AlertTriangle,
  Award,
  Calendar,
  Sparkles,
  RefreshCw,
  Megaphone,
  MapPin,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/layout/Layout';
import { AttendanceSession, Class, Notice, TimetableEntry } from '../types';
import { Skeleton, CardSkeleton, ChartSkeleton, TableSkeleton } from '../components/ui/Skeleton';
import { Link } from 'react-router-dom';

const StatCard: React.FC<{
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  gradient?: string;
}> = ({ title, value, subtitle, icon, trend, trendValue, gradient }) => (
  <div className={`stat-card relative overflow-hidden ${gradient || ''}`}>
    <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-white/5 -translate-y-1/2 translate-x-1/2" />
    <div className="relative z-10">
      <div className="flex items-start justify-between mb-4">
        <div className="w-11 h-11 bg-white/10 rounded-xl flex items-center justify-center text-white">
          {icon}
        </div>
        {trend && trendValue && (
          <div
            className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
              trend === 'up'
                ? 'bg-emerald-500/20 text-emerald-300'
                : trend === 'down'
                ? 'bg-red-500/20 text-red-300'
                : 'bg-white/10 text-white/50'
            }`}
          >
            {trend === 'up' ? <TrendingUp size={12} /> : trend === 'down' ? <TrendingDown size={12} /> : null}
            {trendValue}
          </div>
        )}
      </div>
      <p className="text-white/50 text-sm font-medium mb-1">{title}</p>
      <p className="text-3xl font-bold text-white">{value}</p>
      {subtitle && <p className="text-white/40 text-xs mt-1">{subtitle}</p>}
    </div>
  </div>
);

const DashboardPage: React.FC = () => {
  const { userProfile } = useAuth();
  const [classes, setClasses] = useState<Class[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiInsight, setAiInsight] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, [userProfile]);

  const fetchData = async () => {
    if (!userProfile) return;
    setLoading(true);
    try {
      // 1. Fetch classes enrollment
      let classQuery;
      if (userProfile.role === 'faculty') {
        classQuery = query(collection(db, 'classes'), where('facultyId', '==', userProfile.id));
      } else if (userProfile.role === 'student') {
        classQuery = query(collection(db, 'classes'), where('students', 'array-contains', userProfile.id));
      } else {
        classQuery = query(collection(db, 'classes'), limit(20));
      }
      const classSnap = await getDocs(classQuery);
      const classData = classSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Class));
      setClasses(classData);

      // 2. Fetch recent sessions
      const sessionQuery = query(
        collection(db, 'attendance'),
        orderBy('date', 'desc'),
        limit(30)
      );
      const sessionSnap = await getDocs(sessionQuery);
      setSessions(sessionSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceSession)));

      // 3. Fetch latest notices
      const noticeQuery = query(collection(db, 'notices'), orderBy('createdAt', 'desc'), limit(3));
      const noticeSnap = await getDocs(noticeQuery);
      setNotices(noticeSnap.docs.map(d => ({ id: d.id, ...d.data() } as Notice)));

      // 4. Fetch timetable for today
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const today = days[new Date().getDay()];
      if (today !== 'Sunday') {
        const ttQuery = query(collection(db, 'timetable'), where('day', '==', today));
        const ttSnap = await getDocs(ttQuery);
        const ttData = ttSnap.docs.map(d => ({ id: d.id, ...d.data() } as TimetableEntry));
        
        if (userProfile.role === 'faculty') {
          setTimetable(ttData.filter(e => e.facultyId === userProfile.id));
        } else if (userProfile.role === 'student') {
          const myClassIds = classData.map(c => c.id);
          setTimetable(ttData.filter(e => myClassIds.includes(e.classId)));
        } else {
          setTimetable(ttData);
        }
      }

    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Compute stats
  const myAttendance = sessions.reduce(
    (acc, sess) => {
      const rec = sess.records?.find((r) => r.studentId === userProfile?.id);
      if (rec) {
        acc.total++;
        if (rec.status === 'present') acc.present++;
      }
      return acc;
    },
    { total: 0, present: 0 }
  );

  const attendancePercent =
    myAttendance.total > 0
      ? Math.round((myAttendance.present / myAttendance.total) * 100)
      : 0;

  // Chart data
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateStr = d.toISOString().split('T')[0];
    const daySessions = sessions.filter((s) => s.date === dateStr);
    const totalPresent = daySessions.reduce((a, s) => a + (s.totalPresent || 0), 0);
    const totalAbsent = daySessions.reduce((a, s) => a + (s.totalAbsent || 0), 0);
    return {
      day: d.toLocaleDateString('en', { weekday: 'short' }),
      present: totalPresent,
      absent: totalAbsent,
    };
  });

  const pieData = [
    { name: 'Present', value: myAttendance.present || 0 },
    { name: 'Absent', value: (myAttendance.total - myAttendance.present) || 0 },
  ];

  const generateAIInsight = async () => {
    setAiLoading(true);
    setTimeout(() => {
      const insights = [
        `📊 Your attendance rate is ${attendancePercent}%. ${
          attendancePercent >= 75
            ? '✅ You\'re maintaining a healthy attendance record. Keep it up!'
            : '⚠️ Your attendance is below the 75% minimum threshold. Attend at least 3 more classes this week to improve your standing.'
        }`,
        '💡 Tip: Students with 85%+ attendance show significantly better academic performance. Plan ahead and schedule any absences wisely.',
      ];
      setAiInsight(insights[Math.floor(Math.random() * insights.length)]);
      setAiLoading(false);
    }, 1500);
  };

  if (loading) {
    return (
      <Layout>
        <div className="space-y-8 animate-in">
          {[...Array(4)].map((_, i) => <CardSkeleton key={i} />)}
          <ChartSkeleton />
          <TableSkeleton rows={5} />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-8 animate-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="section-title">
              Welcome back, {userProfile?.name?.split(' ')[0]} 👋
            </h1>
            <p className="section-subtitle">
              {new Date().toLocaleDateString('en', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
          <button onClick={fetchData} className="btn-secondary flex items-center gap-2 py-2 px-4 text-sm">
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {/* Dynamic Layout for Roles */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          {/* Main Stats (3/4 on XL) */}
          <div className="xl:col-span-3 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                title="Attendance Rate"
                value={`${attendancePercent}%`}
                subtitle={`${myAttendance.present} / ${myAttendance.total} classes`}
                icon={<CheckCircle size={22} />}
                trend={attendancePercent >= 75 ? 'up' : 'down'}
                trendValue={attendancePercent >= 75 ? 'Good' : 'Low'}
              />
              <StatCard
                title="Active Courses"
                value={classes.length}
                subtitle="Enrolled this semester"
                icon={<BookOpen size={22} />}
              />
              <StatCard
                title="Upcoming Classes"
                value={timetable.length}
                subtitle="Scheduled for today"
                icon={<Calendar size={22} />}
                gradient="bg-primary-600/10 border-primary-500/20"
              />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-card p-6">
                <h3 className="text-white font-semibold mb-5 flex items-center gap-2">
                   <TrendingUp size={18} className="text-primary-400" /> Weekly Distribution
                </h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={last7Days}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }} />
                    <Bar dataKey="present" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-white font-semibold flex items-center gap-2">
                    <Megaphone size={18} className="text-amber-400" /> Latest Notices
                  </h3>
                  <Link to="/notices" className="text-primary-400 text-xs hover:underline flex items-center gap-1">
                    See All <ArrowRight size={12} />
                  </Link>
                </div>
                <div className="space-y-3">
                  {notices.length === 0 ? (
                    <p className="text-white/20 text-sm text-center py-4">No recent notices</p>
                  ) : (
                    notices.map(n => (
                      <div key={n.id} className="p-3 bg-white/5 rounded-xl border border-white/5 hover:border-white/10 transition-colors">
                        <p className="text-white text-xs font-bold truncate mb-1">{n.title}</p>
                        <p className="text-white/40 text-[10px] line-clamp-1">{n.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* AI Insights */}
            <div className="glass-card p-6 border border-primary-500/20 overflow-hidden relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/10 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2" />
              <div className="flex items-center justify-between mb-4 relative z-10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-purple-600 rounded-lg flex items-center justify-center shadow-glow">
                    <Sparkles size={16} className="text-white" />
                  </div>
                  <h3 className="text-white font-semibold">AI Insights</h3>
                </div>
                <button onClick={generateAIInsight} disabled={aiLoading} className="btn-primary py-1.5 px-4 text-xs">
                  {aiLoading ? 'Analyzing...' : 'Generate'}
                </button>
              </div>
              <p className="text-white/70 text-sm leading-relaxed z-10 relative">
                {aiInsight || 'Get personalized analysis based on your attendance patterns.'}
              </p>
            </div>
          </div>

          {/* Side Panel (Upcoming Schedule) */}
          <div className="space-y-6">
             <div className="glass-card p-6 min-h-[400px]">
                <h3 className="text-white font-semibold mb-5 flex items-center gap-2">
                  <Calendar size={18} className="text-sky-400" /> Today's Schedule
                </h3>
                <div className="space-y-4">
                  {timetable.length === 0 ? (
                    <div className="py-12 text-center">
                      <Calendar size={32} className="text-white/10 mx-auto mb-3" />
                      <p className="text-white/30 text-xs">No classes scheduled for today.</p>
                    </div>
                  ) : (
                    timetable.sort((a, b) => a.startTime.localeCompare(b.startTime)).map(entry => (
                      <div key={entry.id} className="group relative">
                        <div className="absolute left-1.5 top-0 bottom-0 w-0.5 bg-primary-500/20 group-last:bg-transparent" />
                        <div className="relative pl-6 pb-6">
                          <div className="absolute left-0 top-1 w-3.5 h-3.5 rounded-full bg-primary-500 border-2 border-[#1a1a2e] z-10" />
                          <div className="text-[10px] text-primary-400 font-bold mb-1 uppercase tracking-wider">{entry.startTime}</div>
                          <div className="bg-white/5 rounded-xl p-3 border border-white/5 group-hover:border-white/10 transition-colors">
                            <p className="text-white text-xs font-bold">{entry.className}</p>
                            <p className="text-white/40 text-[10px] mb-2">{entry.subject}</p>
                            <div className="flex items-center gap-2 text-emerald-400 text-[10px]">
                              <MapPin size={10} /> Room {entry.roomNumber}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <Link to="/timetable" className="block w-full text-center py-2.5 mt-2 bg-white/5 hover:bg-white/10 text-white/50 hover:text-white rounded-xl text-xs font-medium transition-all">
                  View Full Week
                </Link>
             </div>
          </div>
        </div>

        {/* Subjects Performance (Bottom Row) */}
        {userProfile?.role === 'student' && classes.length > 0 && (
          <div className="glass-card p-6">
            <h3 className="text-white font-semibold mb-6">Subject Breakdown</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {classes.slice(0, 4).map(cls => {
                // Calculate percentage for this specific class
                const classSessions = sessions.filter(s => s.classId === cls.id);
                const stats = classSessions.reduce((acc, s) => {
                  const r = s.records?.find(r => r.studentId === userProfile.id);
                  if (r) { acc.total++; if (r.status === 'present') acc.present++; }
                  return acc;
                }, { total: 0, present: 0 });
                const pct = stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0;
                
                return (
                  <div key={cls.id} className="flex flex-col items-center p-4 bg-white/5 rounded-2xl border border-white/5">
                    <div className="relative w-24 h-24 mb-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[{ value: pct }, { value: 100 - pct }]}
                            innerRadius={30}
                            outerRadius={40}
                            startAngle={90}
                            endAngle={-270}
                            dataKey="value"
                          >
                            <Cell fill="#6366f1" />
                            <Cell fill="rgba(255,255,255,0.05)" />
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-white font-bold text-sm">{pct}%</span>
                      </div>
                    </div>
                    <p className="text-white text-xs font-bold text-center truncate w-full">{cls.name}</p>
                    <p className="text-white/40 text-[10px] mt-1">{stats.present}/{stats.total} Classes</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default DashboardPage;
