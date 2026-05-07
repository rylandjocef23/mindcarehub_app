import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { User, Settings, Bell, Shield, HelpCircle, LogOut, ChevronRight, Lock, Trash2, Camera, FileText, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { projectId } from '/utils/supabase/info';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog';
import { Switch } from '../components/ui/switch';
import { getAuth, deleteUser } from 'firebase/auth';
import { doc, updateDoc, getFirestore, getDoc, deleteDoc } from 'firebase/firestore';
import { messaging, getToken } from '../../../firebase.js';
import { motion } from 'framer-motion';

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

export function Profile() {
  const { user, accessToken, signOut, updateUserProfile } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ streak: 0, avgScore: 0, totalCheckIns: 0 });
  const [loading, setLoading] = useState(true);
  const [activeDialog, setActiveDialog] = useState<string | null>(null);
  const [connectedDevice, setConnectedDevice] = useState<string | null>(() => localStorage.getItem('connected_device'));
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark' || 
        (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });

  const [is2FAEnabled, setIs2FAEnabled] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('mindcare_2fa_enabled') !== 'false';
    }
    return true;
  });
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('mindcare_google_fit_autosync') === 'true';
    }
    return false;
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'granted');

  const [uploadingPic, setUploadingPic] = useState(false);
  const [uploadingId, setUploadingId] = useState(false);
  const [localPicUrl, setLocalPicUrl] = useState<string | null>(null);
  const profilePicInputRef = useRef<HTMLInputElement>(null);
  const govIdInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem('mindcare_2fa_enabled', is2FAEnabled.toString());
  }, [is2FAEnabled]);

  useEffect(() => {
    localStorage.setItem('mindcare_google_fit_autosync', isAutoSyncEnabled.toString());
  }, [isAutoSyncEnabled]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (accessToken) {
      fetchProfile();
    }
  }, [accessToken]);

  const fetchProfile = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/profile`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`
          }
        }
      );

      const localWellness = parseFloat(localStorage.getItem('mindcare_today_wellness') || '0');
      const hasCheckedIn = localWellness > 0;

      if (response.ok) {
        const data = await response.json();
        const baseStreak = data.stats?.streak || 0;
        const baseAvg = data.stats?.avgScore || 0;
        const baseCheckIns = data.stats?.totalCheckIns || 0;
        
        setStats({
          streak: hasCheckedIn ? baseStreak + 1 : baseStreak,
          avgScore: parseFloat((hasCheckedIn ? ((baseAvg * baseCheckIns) + localWellness) / (baseCheckIns + 1) : baseAvg).toFixed(1)),
          totalCheckIns: hasCheckedIn ? baseCheckIns + 1 : baseCheckIns
        });
      } else {
        throw new Error('API Response not ok');
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      // Fallback to sync with local accurate Activity fallback data
      const localWellness = parseFloat(localStorage.getItem('mindcare_today_wellness') || '0');
      const fallbackStreak = parseInt(localStorage.getItem('mindcare_streak') || '0', 10);
      const fallbackTotal = parseInt(localStorage.getItem('mindcare_total_checkins') || '0', 10);
      
      setStats({
        streak: fallbackStreak,
        avgScore: fallbackTotal > 0 && localWellness > 0 ? localWellness : 0,
        totalCheckIns: fallbackTotal
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success('Signed out successfully');
    } catch (error) {
      toast.error('Failed to sign out');
    }
  };

  const handlePushToggle = async (checked: boolean) => {
    if (!checked) {
      toast.info("To disable notifications, please revoke permission in your browser settings.");
      setPushEnabled(false);
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setPushEnabled(true);
        toast.success("Push notifications enabled!");
        
        if (messaging && user?.id) {
          // NOTE: Web Push certificates (VAPID Key) may be required from the Firebase Console 
          // Example: const token = await getToken(messaging, { vapidKey: "YOUR_WEB_PUSH_KEY" });
          const token = await getToken(messaging);
          console.log("Device Push Token:", token);
          
          const db = getFirestore();
          await updateDoc(doc(db, 'users', user.id), {
            fcmToken: token
          });
        }
      } else {
        setPushEnabled(false);
        toast.error("Permission denied for notifications.");
      }
    } catch (error) {
      console.error('Push setup error:', error);
      toast.error("Failed to enable notifications.");
      setPushEnabled(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      const auth = getAuth();
      const currentUser = auth.currentUser;

      if (accessToken) {
        // Attempt to clean up user data on the backend if endpoint exists
        await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/profile`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        }).catch(() => {});
      }
      
      if (currentUser) {
        const db = getFirestore();
        try {
          // Free up the claimed username so someone else can use it later
          const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
          if (userDoc.exists() && userDoc.data().name) {
            const usernameKey = userDoc.data().name.trim().toLowerCase();
            await deleteDoc(doc(db, 'usernames', usernameKey));
          }
          // Also delete their main user document to keep the database clean
          await deleteDoc(doc(db, 'users', currentUser.uid));
        } catch (e) {
          console.error("Database cleanup error:", e);
        }

        await deleteUser(currentUser);
      }

      await signOut();
      toast.success('Account permanently deleted');
    } catch (error) {
      const err = error as any;
      if (err?.code === 'auth/requires-recent-login') {
        toast.error('For security, please sign out and sign back in before deleting your account.');
      } else {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        toast.error(errorMessage || 'Failed to delete account');
      }
    }
  };

  const handleProfilePicChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    
    // Optimistic UI update: Instantly show the selected image locally
    const objectUrl = URL.createObjectURL(file);
    setLocalPicUrl(objectUrl);
    setUploadingPic(true);
    
    const uploadTask = async () => {
      try {
        const compressedFile = file.type.startsWith('image/') 
          ? await compressImage(file, 256, 0.5) // Super aggressive compression for instant uploads
          : file;
        
        // Convert the compressed image into a Base64 text string
        const base64String = await blobToBase64(compressedFile);
        
        const db = getFirestore();
        await updateDoc(doc(db, 'users', user.id), { photoURL: base64String });
        updateUserProfile({ photoURL: base64String });
        setLocalPicUrl(null); // Clear local preview, use global context
      } catch (error) {
        setLocalPicUrl(null); // Revert preview on failure
        throw error;
      } finally {
        setUploadingPic(false);
        if (profilePicInputRef.current) profilePicInputRef.current.value = '';
      }
    };

    toast.promise(uploadTask(), {
      loading: 'Uploading new profile picture...',
      success: 'Profile picture updated successfully!',
      error: 'Failed to upload picture'
    });
  };

  const handleRemoveProfilePic = async () => {
    if (!user) return;
    setUploadingPic(true);
    try {
      const db = getFirestore();
      await updateDoc(doc(db, 'users', user.id), { photoURL: null });
      updateUserProfile({ photoURL: null });
      setLocalPicUrl(null);
      toast.success('Profile picture removed!');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(errorMessage || 'Failed to remove picture');
    } finally {
      setUploadingPic(false);
    }
  };

  const handleGovIdChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingId(true);

    const uploadTask = async () => {
      try {
        const compressedFile = file.type.startsWith('image/') 
          ? await compressImage(file, 800, 0.6) // Compress ID down significantly
          : file;
          
        // Convert the compressed image/pdf into a Base64 text string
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
      success: 'Government ID uploaded successfully!',
      error: 'Failed to upload ID'
    });
  };

  const handleRemoveGovId = async () => {
    if (!user) return;
    setUploadingId(true);
    try {
      const db = getFirestore();
      await updateDoc(doc(db, 'users', user.id), { govIdUrl: null });
      updateUserProfile({ govIdUrl: null });
      setActiveDialog(null);
      toast.success('Government ID removed successfully!');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(errorMessage || 'Failed to remove ID');
    } finally {
      setUploadingId(false);
    }
  };

  const menuItems = [
    { icon: Settings, label: 'Settings', description: 'App preferences', dialog: 'settings' },
    { icon: Bell, label: 'Notifications', description: 'Manage alerts', dialog: 'notifications' },
    { icon: Shield, label: 'Privacy', description: 'Data & security', dialog: 'privacy' },
    { icon: HelpCircle, label: 'Help & Support', description: 'Get assistance', dialog: 'help' },
  ];

  return (
    <>
      <div className="min-h-screen pb-24 md:pb-8 px-4 pt-6 max-w-5xl mx-auto">
        {/* Header */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="mb-6">
          <h1 className="text-2xl mb-2">Profile</h1>
          <p className="text-sm text-muted-foreground">Manage your account</p>
        </motion.div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left Column */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-6 self-start w-full">
            {/* User Info */}
            <div className="bg-card rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-4 mb-4">
                <div className="relative w-max">
                {localPicUrl || user?.photoURL ? (
                    <img 
                      src={localPicUrl || user?.photoURL || ''} 
                      alt="Profile" 
                      className={`w-20 h-20 rounded-full object-cover transition-opacity ${uploadingPic ? 'opacity-50' : ''}`}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className={`w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center transition-opacity ${uploadingPic ? 'opacity-50' : ''}`}>
                      <User className="w-10 h-10 text-primary" />
                    </div>
                  )}
                  <button 
                    onClick={() => profilePicInputRef.current?.click()}
                    disabled={uploadingPic}
                    className="absolute bottom-0 right-0 bg-primary text-primary-foreground p-1.5 rounded-full shadow-md hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100"
                    title="Upload Profile Picture"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  {(localPicUrl || user?.photoURL) && (
                    <button 
                      onClick={handleRemoveProfilePic}
                      disabled={uploadingPic}
                      className="absolute top-0 right-0 bg-destructive text-destructive-foreground p-1 rounded-full shadow-md hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100"
                      title="Remove Profile Picture"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                  <input 
                    type="file" 
                    ref={profilePicInputRef} 
                    onChange={handleProfilePicChange} 
                    accept="image/*" 
                    className="hidden" 
                  />
                  <input 
                    type="file" 
                    ref={govIdInputRef} 
                    onChange={handleGovIdChange} 
                    accept="image/*,.pdf" 
                    className="hidden" 
                  />
                </div>
                <div className="flex-1">
                  <h2 className="text-xl mb-1">{user?.name && user.name !== user.email && !user.name.includes('@') ? user.name : 'Welcome Back'}</h2>
                  <p className="text-sm text-muted-foreground">{user?.email}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
                <div className="text-center">
                  <div className="text-2xl font-light mb-1">
                    {loading ? '...' : stats.streak}
                  </div>
                  <p className="text-xs text-muted-foreground">Day Streak</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-light mb-1">
                    {loading ? '...' : stats.avgScore}
                  </div>
                  <p className="text-xs text-muted-foreground">Avg Score</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-light mb-1">
                    {loading ? '...' : stats.totalCheckIns}
                  </div>
                  <p className="text-xs text-muted-foreground">Check-ins</p>
                </div>
              </div>
            </div>

            {/* Actions Group */}
            <div className="flex flex-col gap-3">
              {/* Admin Panel Button (Hidden for non-admins) */}
              {user?.isAdmin && (
                <motion.button 
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => navigate('/admin')}
                  className="w-full bg-primary/10 text-primary border border-primary/20 rounded-2xl p-4 flex items-center justify-center gap-2 hover:bg-primary/20 transition-colors font-medium"
                >
                  <Lock className="w-5 h-5" />
                  <span>Admin Panel</span>
                </motion.button>
              )}

              {/* Upload Government ID Button */}
              {user?.isAdmin && (
                <motion.button 
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    if (user?.govIdUrl) {
                      setActiveDialog('govid');
                    } else {
                      govIdInputRef.current?.click();
                    }
                  }}
                  disabled={uploadingId}
                  className="w-full bg-blue-500/10 text-blue-500 dark:bg-blue-400/10 dark:text-blue-400 rounded-2xl p-4 flex items-center justify-center gap-2 hover:bg-blue-500/20 dark:hover:bg-blue-400/20 transition-colors font-medium disabled:opacity-50"
                >
                  <FileText className="w-5 h-5" />
                  <span>{uploadingId ? 'Uploading...' : (user?.govIdUrl ? 'View your ID' : 'Upload Government ID')}</span>
                </motion.button>
              )}

              {/* Logout Button */}
              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleSignOut}
            className="w-full bg-muted/50 text-foreground rounded-2xl p-4 flex items-center justify-center gap-2 hover:bg-muted transition-colors font-medium"
              >
                <LogOut className="w-5 h-5" />
                <span>Sign Out</span>
              </motion.button>

          {/* Delete Account Button */}
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full bg-destructive/10 dark:bg-red-500/10 text-destructive dark:text-red-400 rounded-2xl p-4 flex items-center justify-center gap-2 hover:bg-destructive/20 dark:hover:bg-red-500/20 transition-colors font-medium"
          >
            <Trash2 className="w-5 h-5" />
            <span>Delete Account</span>
          </motion.button>
            </div>
          </motion.div>

          {/* Right Column */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="lg:col-span-7 flex flex-col gap-6">
            {/* Smartwatch Info */}
            <div className="bg-card rounded-3xl p-6 shadow-sm">
              <h3 className="mb-3">Connected Device</h3>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{connectedDevice ? connectedDevice : 'No connected devices found'}</p>
                  <p className="text-sm text-muted-foreground">
                    {connectedDevice ? 'Connected and syncing' : 'Auto-detecting devices...'}
                  </p>
                </div>
                <div className={`w-3 h-3 rounded-full ${connectedDevice ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
              </div>
            </div>

            {/* Menu Items */}
            <div className="bg-card rounded-3xl shadow-sm overflow-hidden">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={() => setActiveDialog(item.dialog)}
                    className="w-full flex items-center gap-4 p-4 hover:bg-muted/50 transition-colors border-b border-border last:border-0"
                  >
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 text-left">
                      <div className="font-medium">{item.label}</div>
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Settings Dialog */}
      <Dialog open={activeDialog === 'settings'} onOpenChange={() => setActiveDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
            <DialogDescription>Customize your app preferences</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Dark Mode</p>
                <p className="text-sm text-muted-foreground">Toggle dark theme</p>
              </div>
              <Switch checked={isDarkMode} onCheckedChange={setIsDarkMode} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Auto-sync</p>
                <p className="text-sm text-muted-foreground">Sync Google Fit data automatically</p>
              </div>
              <Switch checked={isAutoSyncEnabled} onCheckedChange={setIsAutoSyncEnabled} />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Notifications Dialog */}
      <Dialog open={activeDialog === 'notifications'} onOpenChange={() => setActiveDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Notifications</DialogTitle>
            <DialogDescription>Manage your notification preferences</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Daily Assess Reminders</p>
                <p className="text-sm text-muted-foreground">Check-in by taking the assessment test</p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Heart Rate Alerts</p>
                <p className="text-sm text-muted-foreground">Get notified by checking in with your heart rate</p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Push Notifications</p>
                <p className="text-sm text-muted-foreground">Receive alerts on this device</p>
              </div>
              <Switch checked={pushEnabled} onCheckedChange={handlePushToggle} />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Privacy Dialog */}
      <Dialog open={activeDialog === 'privacy'} onOpenChange={() => setActiveDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Privacy & Security</DialogTitle>
            <DialogDescription>Your data privacy settings</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <p className="font-medium mb-2">Data Storage</p>
              <p className="text-sm text-muted-foreground mb-3">
                Your health data is securely stored and encrypted. Only you have access to your information.
              </p>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Share Analytics</p>
                <p className="text-sm text-muted-foreground">Help improve the app</p>
              </div>
              <Switch />
            </div>
            <div className="pt-2">
              <button className="text-sm text-primary hover:underline">
                View Privacy Policy
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Help & Support Dialog */}
      <Dialog open={activeDialog === 'help'} onOpenChange={() => setActiveDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Help & Support</DialogTitle>
            <DialogDescription>Get help when you need it</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <p className="font-medium mb-2">📚 Resources</p>
              <div className="space-y-2">
                <button className="w-full text-left p-3 rounded-lg hover:bg-muted/50 transition-colors">
                  <p className="font-medium text-sm">Getting Started Guide</p>
                  <p className="text-xs text-muted-foreground">Learn how to use MindCare</p>
                </button>
                <button className="w-full text-left p-3 rounded-lg hover:bg-muted/50 transition-colors">
                  <p className="font-medium text-sm">FAQ</p>
                  <p className="text-xs text-muted-foreground">Frequently asked questions</p>
                </button>
              </div>
            </div>
            <div>
              <p className="font-medium mb-2">💬 Contact Me</p>
              <button className="w-full text-left p-3 rounded-lg hover:bg-muted/50 transition-colors">
                <p className="font-medium text-sm">Email Support</p>
                <p className="text-xs text-muted-foreground">202411435@gordoncollege.edu.ph</p>
              </button>
            </div>
            <div className="pt-2 text-center">
              <p className="text-xs text-muted-foreground">Version 1.0.0</p>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-border mt-4">
              <div>
                <p className="font-medium flex items-center gap-2">
                  <Shield className="w-4 h-4 text-primary" />
                  2-Step Verification
                </p>
                <p className="text-sm text-muted-foreground">Require OTP on login</p>
              </div>
              <Switch 
                checked={is2FAEnabled} 
                onCheckedChange={(checked) => {
                  setIs2FAEnabled(checked);
                  toast.success(checked ? '2-Step Verification enabled' : '2-Step Verification disabled');
                }} 
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

  {/* Delete Account Confirmation Dialog */}
  <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle className="text-destructive dark:text-red-400">Delete Account</DialogTitle>
        <DialogDescription>
          Are you absolutely sure you want to delete your account? This action cannot be undone. All your wellness data, chat history, and settings will be permanently removed.
        </DialogDescription>
      </DialogHeader>
      <div className="flex gap-3 pt-4">
        <button
          onClick={() => setShowDeleteConfirm(false)}
          className="flex-1 py-3 rounded-xl bg-muted hover:bg-muted/80 transition-colors font-medium"
        >
          Cancel
        </button>
        <button
          onClick={handleDeleteAccount}
          className="flex-1 py-3 rounded-xl bg-destructive text-destructive-foreground hover:opacity-90 transition-opacity font-medium"
        >
          Yes, Delete My Account
        </button>
      </div>
    </DialogContent>
  </Dialog>

  {/* Government ID Viewer Dialog */}
  <Dialog open={activeDialog === 'govid'} onOpenChange={() => setActiveDialog(null)}>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>Government ID</DialogTitle>
        <DialogDescription>View or update your verified identity document</DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-4 text-center">
        {user?.govIdUrl && (
          <div className="flex items-center justify-center p-4 bg-muted/30 rounded-xl mb-4 max-h-[40vh] overflow-hidden">
            {user.govIdUrl.startsWith('data:application/pdf') ? (
              <iframe src={user.govIdUrl || undefined} className="w-full h-[30vh] rounded-lg border border-border" title="PDF Viewer" />
            ) : (
              <img src={user.govIdUrl || undefined} alt="Government ID" className="max-w-full max-h-[30vh] object-contain rounded-lg shadow-sm" />
            )}
          </div>
        )}
        <div className="flex gap-3">
          <button
            onClick={() => {
              setActiveDialog(null);
              govIdInputRef.current?.click();
            }}
            className="flex-1 py-3 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors font-medium flex items-center justify-center gap-2"
          >
            <FileText className="w-4 h-4" />
            Change ID
          </button>
          <button
            onClick={handleRemoveGovId}
            disabled={uploadingId}
            className="flex-1 py-3 rounded-xl bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            Remove ID
          </button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
    </>
  );
}