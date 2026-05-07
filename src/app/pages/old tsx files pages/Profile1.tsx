import { useState, useEffect } from 'react';
import { User, Settings, Bell, Shield, HelpCircle, LogOut, ChevronRight, Lock, Trash2, Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { projectId } from '/utils/supabase/info';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog';
import { Switch } from '../components/ui/switch';
import { getAuth, deleteUser, updateProfile } from 'firebase/auth';

export function Profile() {
  const { user, accessToken, signOut } = useAuth();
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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const isGoogleAuth = user?.providerData?.some((p: any) => p.providerId === 'google.com');

  // Check local storage for custom prototype avatars
  const customAvatar = user ? localStorage.getItem(`mindcare_custom_avatar_${user.uid}`) : null;
  const displayAvatar = customAvatar || user?.photoURL;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    toast.loading('Processing image...');

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        toast.dismiss(); // Clear the loading toast
        // Resize the image to keep the Base64 string small for Firebase Auth
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 256;
        const MAX_HEIGHT = 256;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

        if (user?.uid) {
          localStorage.setItem(`mindcare_custom_avatar_${user.uid}`, dataUrl);
          toast.success('Profile picture updated! Reloading to apply changes...');
          setTimeout(() => window.location.reload(), 500);
        }
      };
      img.onerror = () => {
        toast.dismiss();
        toast.error('Failed to process image. Please try another one.');
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = () => toast.error('Error reading file.');
    reader.readAsDataURL(file);

    // Reset input value to allow selecting the exact same file again later
    e.target.value = '';
  };

  useEffect(() => {
    localStorage.setItem('mindcare_2fa_enabled', is2FAEnabled.toString());
  }, [is2FAEnabled]);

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
        await deleteUser(currentUser);
      }

      localStorage.clear();
      await signOut();
      toast.success('Account permanently deleted');
    } catch (error: any) {
      if (error.code === 'auth/requires-recent-login') {
        toast.error('For security, please sign out and sign back in before deleting your account.');
      } else {
        toast.error(error.message || 'Failed to delete account');
      }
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
        <div className="mb-6">
          <h1 className="text-2xl mb-2">Profile</h1>
          <p className="text-sm text-muted-foreground">Manage your account</p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-6 self-start w-full">
            {/* User Info */}
            <div className="bg-card rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-4 mb-4">
                <div className="relative w-max">
                {displayAvatar ? (
                    <img 
                    src={displayAvatar} 
                      alt="Profile" 
                      className="w-20 h-20 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="w-10 h-10 text-primary" />
                    </div>
                  )}
                  {!isGoogleAuth && (
                    <label
                      title="Edit Profile Picture"
                      className="absolute bottom-0 right-0 p-1.5 bg-primary text-primary-foreground rounded-full shadow-md hover:scale-105 transition-transform cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={handleFileChange}
                      />
                    </label>
                  )}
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
              {user?.email === 'rylandjocef21@gmail.com' && (
                <button 
                  onClick={() => toast.info('Admin Panel coming soon!')}
                  className="w-full bg-primary/10 text-primary border border-primary/20 rounded-2xl p-4 flex items-center justify-center gap-2 hover:bg-primary/20 transition-colors font-medium"
                >
                  <Lock className="w-5 h-5" />
                  <span>Admin Panel</span>
                </button>
              )}

              {/* Logout Button */}
              <button 
                onClick={handleSignOut}
            className="w-full bg-muted/50 text-foreground rounded-2xl p-4 flex items-center justify-center gap-2 hover:bg-muted transition-colors font-medium"
              >
                <LogOut className="w-5 h-5" />
                <span>Sign Out</span>
              </button>

          {/* Delete Account Button */}
          <button 
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full bg-destructive/10 dark:bg-red-500/10 text-destructive dark:text-red-400 rounded-2xl p-4 flex items-center justify-center gap-2 hover:bg-destructive/20 dark:hover:bg-red-500/20 transition-colors font-medium"
          >
            <Trash2 className="w-5 h-5" />
            <span>Delete Account</span>
          </button>
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-7 flex flex-col gap-6">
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
          </div>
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
                <p className="text-sm text-muted-foreground">Sync data automatically</p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Sound Effects</p>
                <p className="text-sm text-muted-foreground">Play notification sounds</p>
              </div>
              <Switch />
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
                <p className="font-medium">Daily Reminders</p>
                <p className="text-sm text-muted-foreground">Mood check-in reminders</p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Heart Rate Alerts</p>
                <p className="text-sm text-muted-foreground">Unusual heart rate notifications</p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Wellness Tips</p>
                <p className="text-sm text-muted-foreground">Helpful wellness suggestions</p>
              </div>
              <Switch />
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
            <div>
          <button 
            onClick={() => {
              setActiveDialog(null);
              setShowDeleteConfirm(true);
            }}
            className="text-sm text-destructive hover:underline"
          >
                Delete My Data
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
                  <p className="text-xs text-muted-foreground">Learn how to use MindCare AI</p>
                </button>
                <button className="w-full text-left p-3 rounded-lg hover:bg-muted/50 transition-colors">
                  <p className="font-medium text-sm">FAQ</p>
                  <p className="text-xs text-muted-foreground">Frequently asked questions</p>
                </button>
              </div>
            </div>
            <div>
              <p className="font-medium mb-2">💬 Contact Us</p>
              <button className="w-full text-left p-3 rounded-lg hover:bg-muted/50 transition-colors">
                <p className="font-medium text-sm">Email Support</p>
                <p className="text-xs text-muted-foreground">support@mindcare.app</p>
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
    </>
  );
}