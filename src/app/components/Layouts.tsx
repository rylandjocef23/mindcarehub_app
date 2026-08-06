import React, { useState, useRef, useEffect } from 'react';
import { Navigate } from 'react-router';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import { useAuth } from '../context/AuthContext';
import { Shield, LogOut, X, FileText, Check } from 'lucide-react';
import { getFirestore, doc, updateDoc } from 'firebase/firestore';
import { toast } from 'sonner';

// Utility function to compress images before upload
const compressImage = (file: File, maxWidth: number, quality: number): Promise<Blob | File> => {
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxWidth) {
          width = Math.round((width * maxWidth) / height);
          height = maxWidth;
        }
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
};

// Utility function to convert a Blob/File to a Base64 string
const blobToBase64 = (blob: Blob | File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut, updateUserProfile } = useAuth();
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const [uploadingId, setUploadingId] = useState(false);
  const govIdInputRef = useRef<HTMLInputElement>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
       window.removeEventListener('online', handleOnline);
       window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleGovIdChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingId(true);

    const uploadTask = async () => {
      try {
        const compressedFile = file.type.startsWith('image/') 
          ? await compressImage(file, 800, 0.6) 
          : file;
          
        const base64String = await blobToBase64(compressedFile);
        
        const db = getFirestore();
        await updateDoc(doc(db, 'users', user.id), { govIdUrl: base64String });
        updateUserProfile({ govIdUrl: base64String });
      } finally {
        setUploadingId(false);
        if (govIdInputRef.current) govIdInputRef.current.value = '';
      }
    };

    toast.promise(uploadTask(), {
      loading: 'Uploading Government ID...',
      success: 'Government ID uploaded successfully! The admin will review it shortly.',
      error: 'Failed to upload ID'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.isPendingAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-primary/5 to-background">
        <div className="bg-card rounded-3xl p-8 shadow-lg max-w-md w-full text-center border border-border">
          <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-amber-500" />
          </div>
          <h2 className="text-xl font-medium mb-2">Pending Approval</h2>
          <p className="text-muted-foreground text-sm mb-6">
            Your administrator account request is currently under review. Please upload your Government ID to verify your identity.
          </p>
          
          <div className="space-y-3">
            {user.govIdUrl ? (
              <div className="w-full bg-green-500/10 text-green-600 dark:bg-green-400/10 dark:text-green-400 py-3 px-6 rounded-xl flex items-center justify-center gap-2 font-medium">
                <Check className="w-5 h-5" />
                ID Submitted for Review
              </div>
            ) : (
              <button 
                onClick={() => govIdInputRef.current?.click()}
                disabled={uploadingId}
                className="w-full bg-blue-500/10 text-blue-500 dark:bg-blue-400/10 dark:text-blue-400 py-3 px-6 rounded-xl hover:bg-blue-500/20 dark:hover:bg-blue-400/20 transition-colors flex items-center justify-center gap-2 font-medium disabled:opacity-50"
              >
                <FileText className="w-5 h-5" />
                {uploadingId ? 'Uploading...' : 'Upload Government ID'}
              </button>
            )}
            <button
              onClick={() => signOut()}
              className="w-full bg-primary/10 text-primary py-3 px-6 rounded-xl hover:bg-primary/20 transition-colors flex items-center justify-center gap-2 font-medium"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </div>
          
          <input 
            type="file" 
            ref={govIdInputRef} 
            onChange={handleGovIdChange} 
            accept="image/*,.pdf" 
            className="hidden" 
          />
        </div>
      </div>
    );
  }

  if (user.isRejected) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-primary/5 to-background">
        <div className="bg-card rounded-3xl p-8 shadow-lg max-w-md w-full text-center border border-border">
          <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-destructive" />
          </div>
          <h2 className="text-xl font-medium mb-2">Access Denied</h2>
          <p className="text-muted-foreground text-sm mb-6">
            Your account request has been rejected, or your access has been revoked. You do not have permission to access the system.
          </p>
          <button
            onClick={() => signOut()}
            className="w-full bg-primary/10 text-primary py-3 px-6 rounded-xl hover:bg-primary/20 transition-colors flex items-center justify-center gap-2 font-medium"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {isOffline && (
        <div className="bg-destructive text-destructive-foreground text-center py-2 text-xs font-medium z-[100] w-full shadow-sm px-4">
          ⚠️ You are currently offline. AI Chat, Google Fit sync, and cloud saves require an internet connection.
        </div>
      )}
      <Sidebar isExpanded={isSidebarExpanded} onToggle={() => setIsSidebarExpanded(!isSidebarExpanded)} />
      <main className={`min-h-screen transition-all duration-300 ${isSidebarExpanded ? 'md:ml-64' : 'md:ml-20'}`}>
        {children}
      </main>
      <div className="md:hidden">
        <BottomNav />
      </div>
    </div>
  );
}

export function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
       window.removeEventListener('online', handleOnline);
       window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <>
      {isOffline && (
        <div className="bg-destructive text-destructive-foreground text-center py-2 text-xs font-medium z-[100] fixed top-0 w-full shadow-sm px-4">
          ⚠️ You are offline. An internet connection is required to authenticate.
        </div>
      )}
      {children}
    </>
  );
}