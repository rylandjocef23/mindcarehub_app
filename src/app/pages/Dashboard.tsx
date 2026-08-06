import { useEffect, useState } from 'react';
import { HeartRateCard } from '../components/HeartRateCard';
import { Brain, TrendingUp, ClipboardList } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog';
import { motion, AnimatePresence } from 'framer-motion';

export function Dashboard() {
  const { accessToken } = useAuth();
  const [wellnessScore, setWellnessScore] = useState(() => localStorage.getItem('mindcare_today_wellness'));
  const [showAssessment, setShowAssessment] = useState(false);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [adviceResult, setAdviceResult] = useState<{score: string, message: string} | null>(null);

  const [todaysTip] = useState(() => {
    const tips = [
      "Take a moment to practice deep breathing. Inhale for 4 counts, hold for 4, exhale for 4. This simple technique can help reduce stress and anxiety.",
      "Stay hydrated! Drinking enough water throughout the day improves your mood, energy levels, and cognitive function.",
      "Take a 15-minute walk outside. Exposure to natural sunlight and fresh air boosts your vitamin D and uplifts your mood.",
      "Use the 20-20-20 rule for screen time: every 20 minutes, look at something 20 feet away for 20 seconds to reduce eye strain.",
      "Write down three things you are grateful for today. Practicing gratitude can significantly shift your mindset and lower stress.",
      "Prioritize your sleep. Aim for 7-9 hours of quality sleep tonight to help your body and mind recover effectively.",
      "Incorporate light stretching into your routine to relieve muscle tension and improve your blood circulation.",
      "Connect with someone you care about. A short chat with a friend or family member can provide a great emotional boost."
    ];
    // This uses the current day of the month to pick a tip, ensuring it changes daily!
    return tips[new Date().getDate() % tips.length];
  });

  // Ensure there's baseline sync data for the Activity page to read today's accurate mood
  useEffect(() => {
    // Automatically pull account data if deploying to a new device or browser
    const syncFromAccount = async () => {
      if (!accessToken) return;
      try {
        const profRes = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/profile`, {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        if (profRes.ok) {
          const pData = await profRes.json();
          if (pData.stats) {
            if (!localStorage.getItem('mindcare_streak')) localStorage.setItem('mindcare_streak', pData.stats.streak.toString());
            if (!localStorage.getItem('mindcare_total_checkins')) localStorage.setItem('mindcare_total_checkins', pData.stats.totalCheckIns.toString());
          }
        }
        
        const actRes = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/activity/summary?days=1`, {
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        if (actRes.ok) {
          const aData = await actRes.json();
          if (aData.data && aData.data.length > 0) {
            const todayData = aData.data[aData.data.length - 1];
            if (todayData.wellness && !localStorage.getItem('mindcare_today_wellness')) {
              localStorage.setItem('mindcare_today_wellness', todayData.wellness.toString());
              setWellnessScore(todayData.wellness.toString());
            }
          }
        }
      } catch (err) { console.error('Sync failed:', err); }
    };
    syncFromAccount();

    const todayStr = new Date().toDateString();
    const currentDay = localStorage.getItem('mindcare_current_day');
    
    // If it's a new day, clear yesterday's local variables so you can check in again!
    if (currentDay !== todayStr) {
      localStorage.removeItem('mindcare_today_wellness');
      localStorage.removeItem('mindcare_today_hr');
      localStorage.setItem('mindcare_current_day', todayStr);
      setWellnessScore(null);
      
      // Verify streak validity: if last check-in wasn't yesterday or today, the streak is lost!
      const lastCheckIn = localStorage.getItem('mindcare_last_checkin_date');
      if (lastCheckIn) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (lastCheckIn !== todayStr && lastCheckIn !== yesterday.toDateString()) {
          localStorage.setItem('mindcare_streak', '0');
        }
      }
    }

  }, [accessToken]);

  const getAdviceMessage = (score: number) => {
    if (score >= 8) {
       return "Excellent wellness! Your self-care routine is working. Keep maintaining these healthy habits and positive mindset.";
    } else if (score >= 5) {
       return "You're doing okay, but might be experiencing some mild stress. Consider taking short breaks, staying hydrated, or using the deep breathing exercises recommended by Mio.";
    } else {
       return "Your score indicates high stress or low mood. It's highly recommended to reach out to a counselor, talk to someone you trust, or try immediate grounding techniques. Be gentle with yourself today.";
    }
  };

  const showCurrentFeedback = () => {
    if (!wellnessScore) return;
    setAdviceResult({ 
      score: wellnessScore, 
      message: getAdviceMessage(parseFloat(wellnessScore)) 
    });
  };

  const assessmentQuestions = [
    "I felt calm and relaxed over the past 24 hours.",
    "I had good energy levels and slept well.",
    "I felt capable of handling my daily responsibilities.",
    "I was able to concentrate well on my tasks or studies.",
    "I enjoyed things I usually like doing.",
    "I felt connected to my friends, family, or peers.",
    "I managed stress without feeling overwhelmed.",
    "I felt hopeful about my future and goals.",
    "I maintained healthy eating habits.",
    "I feel generally positive about myself today.",
    "I was able to find time for myself to unwind and recharge.",
    "I felt confident in my ability to overcome challenges.",
    "I experienced moments of joy or gratitude today.",
    "I was able to communicate my feelings effectively to others.",
    "I felt physically comfortable, without significant tension or pain."
  ];

  const handleAnswer = (value: number) => {
    if (isAnimating) return;
    
    setSelectedAnswer(value);
    setIsAnimating(true);

    setTimeout(() => {
      const newAnswers = [...answers, value];
      if (currentQIndex < assessmentQuestions.length - 1) {
        setAnswers(newAnswers);
        setCurrentQIndex(currentQIndex + 1);
        setSelectedAnswer(null);
        setIsAnimating(false);
      } else {
        // Calculate Score dynamically based on question count
        const total = newAnswers.reduce((a, b) => a + b, 0);
        const maxScore = assessmentQuestions.length * 5;
        const finalScore = ((total / maxScore) * 10).toFixed(1);

        localStorage.setItem('mindcare_today_wellness', finalScore);
        setWellnessScore(finalScore);

        // Update streak for taking the assessment
        const todayStr = new Date().toDateString();
        const lastCheckIn = localStorage.getItem('mindcare_last_checkin_date');
        if (lastCheckIn !== todayStr) {
          const currentStreak = parseInt(localStorage.getItem('mindcare_streak') || '0', 10);
          const totalCheckIns = parseInt(localStorage.getItem('mindcare_total_checkins') || '0', 10);
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);

          if (lastCheckIn === yesterday.toDateString()) {
            localStorage.setItem('mindcare_streak', (currentStreak + 1).toString());
          } else {
            localStorage.setItem('mindcare_streak', '1');
          }
          localStorage.setItem('mindcare_total_checkins', (totalCheckIns + 1).toString());
          localStorage.setItem('mindcare_last_checkin_date', todayStr);
        }

        // Generate Automated Advice based on brackets
        const numScore = parseFloat(finalScore);
        const adviceMessage = getAdviceMessage(numScore);
        
        toast.success('Assessment complete! Your wellness score has been updated.');
        setShowAssessment(false);
        setAnswers([]);
        setCurrentQIndex(0);
        setSelectedAnswer(null);
        setIsAnimating(false);
        setAdviceResult({ score: finalScore, message: adviceMessage });

        // Push new data to the backend account
        if (accessToken) {
          fetch(`https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/activity`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              wellness: parseFloat(finalScore),
              date: new Date().toISOString()
            })
          }).catch(console.error);
        }
      }
    }, 350); // 350ms delay to show the "selected" animation state
  };

  return (
    <div className="min-h-screen pb-24 md:pb-8 px-4 pt-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <img src="/logo.png" alt="MindCare Logo" className="w-8 h-8 object-contain" />
          <h1 className="text-2xl">MindCare</h1>
        </div>
        <p className="text-sm text-muted-foreground">Your Mental Health Companion</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Main Column */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Wellness Score */}
          <div className="bg-gradient-to-br from-primary to-blue-400 dark:from-blue-600 dark:to-blue-800 rounded-3xl p-6 text-white shadow-lg border border-transparent dark:border-blue-600/50">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm opacity-90">Wellness Score</span>
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-5xl font-light mb-1">{wellnessScore ? wellnessScore : '--'}</div>
            {wellnessScore ? (
              <div className="flex items-center justify-between mt-2">
                <p className="text-sm opacity-90">Score out of 10</p>
                <div className="flex gap-2">
                  <button onClick={showCurrentFeedback} className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full transition-colors">View Feedback</button>
                  <button onClick={() => { setAnswers([]); setCurrentQIndex(0); setShowAssessment(true); }} className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full transition-colors">Retake Quiz</button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => { setAnswers([]); setCurrentQIndex(0); setShowAssessment(true); }}
                className="mt-2 bg-white text-primary px-4 py-2 rounded-xl text-sm font-medium hover:bg-white/90 transition-colors flex items-center gap-2 w-max shadow-sm"
              >
                <ClipboardList className="w-4 h-4" />
                Take Assessment
              </button>
            )}
          </div>

          {/* Heart Rate Card */}
          <HeartRateCard />
        </div>

        {/* Secondary Column */}
        <div className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-6 self-start w-full">
          {/* Quick Tips */}
          <div className="bg-card rounded-3xl p-6 shadow-sm">
            <h3 className="mb-3">Today's Tip</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{todaysTip}</p>
          </div>
        </div>
      </div>

      {/* Assessment Modal */}
      <Dialog open={showAssessment} onOpenChange={setShowAssessment}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Daily Wellness Assessment</DialogTitle>
            <DialogDescription>Question {currentQIndex + 1} of {assessmentQuestions.length}</DialogDescription>
          </DialogHeader>
          <div className="py-6 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQIndex}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <h3 className="text-lg font-medium text-center mb-8 px-4">
                  "{assessmentQuestions[currentQIndex]}"
                </h3>
                <div className="space-y-3">
                  {[
                    { value: 5, label: 'Strongly Agree' },
                    { value: 4, label: 'Agree' },
                    { value: 3, label: 'Neutral' },
                    { value: 2, label: 'Disagree' },
                    { value: 1, label: 'Strongly Disagree' }
                  ].map((option) => {
                    const isSelected = selectedAnswer === option.value;
                    return (
                      <button
                        key={option.value}
                        onClick={() => handleAnswer(option.value)}
                        disabled={isAnimating}
                        className={`w-full text-left px-5 py-4 rounded-xl border transition-all font-medium flex items-center justify-between group ${
                          isSelected 
                            ? 'bg-primary text-primary-foreground border-primary scale-[0.98]' 
                            : 'border-border hover:bg-primary/10 hover:border-primary/50 hover:text-primary'
                        }`}
                      >
                        <span>{option.label}</span>
                        <div className={`w-4 h-4 rounded-full border-2 transition-colors ${
                          isSelected ? 'border-primary-foreground bg-primary-foreground' : 'border-muted-foreground/30 group-hover:border-primary'
                        }`} />
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>
            <p className="text-xs text-center text-muted-foreground mt-6">
              Answer honestly to get the most accurate wellness score.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Automated Advice Modal */}
      <Dialog open={!!adviceResult} onOpenChange={() => setAdviceResult(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assessment Feedback</DialogTitle>
            <DialogDescription>Your personalized wellness insight for today.</DialogDescription>
          </DialogHeader>
          <div className="py-6 text-center">
            <div className="text-6xl font-light text-primary mb-4">{adviceResult?.score}</div>
            <p className="text-lg font-medium mb-4">Wellness Score</p>
            <div className="bg-primary/5 border border-primary/10 p-5 rounded-2xl text-sm leading-relaxed text-foreground">
              {adviceResult?.message}
            </div>
            <button
              onClick={() => setAdviceResult(null)}
              className="mt-8 w-full bg-primary text-primary-foreground py-3 rounded-xl font-medium hover:opacity-90 transition-opacity"
            >
              Continue to Dashboard
            </button>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
