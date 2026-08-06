import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { getAuth, sendEmailVerification } from 'firebase/auth';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import { Mail, Lock, User as UserIcon, Eye, EyeOff, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

export function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isAdminMode, setIsAdminMode] = useState(false);

  const navigate = useNavigate();
  const { signIn, signUp, signInWithGoogle, signOut } = useAuth();

  const hasMinLength = password.length >= 8 && password.length <= 20;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSignUp) {
      if (name.trim().length < 3) {
        toast.error('Name must be at least 3 characters long');
        return;
      }

      if (password !== confirmPassword) {
        toast.error('Passwords do not match');
        return;
      }
      if (password.length < 8 || password.length > 20) {
        toast.error('Password must be between 8 and 20 characters');
        return;
      }
      
      // Medium password validation
      const mediumPasswordRegex = /^(?=.*[A-Za-z])(?=.*\d).{8,20}$/;
      if (!mediumPasswordRegex.test(password)) {
        toast.error('Password must contain at least 1 letter and 1 number.');
        return;
      }
    }
    
    setLoading(true);
    try {
      if (isSignUp) {
        const role = isAdminMode ? 'pending_admin' : 'user';
        await signUp(email, password, name, role);

        if (isAdminMode) {
          setStep(3);
          toast.success('Admin registration submitted for approval.');
        } else {
          const is2FAEnabled = localStorage.getItem('mindcare_2fa_enabled') !== 'false';
          if (is2FAEnabled) {
            const auth = getAuth();
            if (auth.currentUser) {
              await sendEmailVerification(auth.currentUser);
            }
            setStep(2);
            toast.success(`Verification link sent to ${email}`);
          } else {
            toast.success('Account created successfully!');
            navigate('/');
          }
        }
      } else {
        const roles = await signIn(email, password);
        
        if (isAdminMode && !roles.isAdmin && !roles.isPendingAdmin && !roles.isSuperAdmin) {
          await signOut();
          throw new Error('You are not registered as an admin user.');
        }

        if (isAdminMode) {
          localStorage.setItem('mindcare_is_admin', 'true');
        }
        toast.success('Welcome!');
        navigate('/');
      }
    } catch (error: any) {
      toast.error(error.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const roles = await signInWithGoogle(isAdminMode);
      
      if (isAdminMode && !roles.isAdmin && !roles.isPendingAdmin && !roles.isSuperAdmin) {
        await signOut();
        throw new Error('You are not registered as an admin user.');
      }

      if (isAdminMode) {
        localStorage.setItem('mindcare_is_admin', 'true');
      }
      toast.success('Google sign-in successful!');
      navigate('/');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(errorMessage || 'Google sign-in failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-b from-primary/5 to-background">
      <div className="w-full max-w-md">
        {/* Logo/Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-center mb-8">
          <div className="inline-flex items-center justify-center gap-4 mb-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center shadow-sm border border-border/50">
              <img src="/logo.png" alt="MindCare Logo" className="w-10 h-10 object-contain" />
            </div>
            <div className="w-16 h-16 rounded-full bg-white border border-border flex items-center justify-center overflow-hidden shadow-sm p-1">
              <img src="/school-logo.png" alt="School Logo" className="w-full h-full object-contain" onError={(e) => { e.currentTarget.src = 'https://placehold.co/100x100?text=School'; }} />
            </div>
          </div>
          <h1 className="text-3xl mb-2">MindCare Hub</h1>
          <p className="text-sm text-muted-foreground">
            Your personal mental health companion
          </p>
        </motion.div>

        {/* Auth Card */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }} className="bg-card rounded-3xl p-6 shadow-lg">
          <div className="text-center mb-6">
            <h2 className="text-xl mb-1">
              {step === 1 ? (isSignUp ? (isAdminMode ? 'Admin Registration' : 'Create Account') : (isAdminMode ? 'Admin Sign In' : 'Welcome')) : step === 2 ? '2-Step Verification' : 'Pending Approval'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {step === 1 ? (isSignUp ? (isAdminMode ? 'Register to manage users' : 'Sign up to get started') : 'Sign in to continue') : step === 2 ? `We need to verify ${email}` : 'Your admin account is under review'}
            </p>
          </div>
          
          {step === 1 && isSignUp && (
            <div className="text-xs text-muted-foreground mb-6 bg-primary/5 p-3 rounded-xl border border-primary/10">
              <p><strong>Note:</strong> Registration is restricted strictly to <span className="font-medium text-primary">@gordoncollege.edu.ph</span> domain emails.</p>
            </div>
          )}

          {step === 1 && (
          <>
            <div className="flex bg-muted/50 p-1 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => setIsAdminMode(false)}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${!isAdminMode ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                User
              </button>
              <button
                type="button"
                onClick={() => setIsAdminMode(true)}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${isAdminMode ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Administrator
              </button>
            </div>

            {isAdminMode && isSignUp && (
              <div className="text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 p-3 rounded-xl mb-4 text-center">
                Admin accounts require manual approval from the System Owner. You will need to submit a Government ID after registration.
              </div>
            )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <div>
                <label className="text-sm text-muted-foreground mb-1 block">Name</label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    required={isSignUp}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-sm text-muted-foreground mb-1 block">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            </div>

            <div>
              <label className="text-sm text-muted-foreground mb-1 block">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
              type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={8}
                  maxLength={20}
              className="w-full pl-10 pr-12 py-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
              </div>
              {isSignUp && (
                <div className="text-[11px] mt-2 px-1 space-y-1">
                  <p className={hasMinLength ? "text-green-500" : "text-muted-foreground flex items-center gap-1"}>
                    {hasMinLength ? "✓" : "○"} 8 to 20 characters
                  </p>
                  <p className={hasLetter && hasNumber ? "text-green-500" : "text-muted-foreground flex items-center gap-1"}>
                    {hasLetter && hasNumber ? "✓" : "○"} At least 1 letter and 1 number
                  </p>
                </div>
              )}
            </div>

            {isSignUp && (
              <div>
                <label className="text-sm text-muted-foreground mb-1 block">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={8}
                    maxLength={20}
                    className={`w-full pl-10 pr-12 py-3 rounded-xl border bg-background focus:outline-none focus:ring-2 transition-colors ${
                      confirmPassword.length > 0
                        ? password === confirmPassword
                          ? 'border-green-500/50 focus:ring-green-500/50'
                          : 'border-destructive/50 dark:border-red-500/50 focus:ring-destructive/50'
                        : 'border-border focus:ring-primary/50'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                  >
                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && password !== confirmPassword && (
                  <p className="text-xs text-destructive dark:text-red-400 mt-1.5 ml-1">Passwords do not match</p>
                )}
              </div>
            )}


            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-primary-foreground py-3 px-6 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? 'Please wait...' : (isSignUp ? 'Sign Up' : 'Sign In')}
            </motion.button>
          </form>
          </>
          )}
          
          {step === 2 && (
            <div className="space-y-4 text-center">
              <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl text-sm mb-4">
                We've sent a secure verification link to <strong>{email}</strong>.
              </div>
              <p className="text-muted-foreground text-sm">
                Please check your inbox and click the link to verify your account. Once verified, you can sign in!
              </p>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setIsSignUp(false);
                }}
                className="w-full bg-primary text-primary-foreground py-3 px-6 rounded-xl hover:opacity-90 transition-opacity mt-4"
              >
                Return to Sign In
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 text-center">
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-sm mb-4 text-amber-900 dark:text-amber-200">
                Your administrator account request for <strong>{email}</strong> has been received.
              </div>
              <p className="text-muted-foreground text-sm">
                Please wait for the system owner to review and approve your account. Once approved, you will be able to access the admin panel.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setIsSignUp(false);
                  setIsAdminMode(false);
                }}
                className="w-full bg-primary text-primary-foreground py-3 px-6 rounded-xl hover:opacity-90 transition-opacity mt-4"
              >
                Return to Sign In
              </button>
            </div>
          )}

          {step === 1 && (
            <>
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleGoogleSignIn}
            className="w-full border border-border py-3 px-6 rounded-xl hover:bg-muted/50 transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span>Google</span>
          </motion.button>

          <div className="text-center mt-6">
            <button
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-sm text-primary hover:underline"
            >
              {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
            </button>
          </div>

            </>
          )}
        </motion.div>

        <p className="text-xs text-center text-muted-foreground mt-6">
          By continuing, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  );
}
