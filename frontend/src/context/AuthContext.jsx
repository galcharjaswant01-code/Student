import { createContext, useContext, useEffect, useState } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  sendPasswordResetEmail
} from 'firebase/auth';
import { auth } from '../firebase';
import { getApiBaseUrl } from '../services/config';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

const GUEST_USER = {
  uid: 'guest-visitor',
  email: 'guest@studenthub.edu',
  displayName: 'Guest Visitor',
  isGuest: true,
  emailVerified: false
};

export function AuthProvider({ children }) {
  const isGuestStored = typeof window !== 'undefined' && localStorage.getItem('is_guest_mode') === 'true';
  const [currentUser, setCurrentUser] = useState(() => (isGuestStored ? GUEST_USER : null));
  const [loading, setLoading] = useState(() => !isGuestStored);

  function signup(email, password) {
    return createUserWithEmailAndPassword(auth, email, password);
  }

  function login(email, password) {
    localStorage.removeItem('is_guest_mode');
    return signInWithEmailAndPassword(auth, email, password);
  }

  function logout() {
    localStorage.removeItem('is_guest_mode');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setCurrentUser(null);
    return signOut(auth);
  }

  async function loginWithGoogle() {
    localStorage.removeItem('is_guest_mode');
    const provider = new GoogleAuthProvider();
    try {
      return await signInWithPopup(auth, provider);
    } catch (err) {
      if (err.code === 'auth/popup-blocked' || err.code === 'auth/popup-closed-by-user') {
        console.warn('Popup blocked or closed, falling back to Google Auth Redirect...');
        return await signInWithRedirect(auth, provider);
      }
      throw err;
    }
  }

  function loginWithGoogleRedirect() {
    localStorage.removeItem('is_guest_mode');
    const provider = new GoogleAuthProvider();
    return signInWithRedirect(auth, provider);
  }

  function resetPassword(email) {
    return sendPasswordResetEmail(auth, email);
  }

  function loginAsGuest() {
    const guestUser = {
      ...GUEST_USER,
      uid: 'guest-visitor-' + Date.now(),
    };
    localStorage.setItem('is_guest_mode', 'true');
    setCurrentUser(guestUser);
    setLoading(false);
    return guestUser;
  }

  function loginAsDemoUser() {
    localStorage.removeItem('is_guest_mode');
    const demoUser = {
      uid: 'demo-student-123',
      email: 'demo@student.edu',
      displayName: 'Demo Student',
      emailVerified: true,
      isGuest: false
    };
    localStorage.setItem('access_token', 'demo-access-token');
    setCurrentUser(demoUser);
    setLoading(false);
    return demoUser;
  }

  useEffect(() => {
    let active = true;
    // Never leave the app blocked if Firebase auth initialization is slow
    const fallbackTimer = setTimeout(() => {
      if (active) setLoading(false);
    }, 1500);

    const syncWithDjangoBackend = async (user) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const idToken = await user.getIdToken();
        const apiBaseUrl = getApiBaseUrl();
        const response = await fetch(`${apiBaseUrl}/api/v1/auth/firebase-login/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: idToken }),
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = await response.json();
        if (data?.tokens) {
          localStorage.setItem('access_token', data.tokens.access);
          localStorage.setItem('refresh_token', data.tokens.refresh);
          if (active) {
            setCurrentUser({ ...user, isGuest: false, djangoData: data.user });
          }
        }
      } catch {
        // Non-blocking: backend sync failure or cold-start timeout shouldn't block UI
      } finally {
        clearTimeout(timeoutId);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      clearTimeout(fallbackTimer);
      if (!active) return;

      if (user) {
        localStorage.removeItem('is_guest_mode');
        setCurrentUser({ ...user, isGuest: false });
        setLoading(false);
        syncWithDjangoBackend(user);
      } else {
        const isGuestMode = localStorage.getItem('is_guest_mode') === 'true';
        if (isGuestMode) {
          setCurrentUser(GUEST_USER);
        } else {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          setCurrentUser(null);
        }
        setLoading(false);
      }
    });

    return () => {
      active = false;
      clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  const value = {
    currentUser,
    loading,
    isGuest: !!currentUser?.isGuest,
    login,
    signup,
    logout,
    loginWithGoogle,
    loginWithGoogleRedirect,
    loginAsGuest,
    loginAsDemoUser,
    resetPassword
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

