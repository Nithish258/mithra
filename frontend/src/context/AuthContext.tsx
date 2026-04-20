import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  currentUser: any | null;
  userProfile: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, role: UserRole) => Promise<void>;
  loginWithGoogle: (role?: UserRole) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Helper for Mock Mode
  const getMockUsers = () => JSON.parse(localStorage.getItem('mock_users') || '[]');
  const saveMockUser = (user: UserProfile) => {
    const users = getMockUsers();
    localStorage.setItem('mock_users', JSON.stringify([...users, user]));
  };

  const fetchUserProfile = async (uid: string) => {
    if (!isFirebaseConfigured) {
      const users = getMockUsers();
      const mockUser = users.find((u: any) => u.id === uid);
      if (mockUser) setUserProfile(mockUser);
      return;
    }

    try {
      const docRef = doc(db, 'users', uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setUserProfile({
          id: uid,
          name: data.name,
          email: data.email,
          role: data.role,
          photoURL: data.photoURL,
          department: data.department,
          rollNumber: data.rollNumber,
          employeeId: data.employeeId,
          createdAt: data.createdAt?.toDate() || new Date(),
        });
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
    }
  };

  useEffect(() => {
    if (!isFirebaseConfigured) {
      const savedUser = localStorage.getItem('mock_current_user');
      if (savedUser) {
        const user = JSON.parse(savedUser);
        setCurrentUser(user);
        fetchUserProfile(user.id);
      }
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        await fetchUserProfile(user.uid);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const login = async (email: string, password: string) => {
    if (!isFirebaseConfigured) {
      const users = getMockUsers();
      const user = users.find((u: any) => u.email === email);
      if (!user) throw new Error('User not found');
      // In a real app we'd check password, here we just login for demo
      setCurrentUser(user);
      setUserProfile(user);
      localStorage.setItem('mock_current_user', JSON.stringify(user));
      return;
    }

    const { user } = await signInWithEmailAndPassword(auth, email, password);
    await fetchUserProfile(user.uid);
  };

  const register = async (email: string, password: string, name: string, role: UserRole) => {
    if (!isFirebaseConfigured) {
      const newUser: UserProfile = {
        id: Math.random().toString(36).substr(2, 9),
        name,
        email,
        role,
        createdAt: new Date(),
      };
      saveMockUser(newUser);
      setCurrentUser(newUser);
      setUserProfile(newUser);
      localStorage.setItem('mock_current_user', JSON.stringify(newUser));
      return;
    }

    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(user, { displayName: name });
    
    // Create doc
    const userRef = doc(db, 'users', user.uid);
    await setDoc(userRef, {
      name,
      email,
      role,
      photoURL: '',
      createdAt: serverTimestamp(),
    });
    await fetchUserProfile(user.uid);
  };

  const loginWithGoogle = async (role: UserRole = 'student') => {
    if (!isFirebaseConfigured) {
      await register('demo@example.com', 'password', 'Demo User', role);
      return;
    }

    const { user } = await signInWithPopup(auth, googleProvider);
    
    const userRef = doc(db, 'users', user.uid);
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        name: user.displayName || 'User',
        email: user.email || '',
        role,
        photoURL: user.photoURL || '',
        createdAt: serverTimestamp(),
      });
    }
    await fetchUserProfile(user.uid);
  };

  const logout = async () => {
    if (!isFirebaseConfigured) {
      setCurrentUser(null);
      setUserProfile(null);
      localStorage.removeItem('mock_current_user');
      return;
    }
    await signOut(auth);
    setUserProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{ currentUser, userProfile, loading, login, register, loginWithGoogle, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};
