import React, { useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import Layout from '../components/layout/Layout';
import { ActivityLog, Class, UserProfile, UserRole } from '../types';
import { Skeleton, TableSkeleton } from '../components/ui/Skeleton';
import { useActivityLog } from '../hooks/useActivityLog';
import { 
  Users, 
  Trash2, 
  Edit3, 
  Search, 
  Shield, 
  GraduationCap, 
  BookOpen, 
  X, 
  Check, 
  History, 
  Activity, 
  Clock, 
  UserPlus, 
  Fingerprint,
} from 'lucide-react';

const AdminUsersPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'activity'>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('student');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const { logActivity } = useActivityLog();

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'users') {
        const snap = await getDocs(collection(db, 'users'));
        setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as UserProfile)));
      } else {
        const q = query(collection(db, 'activity_logs'), orderBy('timestamp', 'desc'), limit(50));
        const snap = await getDocs(q);
        setActivityLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityLog)));
      }
    } finally {
      setLoading(false);
    }
  };

  const deleteUser = async (uid: string) => {
    if (!confirm('Are you sure you want to delete this user? This action is permanent.')) return;
    try {
      await deleteDoc(doc(db, 'users', uid));
      setUsers((prev) => prev.filter((u) => u.id !== uid));
      logActivity('Permanent User Deletion', { targetUid: uid });
      setMessage('✅ User permanently removed.');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  const saveEdit = async () => {
    if (!editingUser) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', editingUser.id), { role: editRole });
      setUsers((prev) => prev.map((u) => u.id === editingUser.id ? { ...u, role: editRole } : u));
      logActivity('User Role Modification', { target: editingUser.name, role: editRole });
      setEditingUser(null);
      setMessage('✅ Role updated successfully.');
      setTimeout(() => setMessage(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = users
    .filter((u) => roleFilter === 'all' || u.role === roleFilter)
    .filter(
      (u) =>
        u.name?.toLowerCase().includes(search.toLowerCase()) ||
        u.email?.toLowerCase().includes(search.toLowerCase())
    );

  const counts = {
    total: users.length,
    student: users.filter((u) => u.role === 'student').length,
    faculty: users.filter((u) => u.role === 'faculty').length,
    admin: users.filter((u) => u.role === 'admin').length,
  };

  const roleIcon = (role: UserRole) => {
    if (role === 'admin') return <Shield size={14} />;
    if (role === 'faculty') return <BookOpen size={14} />;
    return <GraduationCap size={14} />;
  };

  if (loading) {
    return (
      <Layout>
        <div className="space-y-6 animate-in">
          <div className="space-y-2">
            <Skeleton className="w-64 h-8" />
            <Skeleton className="w-48 h-4" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <TableSkeleton rows={10} />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6 animate-in">
        {/* Header & Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="section-title">Administration</h1>
            <p className="section-subtitle">Manage system users and monitor activity</p>
          </div>
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
            <button 
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'users' ? 'bg-primary-500 text-white shadow-glow' : 'text-white/40 hover:text-white'
              }`}
            >
              <Users size={16} /> Manage Users
            </button>
            <button 
              onClick={() => setActiveTab('activity')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'activity' ? 'bg-primary-500 text-white shadow-glow' : 'text-white/40 hover:text-white'
              }`}
            >
              <History size={16} /> Activity Log
            </button>
          </div>
        </div>

        {message && (
          <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-sm animate-fade-in">
            {message}
          </div>
        )}

        {activeTab === 'users' ? (
          <>
            {/* Count Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Users', value: counts.total, icon: <Users size={18} />, badge: 'text-primary-400' },
                { label: 'Students', value: counts.student, icon: <GraduationCap size={18} />, badge: 'text-sky-400' },
                { label: 'Faculty', value: counts.faculty, icon: <BookOpen size={18} />, badge: 'text-violet-400' },
                { label: 'Admins', value: counts.admin, icon: <Shield size={18} />, badge: 'text-amber-400' },
              ].map((item) => (
                <div key={item.label} className="glass-card p-4">
                  <div className={`mb-2 ${item.badge}`}>{item.icon}</div>
                  <p className={`text-2xl font-bold ${item.badge}`}>{item.value}</p>
                  <p className="text-white/40 text-xs mt-0.5">{item.label}</p>
                </div>
              ))}
            </div>

            {/* Filters */}
            <div className="glass-card p-2 flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
                <input
                  type="text"
                  placeholder="Search by name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="input-field pl-9 py-2.5 text-sm bg-transparent border-none focus:ring-0"
                />
              </div>
              <div className="flex gap-1">
                {(['all', 'student', 'faculty', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                      roleFilter === r
                        ? 'bg-white/10 text-white border border-white/20'
                        : 'text-white/30 hover:text-white/50'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Users Table */}
            <div className="glass-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-8 text-white/30">No users found</td>
                      </tr>
                    ) : (
                      filteredUsers.map((user) => (
                        <tr key={user.id} className="group">
                          <td>
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm overflow-hidden flex-shrink-0 shadow-glow">
                                {user.photoURL ? (
                                  <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  user.name?.charAt(0).toUpperCase() || 'U'
                                )}
                              </div>
                              <div>
                                <span className="font-bold text-white block">{user.name}</span>
                                <span className="text-white/30 text-[10px] uppercase tracking-widest">{user.id.slice(0, 8)}...</span>
                              </div>
                            </div>
                          </td>
                          <td className="text-white/50 text-sm font-medium">{user.email}</td>
                          <td>
                            <span className={`badge-${user.role} flex items-center gap-1.5 w-fit`}>
                              {roleIcon(user.role)}
                              {user.role}
                            </span>
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => { setEditingUser(user); setEditRole(user.role); }}
                                className="w-8 h-8 rounded-lg bg-white/5 text-white/40 hover:text-primary-400 hover:bg-primary-500/10 transition-all flex items-center justify-center"
                                title="Edit Role"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                onClick={() => deleteUser(user.id)}
                                className="w-8 h-8 rounded-lg bg-white/5 text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-all flex items-center justify-center"
                                title="Delete User"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          /* Activity Log Tab */
          <div className="space-y-4">
            <div className="glass-card overflow-hidden">
               <div className="p-4 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white/80 font-semibold">
                    <Activity size={18} className="text-primary-400" />
                    System Activity Stream
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-white/30">Last 50 Events</span>
               </div>
               <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>User</th>
                      <th>Action</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityLogs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-12 text-white/30 flex flex-col items-center gap-2">
                           <Clock size={32} className="opacity-10" />
                           No activity recorded yet
                        </td>
                      </tr>
                    ) : (
                      activityLogs.map((log) => (
                        <tr key={log.id} className="text-sm">
                          <td className="text-white/40 tabular-nums">
                            {log.timestamp?.toDate ? new Date(log.timestamp.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white/80">{log.userName}</span>
                              <span className={`text-[9px] uppercase font-black px-1.5 py-0.5 rounded ${
                                log.userRole === 'admin' ? 'text-amber-400 bg-amber-400/10' : 
                                log.userRole === 'faculty' ? 'text-violet-400 bg-violet-400/10' : 'text-sky-400 bg-sky-400/10'
                              }`}>{log.userRole}</span>
                            </div>
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                               <div className={`w-1.5 h-1.5 rounded-full ${
                                 log.action.toLowerCase().includes('delete') ? 'bg-red-500' : 
                                 log.action.toLowerCase().includes('add') || log.action.toLowerCase().includes('create') ? 'bg-emerald-500' : 'bg-primary-500'
                               }`} />
                               <span className="text-white/90 font-medium">{log.action}</span>
                            </div>
                          </td>
                          <td className="max-w-xs truncate text-[11px] text-white/40 font-mono italic">
                            {log.metadata ? JSON.stringify(log.metadata) : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
               </div>
            </div>
          </div>
        )}

        {/* Edit User Modal */}
        {editingUser && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-card p-6 w-full max-w-md animate-slide-up">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-white font-bold text-lg">Modify User Privileges</h3>
                <button onClick={() => setEditingUser(null)} className="text-white/40 hover:text-white">
                  <X size={20} />
                </button>
              </div>
              <div className="space-y-4">
                <div className="p-4 bg-white/5 rounded-2xl border border-white/5 flex items-center gap-4">
                  <Fingerprint size={32} className="text-primary-500/30" />
                  <div>
                    <p className="text-white font-bold">{editingUser.name}</p>
                    <p className="text-white/30 text-xs">{editingUser.email}</p>
                  </div>
                </div>
                <div>
                  <label className="text-white/40 text-[10px] uppercase font-bold tracking-widest mb-2 block">System Role</label>
                  <select value={editRole} onChange={(e) => setEditRole(e.target.value as UserRole)} className="input-field">
                    <option value="student">Student — Attendance & Schedule only</option>
                    <option value="faculty">Faculty — Manage Classes & Attendance</option>
                    <option value="admin">Admin — Full System Control</option>
                  </select>
                </div>
                <div className="flex gap-3 pt-4">
                  <button onClick={() => setEditingUser(null)} className="btn-secondary flex-1">Abandon</button>
                  <button onClick={saveEdit} disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
                    {saving ? 'Updating...' : 'Apply Changes'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default AdminUsersPage;
