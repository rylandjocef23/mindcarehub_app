import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Shield, Check, X, ArrowLeft, User, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';
import { getFirestore, collection, doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';

interface PendingUser {
  id: string;
  name: string;
  email: string;
  requestDate: string;
  govIdUrl?: string;
}

export function AdminPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pendingAdmins, setPendingAdmins] = useState<PendingUser[]>([]);
  const [approvedAdmins, setApprovedAdmins] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingId, setViewingId] = useState<string | null>(null);

  useEffect(() => {
    // Security check: Allow all admins, but restrict actions to Super Admin below
    if (!user?.isAdmin) {
      toast.error('Unauthorized access');
      navigate('/');
      return;
    }

    const db = getFirestore();
    // Fetching all users and filtering locally to bypass any index or cache issues
    const usersRef = collection(db, 'users');
    
    setLoading(true);
    const unsubscribe = onSnapshot(usersRef, (snapshot) => {
      console.log(`Admin Panel fetched ${snapshot.docs.length} TOTAL users from Firestore.`);
      
      const users = snapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name || 'Unknown',
        email: doc.data().email || '',
        role: doc.data().role,
        requestDate: doc.data().requestDate || new Date().toLocaleDateString(),
        govIdUrl: doc.data().govIdUrl
      }));
      
      const pending = users.filter(u => u.role === 'pending_admin');
      const approved = users.filter(u => u.role === 'admin' || u.email === 'rylandjocef21@gmail.com');
      
      if (!approved.some(u => u.email === 'rylandjocef21@gmail.com')) {
        approved.unshift({
          id: 'system-owner-default',
          name: 'Ryland',
          email: 'rylandjocef21@gmail.com',
          requestDate: 'System Default'
        });
      }
      console.log(`Found ${pending.length} pending_admin users.`);
      
      setPendingAdmins(pending);
      setApprovedAdmins(approved);
      setLoading(false);
    }, (error) => {
      console.error('Admin Fetch Error:', error);
      if (error.code === 'permission-denied') {
        toast.error("Database Error: Permission denied. Update Firestore Rules.");
      } else {
        toast.error('Failed to read database: ' + error.message);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, navigate]);

  const handleApprove = async (adminId: string) => {
    try {
      const db = getFirestore();
      await updateDoc(doc(db, 'users', adminId), { role: 'admin' });
      
      toast.success('Administrator approved successfully!');
      setPendingAdmins(prev => prev.filter(a => a.id !== adminId));
    } catch (error) {
      toast.error('Failed to approve administrator');
    }
  };

  const handleReject = async (adminId: string) => {
    try {
      const db = getFirestore();
      await updateDoc(doc(db, 'users', adminId), { role: 'rejected' });
      
      toast.success('Administrator privileges removed.');
      setPendingAdmins(prev => prev.filter(a => a.id !== adminId));
      setApprovedAdmins(prev => prev.filter(a => a.id !== adminId));
    } catch (error) {
      toast.error('Failed to reject administrator');
    }
  };

  return (
    <div className="min-h-screen pb-24 md:pb-8 px-4 pt-6 max-w-4xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 mb-8">
        <button 
          onClick={() => navigate('/profile')}
          className="w-10 h-10 rounded-xl bg-card border border-border flex items-center justify-center hover:bg-muted transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-medium flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" />
            Admin Panel
          </h1>
          <p className="text-sm text-muted-foreground">Manage administrator approvals</p>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card rounded-3xl p-6 shadow-sm border border-border">
        <h2 className="text-lg font-medium mb-4">Pending Approvals</h2>
        
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mb-4"></div>
            <p className="text-sm font-medium animate-pulse">Loading requests...</p>
          </div>
        ) : pendingAdmins.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center justify-center border-2 border-dashed border-border rounded-3xl bg-muted/30 mx-2 mb-2 transition-all hover:bg-muted/50">
            <div className="relative mb-6 group cursor-default">
              <div className="absolute inset-0 bg-green-500/20 rounded-full blur-xl animate-pulse"></div>
              <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-green-400/20 to-green-600/20 flex items-center justify-center shadow-inner border border-green-500/20 rotate-3 transition-transform group-hover:rotate-6">
                <Check className="w-10 h-10 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <p className="text-lg font-semibold text-foreground mb-1">You're all caught up!</p>
            <p className="text-sm text-muted-foreground max-w-[280px]">There are no pending administrator requests waiting for your approval right now.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence>
            {pendingAdmins.map((admin) => (
              <motion.div 
                key={admin.id} 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95, height: 0, overflow: 'hidden', padding: 0, margin: 0, border: 0 }}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-border bg-background mb-4"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
                    <User className="w-6 h-6 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-medium">{admin.name}</p>
                    <p className="text-sm text-muted-foreground">{admin.email}</p>
                    <p className="text-xs text-muted-foreground mt-1">Requested: {admin.requestDate}</p>
                    
                    {admin.govIdUrl ? (
                      <button 
                        onClick={() => setViewingId(admin.govIdUrl!)}
                        className="text-xs text-blue-500 hover:text-blue-600 dark:text-blue-400 hover:underline mt-1 flex items-center gap-1 font-medium"
                      >
                        <FileText className="w-3 h-3" /> View Uploaded ID
                      </button>
                    ) : (
                      <p className="text-xs text-amber-500 mt-1">⚠️ No ID Uploaded Yet</p>
                    )}
                  </div>
                </div>
                
                {user?.isAdmin ? (
                  <div className="flex items-center gap-2 sm:w-auto w-full">
                    <button 
                      onClick={() => handleReject(admin.id)}
                      className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors font-medium flex items-center justify-center gap-2 text-sm"
                    >
                      <X className="w-4 h-4" />
                      Reject
                    </button>
                    <button 
                      onClick={() => handleApprove(admin.id)}
                      className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-opacity font-medium flex items-center justify-center gap-2 text-sm"
                    >
                      <Check className="w-4 h-4" />
                      Approve
                    </button>
                  </div>
                ) : (
                  <div className="text-sm px-4 py-2 rounded-xl bg-amber-500/10 text-amber-600 border border-amber-500/20 text-center font-medium sm:w-auto w-full">
                    Admin Access Required
                  </div>
                )}
              </motion.div>
            ))}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-card rounded-3xl p-6 shadow-sm border border-border mt-8">
        <h2 className="text-lg font-medium mb-4">Current Administrators</h2>
        
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mb-4"></div>
            <p className="text-sm font-medium animate-pulse">Loading administrators...</p>
          </div>
        ) : approvedAdmins.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center justify-center border-2 border-dashed border-border rounded-3xl bg-muted/30 mx-2 mb-2 transition-all hover:bg-muted/50">
            <div className="relative mb-6 group cursor-default">
              <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl"></div>
              <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-blue-600/20 flex items-center justify-center shadow-inner border border-primary/20 -rotate-3 transition-transform group-hover:-rotate-6">
                <Shield className="w-10 h-10 text-primary" />
              </div>
            </div>
            <p className="text-lg font-semibold text-foreground mb-1">No Active Administrators</p>
            <p className="text-sm text-muted-foreground max-w-[280px]">You haven't approved any additional administrators for this system yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence>
            {approvedAdmins.map((admin) => (
              <motion.div 
                key={admin.id} 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95, height: 0, overflow: 'hidden', padding: 0, margin: 0, border: 0 }}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-border bg-background mb-4"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Shield className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">{admin.name}</p>
                    <p className="text-sm text-muted-foreground">{admin.email}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {admin.email === 'rylandjocef21@gmail.com' ? 'System Owner (Admin)' : 'Approved Admin'}
                    </p>
                  </div>
                </div>
                
                {user?.isAdmin && admin.email !== 'rylandjocef21@gmail.com' ? (
                  <div className="flex items-center gap-2 sm:w-auto w-full">
                    <button 
                      onClick={() => handleReject(admin.id)}
                      className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors font-medium flex items-center justify-center gap-2 text-sm"
                    >
                      <X className="w-4 h-4" />
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="text-sm px-4 py-2 rounded-xl bg-primary/10 text-primary border border-primary/20 text-center font-medium sm:w-auto w-full">
                    Active
                  </div>
                )}
              </motion.div>
            ))}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      {/* Document Viewer Dialog */}
      <Dialog open={!!viewingId} onOpenChange={() => setViewingId(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Government ID Verification</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center p-4 bg-muted/30 rounded-xl mt-4 min-h-[300px]">
            {viewingId?.startsWith('data:application/pdf') ? (
            <iframe src={viewingId || undefined} className="w-full h-[60vh] rounded-lg border border-border" title="PDF Viewer" />
            ) : (
            <img src={viewingId || undefined} alt="User Government ID" className="max-w-full max-h-[60vh] object-contain rounded-lg shadow-sm" />
            )}
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}