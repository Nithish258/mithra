import React, { useEffect, useState } from 'react';
import { collection, query, getDocs, addDoc, serverTimestamp, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/layout/Layout';
import { Notice, UserRole } from '../types';
import { Bell, Megaphone, Trash2, Plus, X, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { Skeleton } from '../components/ui/Skeleton';
import { useActivityLog } from '../hooks/useActivityLog';

const NoticesPage: React.FC = () => {
  const { userProfile } = useAuth();
  const { logActivity } = useActivityLog();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  
  // New Notice Form
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<'info' | 'warning' | 'alert'>('info');
  const [targetRole, setTargetRole] = useState<UserRole | 'all'>('all');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchNotices();
  }, [userProfile]);

  const fetchNotices = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'notices'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Notice));
      
      // Filter by role if not admin
      if (userProfile?.role !== 'admin') {
        const filtered = data.filter(n => 
          n.targetRole === 'all' || n.targetRole === userProfile?.role
        );
        setNotices(filtered);
      } else {
        setNotices(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'notices'), {
        title,
        content,
        type,
        targetRole,
        authorId: userProfile.id,
        authorName: userProfile.name,
        authorRole: userProfile.role,
        createdAt: serverTimestamp(),
      });
      logActivity('Broadcast Notice', { title, type, audience: targetRole });
      setTitle('');
      setContent('');
      setShowAdd(false);
      fetchNotices();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const deleteNotice = async (id: string) => {
    if (!confirm('Delete this notice?')) return;
    try {
      await deleteDoc(doc(db, 'notices', id));
      logActivity('Deleted Notice', { noticeId: id });
      setNotices(prev => prev.filter(n => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'alert': return <AlertCircle size={18} className="text-red-400" />;
      case 'warning': return <AlertTriangle size={18} className="text-amber-400" />;
      default: return <Info size={18} className="text-primary-400" />;
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="space-y-6 animate-in">
          <Skeleton className="w-48 h-8" />
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6 animate-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="section-title">Notice Board</h1>
            <p className="section-subtitle">Official announcements and university updates</p>
          </div>
          {userProfile?.role === 'admin' && (
            <button 
              onClick={() => setShowAdd(true)}
              className="btn-primary flex items-center gap-2 py-2 px-4 text-sm"
            >
              <Plus size={16} /> Broadcast Notice
            </button>
          )}
        </div>

        {/* Add Notice Modal */}
        {showAdd && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-card p-6 w-full max-w-lg animate-slide-up">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2 text-primary-400">
                  <Megaphone size={20} />
                  <h3 className="text-white font-semibold text-lg">Broadcast New Notice</h3>
                </div>
                <button onClick={() => setShowAdd(false)} className="text-white/40 hover:text-white">
                  <X size={20} />
                </button>
              </div>
              
              <form onSubmit={handleAddNotice} className="space-y-4">
                <div>
                  <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">Notice Title</label>
                  <input 
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g., Semester Exam Schedule Updated"
                    required
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">Content</label>
                  <textarea 
                    value={content}
                    onChange={e => setContent(e.target.value)}
                    placeholder="Detailed announcement description..."
                    required
                    rows={4}
                    className="input-field resize-none py-3"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">Type</label>
                    <select value={type} onChange={e => setType(e.target.value as any)} className="input-field">
                      <option value="info">Info</option>
                      <option value="warning">Warning</option>
                      <option value="alert">Critical Alert</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-white/40 text-xs mb-1.5 block uppercase tracking-wider">Target Audience</label>
                    <select value={targetRole} onChange={e => setTargetRole(e.target.value as any)} className="input-field">
                      <option value="all">Everyone</option>
                      <option value="student">Students Only</option>
                      <option value="faculty">Faculty Only</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-3 mt-6">
                  <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary flex-1">Cancel</button>
                  <button type="submit" disabled={saving} className="btn-primary flex-1">
                    {saving ? 'Broadcasting...' : 'Post Notice'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Notices List */}
        <div className="grid grid-cols-1 gap-4">
          {notices.length === 0 ? (
            <div className="glass-card p-12 text-center flex flex-col items-center gap-4">
              <Bell size={48} className="text-white/10" />
              <p className="text-white/30">No active notices found</p>
            </div>
          ) : (
            notices.map(notice => (
              <div key={notice.id} className={`glass-card p-6 border-l-4 ${
                notice.type === 'alert' ? 'border-l-red-500' : 
                notice.type === 'warning' ? 'border-l-amber-500' : 'border-l-primary-500'
              } hover:bg-white/10 transition-all group`}>
                <div className="flex items-start justify-between">
                  <div className="flex gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      notice.type === 'alert' ? 'bg-red-500/10' : 
                      notice.type === 'warning' ? 'bg-amber-500/10' : 'bg-primary-500/10'
                    }`}>
                      {getIcon(notice.type)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-white font-bold text-lg">{notice.title}</h3>
                        <span className={`text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded ${
                          notice.targetRole === 'all' ? 'bg-white/10 text-white/40' : 'bg-primary-500/20 text-primary-300'
                        }`}>
                          {notice.targetRole === 'all' ? 'Everyone' : notice.targetRole}
                        </span>
                      </div>
                      <p className="text-white/60 text-sm leading-relaxed mb-4">{notice.content}</p>
                      <div className="flex items-center gap-4 text-[11px] text-white/30">
                        <span className="flex items-center gap-1.5"><Megaphone size={12} /> Posted by {notice.authorName}</span>
                        <span>•</span>
                        <span>{notice.createdAt?.toDate ? new Date(notice.createdAt.toDate()).toLocaleString() : 'Just now'}</span>
                      </div>
                    </div>
                  </div>
                  {userProfile?.role === 'admin' && (
                    <button 
                      onClick={() => deleteNotice(notice.id)}
                      className="text-white/20 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 p-2"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
};

export default NoticesPage;
