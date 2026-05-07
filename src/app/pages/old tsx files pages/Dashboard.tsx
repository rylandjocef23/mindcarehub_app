import { useEffect, useState } from 'react';
import { HeartRateCard } from '../components/HeartRateCard';
import { Brain, TrendingUp, ClipboardList } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { projectId } from '/utils/supabase/info';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog';

export function Dashboard() {
  const { accessToken } = useAuth();
  const [wellnessScore, setWellnessScore] = useState(() => localStorage.getItem('mindcare_today_wellness'));
  const [showAssessment, setShowAssessment] = useState(false);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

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

    if (!localStorage.getItem('mindcare_today_hr')) {
      localStorage.setItem('mindcare_today_hr', '72');
    }

  }, [accessToken]);

  const assessmentQuestions = [
    "I feel calm and relaxed today.",
    "I slept well and feel rested.",
    "I have good energy levels today.",
    "I feel capable of handling my responsibilities.",
    "I am not experiencing overwhelming stress.",
    "I feel connected to my friends or family.",
    "I can concentrate well on my tasks.",
    "I am satisfied with my eating habits today.",
    "I feel hopeful about the future.",
    "I am generally in a good mood."
  ];

  const handleAnswer = (value: number) => {
    const newAnswers = [...answers, value];
    if (currentQIndex < assessmentQuestions.length - 1) {
      setAnswers(newAnswers);
      setCurrentQIndex(currentQIndex + 1);
    } else {
      // Calculate Score (Max 50 points = 10.0 score)
      const total = newAnswers.reduce((a, b) => a + b, 0);
      const finalScore = ((total / 50) * 10).toFixed(1);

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

      toast.success('Assessment complete! Your wellness score has been updated.');
      setShowAssessment(false);
      setAnswers([]);
      setCurrentQIndex(0);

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
                <button onClick={() => { setAnswers([]); setCurrentQIndex(0); setShowAssessment(true); }} className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full transition-colors">Retake Quiz</button>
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
            <DialogDescription>Question {currentQIndex + 1} of 10</DialogDescription>
          </DialogHeader>
          <div className="py-6">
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
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => handleAnswer(option.value)}
                  className="w-full text-left px-5 py-4 rounded-xl border border-border hover:bg-primary/10 hover:border-primary/50 hover:text-primary transition-all font-medium flex items-center justify-between group"
                >
                  <span>{option.label}</span>
                  <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30 group-hover:border-primary transition-colors" />
                </button>
              ))}
            </div>
            <p className="text-xs text-center text-muted-foreground mt-6">
              Answer honestly to get the most accurate wellness score.
            </p>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
