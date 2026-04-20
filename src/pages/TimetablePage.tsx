import React, { useEffect, useState } from 'react';
import { collection, query, getDocs, addDoc, serverTimestamp, orderBy, deleteDoc, doc, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/layout/Layout';
import { TimetableEntry, Class } from '../types';
import { Calendar, Clock, MapPin, Plus, X, Trash2, Search, Filter } from 'lucide-react';
import { Skeleton } from '../components/ui/Skeleton';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const TimetablePage: React.FC = () => {
  const { userProfile } = useAuth();
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  
  // New Entry Form
  const [selectedClassId, setSelectedClassId] = useState('');
  const [day, setDay] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday'>('Monday');
  const [startTime, setStartTime] = useState('09:00 AM');
  const [endTime, setEndTime] = useState('10:00 AM');
  const [roomNumber, setRoomNumber] = useState('');
  const [saving, setSaving] = useState(false);

  // Filters
  const [dayFilter, setDayFilter] = useState<string>('all');

  useEffect(() => {
    fetchData();
  }, [userProfile]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch classes for the dropdown
      const classSnap = await getDocs(collection(db, 'classes'));
      const classData = classSnap.docs.map(d => ({ id: d.id, ...d.data() } as Class));
      setClasses(classData);
      if (classData.length > 0) setSelectedClassId(classData[0].id);

      // Fetch timetable
      let q;
      if (userProfile?.role === 'admin') {
        q = query(collection(db, 'timetable'), orderBy('startTime'));
      } else if (userProfile?.role === 'faculty') {
        q = query(collection(db, 'timetable'), where('facultyId', '==', userProfile.id), orderBy('startTime'));
      } else {
        // Students: based on classes they are in
        const enrolledClassIds = classData
          .filter(c => c.students.includes(userProfile?.id || ''))
          .map(c => c.id);
        
        if (enrolledClassIds.length > 0) {
          // Firestore 'in' limitation: handle chunks of 10 if needed, here we assume small count for demo
          q = query(collection(db, 'timetable'), where('classId', 'in', enrolledClassIds.slice(0, 10)));
        } else {
          setEntries([]);
          setLoading(false);
          return;
        }
      }
      
      const snap = await getDocs(q);
      setEntries(snap.docs.map(d => ({ id: d.id, ...d.data() } as TimetableEntry)));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find(c => c.id === selectedClassId);
    if (!cls || !userProfile) return;
    
    setSaving(true);
    try {
      await addDoc(collection(db, 'timetable'), {
        classId: cls.id,
        className: cls.name,
        subject: cls.subject,
        facultyId: cls.facultyId,
        facultyName: cls.facultyName,
        day,
        startTime,
        endTime,
        roomNumber,
        department: cls.department,
        semester: cls.semester,
      });
      setShowAdd(false);
      setRoomNumber('');
      fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const deleteEntry = async (id: string) => {
    if (!confirm('Remove this timetable entry?')) return;
    try {
      await deleteDoc(doc(db, 'timetable', id));
      setEntries(prev => prev.filter(e => e.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredEntries = dayFilter === 'all' 
    ? entries 
    : entries.filter(e => e.day === dayFilter);

  if (loading) {
    return (
      <Layout>
        <div className="space-y-6 animate-in">
          <Skeleton className="w-48 h-8" />
          <div className="grid grid-cols-1 gap-4">
             {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6 animate-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="section-title">Weekly Schedule</h1>
            <p className="section-subtitle">View class timings and room assignments</p>
          </div>
          {userProfile?.role === 'admin' && (
            <button 
              onClick={() => setShowAdd(true)}
              className="btn-primary flex items-center gap-2 py-2 px-4 text-sm"
            >
              <Plus size={16} /> Add Slot
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="glass-card p-2 flex gap-1 overflow-x-auto no-scrollbar">
          <button 
            onClick={() => setDayFilter('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all shrink-0 ${
              dayFilter === 'all' ? 'bg-primary-500 text-white' : 'text-white/40 hover:text-white hover:bg-white/5'
            }`}
          >
            All Days
          </button>
          {DAYS.map(d => (
            <button 
              key={d}
              onClick={() => setDayFilter(d)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all shrink-0 ${
                dayFilter === d ? 'bg-primary-500 text-white' : 'text-white/40 hover:text-white hover:bg-white/5'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        {/* Timetable List View */}
        <div className="space-y-8">
          {(dayFilter === 'all' ? DAYS : [dayFilter]).map(d => {
            const dayEntries = entries.filter(e => e.day === d).sort((a, b) => a.startTime.localeCompare(b.startTime));
            if (dayEntries.length === 0 && dayFilter !== 'all') {
              return (
                <div key={d} className="glass-card p-12 text-center flex flex-col items-center gap-4">
                  <Calendar size={40} className="text-white/10" />
                  <p className="text-white/30">No classes scheduled for {d}</p>
                </div>
              );
            }
            if (dayEntries.length === 0) return null;

            return (
              <div key={d} className="space-y-3">
                <h3 className="text-white/40 text-xs font-bold uppercase tracking-[0.2em] ml-2">{d}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {dayEntries.map(entry => (
                    <div key={entry.id} className="glass-card p-4 hover:bg-white/10 transition-all group relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-16 h-16 bg-primary-500/5 rounded-full -translate-y-1/2 translate-x-1/2" />
                      <div className="flex items-center justify-between relative z-10">
                        <div className="flex gap-4 items-center">
                          <div className="w-12 h-12 bg-white/5 rounded-xl flex flex-col items-center justify-center border border-white/10 shrink-0">
                            <Clock size={16} className="text-primary-400 mb-0.5" />
                            <span className="text-[10px] text-white/50 font-bold uppercase">Class</span>
                          </div>
                          <div>
                            <h4 className="text-white font-bold">{entry.className}</h4>
                            <p className="text-white/40 text-xs">{entry.subject} • {entry.facultyName}</p>
                            <div className="flex items-center gap-4 mt-2 text-[11px] font-medium">
                              <span className="flex items-center gap-1.5 text-primary-300">
                                <Clock size={12} /> {entry.startTime} - {entry.endTime}
                              </span>
                              <span className="flex items-center gap-1.5 text-emerald-400">
                                <MapPin size={12} /> Room {entry.roomNumber}
                              </span>
                            </div>
                          </div>
                        </div>
                        {userProfile?.role === 'admin' && (
                          <button 
                            onClick={() => deleteEntry(entry.id)}
                            className="text-white/20 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 p-2"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Entry Modal */}
        {showAdd && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-card p-6 w-full max-w-md animate-slide-up">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-white font-semibold text-lg flex items-center gap-2">
                  <Plus className="text-primary-400" /> Add Timetable Slot
                </h3>
                <button onClick={() => setShowAdd(false)} className="text-white/40 hover:text-white">
                  <X size={20} />
                </button>
              </div>
              
              <form onSubmit={handleAddEntry} className="space-y-4">
                <div>
                  <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">Select Class</label>
                  <select 
                    value={selectedClassId}
                    onChange={e => setSelectedClassId(e.target.value)}
                    className="input-field"
                    required
                  >
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.subject})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">Day</label>
                    <select value={day} onChange={e => setDay(e.target.value as any)} className="input-field">
                      {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">Room Number</label>
                    <input 
                      value={roomNumber}
                      onChange={e => setRoomNumber(e.target.value)}
                      placeholder="e.g. E-301"
                      required
                      className="input-field"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">Start Time</label>
                    <input 
                      type="time"
                      onChange={e => {
                        const [h, m] = e.target.value.split(':');
                        const hh = parseInt(h);
                        const suffix = hh >= 12 ? 'PM' : 'AM';
                        const h12 = hh % 12 || 12;
                        setStartTime(`${h12}:${m} ${suffix}`);
                      }}
                      className="input-field"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">End Time</label>
                    <input 
                      type="time"
                       onChange={e => {
                        const [h, m] = e.target.value.split(':');
                        const hh = parseInt(h);
                        const suffix = hh >= 12 ? 'PM' : 'AM';
                        const h12 = hh % 12 || 12;
                        setEndTime(`${h12}:${m} ${suffix}`);
                      }}
                      className="input-field"
                      required
                    />
                  </div>
                </div>
                <div className="flex gap-3 mt-6">
                  <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary flex-1">Cancel</button>
                  <button type="submit" disabled={saving} className="btn-primary flex-1">
                    {saving ? 'Saving...' : 'Add Slot'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default TimetablePage;
