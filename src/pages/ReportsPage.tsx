import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/layout/Layout';
import { AttendanceSession, Class } from '../types';
import { Skeleton, CardSkeleton, ChartSkeleton, TableSkeleton } from '../components/ui/Skeleton';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { Download, FileText, Filter, TrendingUp, TrendingDown } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const ReportsPage: React.FC = () => {
  const { userProfile } = useAuth();
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMonth, setFilterMonth] = useState('');

  useEffect(() => {
    fetchClasses();
  }, [userProfile]);

  useEffect(() => {
    if (selectedClassId) fetchSessions(selectedClassId);
  }, [selectedClassId]);

  const fetchClasses = async () => {
    if (!userProfile) return;
    setLoading(true);
    try {
      let q;
      if (userProfile.role === 'faculty') {
        q = query(collection(db, 'classes'), where('facultyId', '==', userProfile.id));
      } else if (userProfile.role === 'student') {
        q = query(collection(db, 'classes'), where('students', 'array-contains', userProfile.id));
      } else {
        q = query(collection(db, 'classes'));
      }
      const snap = await getDocs(q);
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Class));
      setClasses(data);
      if (data.length > 0) setSelectedClassId(data[0].id);
    } finally {
      setLoading(false);
    }
  };

  const fetchSessions = async (classId: string) => {
    try {
      const q = query(
        collection(db, 'attendance'),
        where('classId', '==', classId),
        orderBy('date', 'desc')
      );
      const snap = await getDocs(q);
      setSessions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceSession)));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredSessions = filterMonth
    ? sessions.filter((s) => s.date?.startsWith(filterMonth))
    : sessions;

  const chartData = filteredSessions.slice(0, 10).reverse().map((s) => ({
    date: s.date,
    present: s.totalPresent || 0,
    absent: s.totalAbsent || 0,
    rate: (() => {
      const t = (s.totalPresent || 0) + (s.totalAbsent || 0);
      return t > 0 ? Math.round(((s.totalPresent || 0) / t) * 100) : 0;
    })(),
  }));

  const overallPresent = filteredSessions.reduce((a, s) => a + (s.totalPresent || 0), 0);
  const overallAbsent = filteredSessions.reduce((a, s) => a + (s.totalAbsent || 0), 0);
  const overallRate = overallPresent + overallAbsent > 0
    ? Math.round((overallPresent / (overallPresent + overallAbsent)) * 100)
    : 0;

  const myRecord = userProfile?.role === 'student'
    ? filteredSessions.reduce(
        (acc, s) => {
          const rec = s.records?.find((r) => r.studentId === userProfile.id);
          if (rec) {
            acc.total++;
            if (rec.status === 'present') acc.present++;
          }
          return acc;
        },
        { total: 0, present: 0 }
      )
    : null;

  const downloadPDF = () => {
    const doc = new jsPDF();
    const selectedClass = classes.find((c) => c.id === selectedClassId);

    doc.setFontSize(18);
    doc.setTextColor(99, 102, 241);
    doc.text('SmartAttend — Attendance Report', 14, 20);

    doc.setFontSize(11);
    doc.setTextColor(60, 60, 60);
    doc.text(`Class: ${selectedClass?.name || 'N/A'}`, 14, 32);
    doc.text(`Subject: ${selectedClass?.subject || 'N/A'}`, 14, 39);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 46);
    doc.text(`Period: ${filterMonth || 'All time'}`, 14, 53);

    const tableRows = filteredSessions.map((s, i) => {
      const total = (s.totalPresent || 0) + (s.totalAbsent || 0);
      const rate = total > 0 ? Math.round(((s.totalPresent || 0) / total) * 100) : 0;
      return [i + 1, s.date, s.totalPresent, s.totalAbsent, total, `${rate}%`];
    });

    autoTable(doc, {
      head: [['#', 'Date', 'Present', 'Absent', 'Total', 'Rate']],
      body: tableRows,
      startY: 60,
      styles: { fontSize: 10, cellPadding: 3 },
      headStyles: { fillColor: [99, 102, 241], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 245, 255] },
    });

    doc.save(`attendance-report-${selectedClass?.name || 'class'}-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  if (loading) {
    return (
      <Layout>
        <div className="space-y-6 animate-in">
          <div className="flex items-center justify-between">
            <Skeleton className="w-64 h-8" />
            <Skeleton className="w-32 h-10 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <ChartSkeleton />
          <TableSkeleton rows={10} />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="section-title">Reports & Analytics</h1>
            <p className="section-subtitle">Detailed attendance reports and insights</p>
          </div>
          <button onClick={downloadPDF} className="btn-primary flex items-center gap-2 py-2 px-4 text-sm">
            <Download size={16} />
            Export PDF
          </button>
        </div>

        {/* Filters */}
        <div className="glass-card p-4 flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label className="text-white/40 text-xs mb-1.5 block">Class</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="input-field"
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>{cls.name} — {cls.subject}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-white/40 text-xs mb-1.5 block">Filter by Month</label>
            <div className="relative">
              <Filter size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="input-field pl-9"
              />
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Sessions', value: filteredSessions.length, color: 'text-primary-400' },
            { label: 'Total Present', value: overallPresent, color: 'text-emerald-400' },
            { label: 'Total Absent', value: overallAbsent, color: 'text-red-400' },
            {
              label: userProfile?.role === 'student' ? 'My Attendance' : 'Overall Rate',
              value: userProfile?.role === 'student' && myRecord
                ? `${myRecord.total > 0 ? Math.round((myRecord.present / myRecord.total) * 100) : 0}%`
                : `${overallRate}%`,
              color: overallRate >= 75 ? 'text-emerald-400' : 'text-red-400',
            },
          ].map((stat) => (
            <div key={stat.label} className="glass-card p-4 text-center">
              <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
              <p className="text-white/40 text-xs mt-1">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Chart */}
        {chartData.length > 0 && (
          <div className="glass-card p-6">
            <h3 className="text-white font-semibold mb-5">Attendance Trend</h3>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }} labelStyle={{ color: 'white' }} />
                <Bar dataKey="present" name="Present" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="rgba(239,68,68,0.6)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Session Table */}
        <div className="glass-card overflow-hidden">
          <div className="p-4 border-b border-white/10 flex items-center gap-2">
            <FileText size={18} className="text-primary-400" />
            <h3 className="text-white font-semibold">Session Details</h3>
            <span className="text-white/30 text-xs ml-auto">{filteredSessions.length} sessions</span>
          </div>
          {filteredSessions.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-white/30 text-sm">
              No sessions found for this period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Date</th>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>Rate</th>
                    <th>Trend</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSessions.map((sess, i) => {
                    const total = (sess.totalPresent || 0) + (sess.totalAbsent || 0);
                    const rate = total > 0 ? Math.round(((sess.totalPresent || 0) / total) * 100) : 0;
                    const prevRate = i < filteredSessions.length - 1
                      ? (() => {
                          const p = filteredSessions[i + 1];
                          const t = (p.totalPresent || 0) + (p.totalAbsent || 0);
                          return t > 0 ? Math.round(((p.totalPresent || 0) / t) * 100) : 0;
                        })()
                      : rate;
                    return (
                      <tr key={sess.id}>
                        <td className="text-white/30">{i + 1}</td>
                        <td className="font-medium">{sess.date}</td>
                        <td><span className="badge-present">{sess.totalPresent}</span></td>
                        <td><span className="badge-absent">{sess.totalAbsent}</span></td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                              <div className="h-full bg-primary-500 rounded-full" style={{ width: `${rate}%` }} />
                            </div>
                            <span className={`text-xs font-bold ${rate >= 75 ? 'text-emerald-400' : 'text-red-400'}`}>{rate}%</span>
                          </div>
                        </td>
                        <td>
                          {rate >= prevRate
                            ? <TrendingUp size={14} className="text-emerald-400" />
                            : <TrendingDown size={14} className="text-red-400" />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default ReportsPage;
