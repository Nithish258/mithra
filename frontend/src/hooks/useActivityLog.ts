import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

export const useActivityLog = () => {
  const { userProfile } = useAuth();

  const logActivity = async (action: string, metadata?: Record<string, any>) => {
    if (!userProfile) return;

    try {
      await addDoc(collection(db, 'activity_logs'), {
        userId: userProfile.id,
        userName: userProfile.name,
        userRole: userProfile.role,
        action,
        timestamp: serverTimestamp(),
        metadata: metadata || {},
      });
    } catch (error) {
      console.error('Error logging activity:', error);
    }
  };

  return { logActivity };
};
