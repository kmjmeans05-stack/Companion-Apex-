import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, logOut as firebaseLogOut } from './firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';

interface User {
  id: string | number;
  username: string;
  email?: string;
  photoURL?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  firebaseKey: string | null;
  billingKey: string | null;
  activeKey: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  setFirebaseKey: (key: string | null) => void;
  setBillingKey: (key: string | null) => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [firebaseKey, setFirebaseKey] = useState<string | null>(null);
  const [billingKey, setBillingKey] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        const appUser: User = {
          id: firebaseUser.uid,
          username: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
          email: firebaseUser.email || undefined,
          photoURL: firebaseUser.photoURL || undefined
        };
        setUser(appUser);
        setToken(token);
        localStorage.setItem('apex_token', token);
        localStorage.setItem('apex_user', JSON.stringify(appUser));
      } else {
        // Fallback to existing local logic if not signed in with Firebase
        const storedToken = localStorage.getItem('apex_token');
        const storedUser = localStorage.getItem('apex_user');
        
        if (storedToken && storedUser) {
          setToken(storedToken);
          try {
            setUser(JSON.parse(storedUser));
          } catch (e) {
            console.error("Failed to parse apex_user:", e);
            localStorage.removeItem('apex_token');
            localStorage.removeItem('apex_user');
            setToken(null);
            setUser(null);
          }
        } else {
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    });

    const storedFirebaseKey = localStorage.getItem('apex_firebase_key');
    const storedBillingKey = localStorage.getItem('apex_billing_key');

    if (storedFirebaseKey) setFirebaseKey(storedFirebaseKey);
    if (storedBillingKey) setBillingKey(storedBillingKey);

    return () => unsubscribe();
  }, []);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('apex_token', newToken);
    localStorage.setItem('apex_user', JSON.stringify(newUser));
  };

  const logout = async () => {
    try {
      await firebaseLogOut();
    } catch (e) {
      console.error(e);
    }
    setToken(null);
    setUser(null);
    localStorage.removeItem('apex_token');
    localStorage.removeItem('apex_user');
  };

  const updateFirebaseKey = (key: string | null) => {
    setFirebaseKey(key);
    if (key) localStorage.setItem('apex_firebase_key', key);
    else localStorage.removeItem('apex_firebase_key');
  };

  const updateBillingKey = (key: string | null) => {
    setBillingKey(key);
    if (key) localStorage.setItem('apex_billing_key', key);
    else localStorage.removeItem('apex_billing_key');
  };

  // Prioritize the Google Cloud billing-linked API key if active.
  const activeKey = billingKey || firebaseKey || null;

  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      firebaseKey, 
      billingKey,
      activeKey,
      login, 
      logout,
      setFirebaseKey: updateFirebaseKey,
      setBillingKey: updateBillingKey,
      isLoading
    }}>
      {!isLoading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
