import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Shield, Check, X, ArrowLeft, User, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';
import { getFirestore, collection, doc, updateDoc, onSnapshot } from 'firebase/firestore';

interface PendingUser {
  id: string;
  name: string;
  email: string;
  requestDate: string;
}

export function AdminPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pendingAdmins, setPendingAdmins] = useState<PendingUser[]>([]);
  const [approvedAdmins, setApprovedAdmins] = useState<PendingUser[]>([]);
  const [allUsersDebug, setAllUsersDebug] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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
        requestDate: doc.data().requestDate || new Date().toLocaleDateString()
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
      
      setAllUsersDebug(users);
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
      await updateDoc(doc(db, 'users', adminId), { role: 'user' });
      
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
      <div className="flex items-center gap-4 mb-8">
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
      </div>

      <div className="bg-card rounded-3xl p-6 shadow-sm border border-border">
        <h2 className="text-lg font-medium mb-4">Pending Approvals</h2>
        
        {loading ? (
          <div className="py-8 text-center text-muted-foreground">Loading requests...</div>
        ) : pendingAdmins.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Check className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="font-medium">You're all caught up!</p>
            <p className="text-sm text-muted-foreground">No pending administrator requests.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingAdmins.map((admin) => (
              <div key={admin.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-border bg-background">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
                    <User className="w-6 h-6 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-medium">{admin.name}</p>
                    <p className="text-sm text-muted-foreground">{admin.email}</p>
                    <p className="text-xs text-muted-foreground mt-1">Requested: {admin.requestDate}</p>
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
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-card rounded-3xl p-6 shadow-sm border border-border mt-8">
        <h2 className="text-lg font-medium mb-4">Current Administrators</h2>
        
        {loading ? (
          <div className="py-8 text-center text-muted-foreground">Loading administrators...</div>
        ) : approvedAdmins.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Shield className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="font-medium">No Administrators</p>
            <p className="text-sm text-muted-foreground">There are currently no approved administrators.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {approvedAdmins.map((admin) => (
              <div key={admin.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl border border-border bg-background">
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
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Diagnostic Panel */}
      <div className="mt-8 p-4 bg-muted/50 rounded-2xl border border-border">
        <h3 className="text-sm font-medium mb-2 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-muted-foreground" /> 
          Diagnostic Data (Total DB Users: {allUsersDebug.length})
        </h3>
        {allUsersDebug.length > 0 ? (
          <pre className="text-[10px] overflow-auto p-2 bg-background rounded-lg border border-border text-muted-foreground max-h-40">
            {JSON.stringify(allUsersDebug, null, 2)}
          </pre>
        ) : (
          <p className="text-xs text-destructive">Database is completely empty. Users are not being saved.</p>
        )}
      </div>
    </div>
  );
}