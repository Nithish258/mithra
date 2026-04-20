import React, { useEffect, useState } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/layout/Layout';
import { Class, AttendanceSession, AttendanceRecord } from '../types';
import QRGenerator from '../components/attendance/QRGenerator';
import QRScanner from '../components/attendance/QRScanner';
import {
  CheckSquare,
  XSquare,
  Clock,
  QrCode,
  Search,
  ChevronDown,
  Save,
  BookOpen,
} from 'lucide-react';

type StatusType = 'present' | 'absent' | 'late';

const AttendancePage: React.FC = () => {
  const { userProfile } = useAuth();
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [showQRGen, setShowQRGen] = useState(false);
  const [showQRScan, setShowQRScan] = useState(false);
  const [markingDate, setMarkingDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    fetchClasses();
  }, [userProfile]);

  useEffect(() => {
    if (selectedClass) {
      buildRecords(selectedClass);
      fetchSessions(selectedClass.id);
    }
  }, [selectedClass]);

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
      if (data.length > 0) setSelectedClass(data[0]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const buildRecords = async (cls: Class) => {
    const studentIds = cls.students || [];
    if (studentIds.length === 0) {
      setRecords([]);
      return;
    }

    // Build initial attendance records
    const initialRecords: AttendanceRecord[] = studentIds.map((sid) => ({
      studentId: sid,
      studentName: 'Loading...',
      status: 'present',
    }));
    setRecords(initialRecords);

    try {
      // Batch fetch student profiles (Firestore 'in' limit is 30)
      const enrichedRecords: AttendanceRecord[] = [...initialRecords];
      
      // Process in chunks of 30
      for (let i = 0; i < studentIds.length; i += 30) {
        const chunk = studentIds.slice(i, i + 30);
        const usersQuery = query(
          collection(db, 'users'),
          where('__name__', 'in', chunk)
        );
        const userSnap = await getDocs(usersQuery);
        
        userSnap.docs.forEach((doc) => {
          const userData = doc.data();
          const idx = enrichedRecords.findIndex(r => r.studentId === doc.id);
          if (idx !== -1) {
            enrichedRecords[idx].studentName = userData.name || doc.id;
          }
        });
      }
      
      setRecords(enrichedRecords);
    } catch (err) {
      console.error('Error enriching student records:', err);
    }
  };

  const fetchSessions = async (classId: string) => {
    try {
      const q = query(
        collection(db, 'attendance'),
        where('classId', '==', classId),
        orderBy('markedAt', 'desc')
      );
      const snap = await getDocs(q);
      setSessions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceSession)));
    } catch (err) {
      console.error(err);
    }
  };

  const toggleStatus = (studentId: string) => {
    setRecords((prev) =>
      prev.map((r) => {
        if (r.studentId !== studentId) return r;
        const statuses: StatusType[] = ['present', 'absent', 'late'];
        const idx = statuses.indexOf(r.status as StatusType);
        return { ...r, status: statuses[(idx + 1) % 3] };
      })
    );
  };

  const markAll = (status: StatusType) => {
    setRecords((prev) => prev.map((r) => ({ ...r, status })));
  };

  const saveAttendance = async () => {
    if (!selectedClass || !userProfile) return;
    setSaving(true);
    try {
      const totalPresent = records.filter((r) => r.status === 'present').length;
      const totalAbsent = records.filter((r) => r.status !== 'present').length;

      await addDoc(collection(db, 'attendance'), {
        classId: selectedClass.id,
        className: selectedClass.name,
        date: markingDate,
        records,
        markedBy: userProfile.id,
        markedAt: serverTimestamp(),
        totalPresent,
        totalAbsent,
      });

      setSavedMessage('✅ Attendance saved successfully!');
      fetchSessions(selectedClass.id);
      setTimeout(() => setSavedMessage(''), 3000);
    } catch (err) {
      console.error(err);
      setSavedMessage('❌ Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const filteredRecords = records.filter(
    (r) =>
      r.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.studentId.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const statusIcon = (status: string) => {
    if (status === 'present') return <CheckSquare size={18} className="text-emerald-400" />;
    if (status === 'absent') return <XSquare size={18} className="text-red-400" />;
    return <Clock size={18} className="text-amber-400" />;
  };

  const statusBadge = (status: string) => {
    if (status === 'present') return 'badge-present';
    if (status === 'absent') return 'badge-absent';
    return 'bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-semibold px-2.5 py-1 rounded-full';
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="w-12 h-12 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  if (classes.length === 0) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <BookOpen size={48} className="text-white/20" />
          <p className="text-white/40 text-lg font-medium">No classes found</p>
          <p className="text-white/30 text-sm">
            {userProfile?.role === 'student'
              ? 'You are not enrolled in any classes yet.'
              : 'You have not been assigned any classes yet.'}
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="section-title">Attendance</h1>
            <p className="section-subtitle">
              {userProfile?.role === 'faculty'
                ? 'Mark and manage class attendance'
                : 'View your attendance records'}
            </p>
          </div>
          {userProfile?.role !== 'student' && (
            <div className="flex gap-2">
              <button
                onClick={() => setShowQRGen(!showQRGen)}
                className="btn-secondary flex items-center gap-2 py-2 px-4 text-sm"
              >
                <QrCode size={16} />
                QR Session
              </button>
              <button
                onClick={saveAttendance}
                disabled={saving}
                className="btn-primary flex items-center gap-2 py-2 px-4 text-sm"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                Save
              </button>
            </div>
          )}
          {userProfile?.role === 'student' && (
            <button
              onClick={() => setShowQRScan(!showQRScan)}
              className="btn-primary flex items-center gap-2 py-2 px-4 text-sm self-start"
            >
              <QrCode size={16} />
              Scan QR
            </button>
          )}
        </div>

        {savedMessage && (
          <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-sm animate-fade-in">
            {savedMessage}
          </div>
        )}

        {/* QR Generator (Faculty) */}
        {showQRGen && selectedClass && (
          <QRGenerator classId={selectedClass.id} className={selectedClass.name} />
        )}

        {/* QR Scanner (Student) */}
        {showQRScan && (
          <QRScanner onScanned={() => setShowQRScan(false)} />
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left: Class Selector + Records */}
          <div className="xl:col-span-2 space-y-4">
            {/* Class selector */}
            <div className="glass-card p-4 flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label className="text-white/40 text-xs mb-1.5 block">Select Class</label>
                <div className="relative">
                  <select
                    value={selectedClass?.id || ''}
                    onChange={(e) => {
                      const cls = classes.find((c) => c.id === e.target.value);
                      if (cls) setSelectedClass(cls);
                    }}
                    className="input-field appearance-none pr-10"
                  >
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} — {cls.subject}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
                </div>
              </div>
              {userProfile?.role !== 'student' && (
                <div>
                  <label className="text-white/40 text-xs mb-1.5 block">Date</label>
                  <input
                    type="date"
                    value={markingDate}
                    onChange={(e) => setMarkingDate(e.target.value)}
                    className="input-field"
                  />
                </div>
              )}
            </div>

            {/* Faculty-only: Mark All + Search */}
            {userProfile?.role !== 'student' && (
              <div className="glass-card p-4 flex flex-col sm:flex-row gap-3 items-center">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
                  <input
                    type="text"
                    placeholder="Search students..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input-field pl-9 py-2.5 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => markAll('present')} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/20 text-emerald-300 text-sm font-medium hover:bg-emerald-500/30 transition-all">
                    <CheckSquare size={14} /> All Present
                  </button>
                  <button onClick={() => markAll('absent')} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/20 text-red-300 text-sm font-medium hover:bg-red-500/30 transition-all">
                    <XSquare size={14} /> All Absent
                  </button>
                </div>
              </div>
            )}

            {/* Student Records Table */}
            <div className="glass-card overflow-hidden">
              {filteredRecords.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <BookOpen size={36} className="text-white/20" />
                  <p className="text-white/30 text-sm">No students enrolled in this class</p>
                </div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>ID</th>
                      <th>Status</th>
                      {userProfile?.role !== 'student' && <th>Toggle</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((rec, i) => (
                      <tr key={rec.studentId}>
                        <td className="text-white/30 w-10">{i + 1}</td>
                        <td className="font-medium">{rec.studentName}</td>
                        <td className="text-white/40 text-xs font-mono">{rec.studentId.slice(0, 8)}...</td>
                        <td>
                          <span className={statusBadge(rec.status)}>
                            {rec.status.charAt(0).toUpperCase() + rec.status.slice(1)}
                          </span>
                        </td>
                        {userProfile?.role !== 'student' && (
                          <td>
                            <button
                              onClick={() => toggleStatus(rec.studentId)}
                              className="hover:scale-110 transition-transform"
                            >
                              {statusIcon(rec.status)}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Right: Past Sessions */}
          <div className="space-y-4">
            <div className="glass-card p-4">
              <h3 className="text-white font-semibold mb-3">Past Sessions</h3>
              {sessions.length === 0 ? (
                <p className="text-white/30 text-sm">No sessions recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {sessions.slice(0, 8).map((sess) => {
                    const total = (sess.totalPresent || 0) + (sess.totalAbsent || 0);
                    const rate = total > 0 ? Math.round(((sess.totalPresent || 0) / total) * 100) : 0;
                    return (
                      <div key={sess.id} className="bg-white/5 rounded-xl px-3 py-3">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-white/70 text-sm font-medium">{sess.date}</span>
                          <span className={`text-xs font-bold ${rate >= 75 ? 'text-emerald-400' : 'text-red-400'}`}>{rate}%</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-white/40">
                          <span className="badge-present">{sess.totalPresent}P</span>
                          <span className="badge-absent">{sess.totalAbsent}A</span>
                        </div>
                        <div className="mt-2 h-1 bg-white/10 rounded-full overflow-hidden">
                          <div className="h-full bg-primary-500 rounded-full transition-all" style={{ width: `${rate}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default AttendancePage;
