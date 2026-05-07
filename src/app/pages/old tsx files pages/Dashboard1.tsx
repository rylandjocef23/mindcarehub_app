import { useEffect, useState } from 'react';
import { HeartRateCard } from '../components/HeartRateCard';
import { Brain, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { projectId } from '/utils/supabase/info';

export function Dashboard() {
  const { accessToken } = useAuth();
  const [wellnessScore, setWellnessScore] = useState(() => localStorage.getItem('mindcare_today_wellness'));
  const [mood, setMood] = useState(() => localStorage.getItem('mindcare_today_mood'));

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
            if (todayData.mood && !localStorage.getItem('mindcare_today_mood')) {
              localStorage.setItem('mindcare_today_mood', todayData.mood);
              setMood(todayData.mood);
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
      localStorage.removeItem('mindcare_today_mood');
      localStorage.removeItem('mindcare_today_wellness');
      localStorage.removeItem('mindcare_today_hr');
      localStorage.setItem('mindcare_current_day', todayStr);
      setWellnessScore(null);
      setMood(null);
      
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

  // Intercept clicks on the MoodCheck component to guarantee save & trigger
  const handleMoodCheckClick = (e: React.MouseEvent) => {
    const button = (e.target as HTMLElement).closest('button');
    if (!button) return;

    const text = button.innerText?.toLowerCase() || '';
    const html = button.innerHTML || '';
    let newMood = '';
    let newScore = '';

    if (text.includes('amazing') || text.includes('excellent') || html.includes('🤩')) {
      newMood = '🤩';
      newScore = '10.0';
    } else if (text.includes('great') || text.includes('good') || text.includes('happy') || html.includes('😊') || html.includes('🙂') || html.includes('😄')) {
      newMood = '😊';
      newScore = '8.5';
    } else if (text.includes('calm') || text.includes('relaxed') || text.includes('peaceful') || html.includes('😌')) {
      newMood = '😌';
      newScore = '8.0';
    } else if (text.includes('okay') || text.includes('fine') || html.includes('😐')) {
      newMood = '😐';
      newScore = '7.0';
    } else if (text.includes('tired') || text.includes('exhausted') || html.includes('😴') || html.includes('🥱')) {
      newMood = '😴';
      newScore = '6.0';
    } else if (text.includes('stressed') || text.includes('anxious') || html.includes('😫') || html.includes('😰')) {
      newMood = '😫';
      newScore = '5.5';
    } else if (text.includes('frustrated') || text.includes('annoyed') || html.includes('😤') || html.includes('😒')) {
      newMood = '😤';
      newScore = '4.5';
    } else if (text.includes('sad') || text.includes('down') || html.includes('😔') || html.includes('😢')) {
      newMood = '😔';
      newScore = '4.0';
    } else if (text.includes('sick') || text.includes('unwell') || html.includes('🤢') || html.includes('🤒')) {
      newMood = '🤢';
      newScore = '3.0';
    } else if (text.includes('awful') || text.includes('bad') || text.includes('angry') || html.includes('😭') || html.includes('😡')) {
      newMood = '😭';
      newScore = '2.5';
    }

    if (newMood) {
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
          localStorage.setItem('mindcare_streak', '1'); // Reset if missed a day
        }
        
        localStorage.setItem('mindcare_total_checkins', (totalCheckIns + 1).toString());
        localStorage.setItem('mindcare_last_checkin_date', todayStr);
      }

      localStorage.setItem('mindcare_today_mood', newMood);
      localStorage.setItem('mindcare_today_wellness', newScore);
      setMood(newMood);
      setWellnessScore(newScore);
      toast.success('Mood saved successfully! Come back tomorrow to check in again and build your streak!');

      // Push new data to the backend account
      if (accessToken) {
        fetch(`https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/activity`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            mood: newMood,
            wellness: parseFloat(newScore),
            date: new Date().toISOString()
          })
        }).catch(console.error);
      }
    }
  };

  const moodsList = [
    { emoji: '🤩', label: 'Amazing' },
    { emoji: '😊', label: 'Great' },
    { emoji: '😌', label: 'Calm' },
    { emoji: '😐', label: 'Okay' },
    { emoji: '😴', label: 'Tired' },
    { emoji: '😫', label: 'Stressed' },
    { emoji: '😤', label: 'Frustrated' },
    { emoji: '😔', label: 'Sad' },
    { emoji: '🤢', label: 'Sick' },
    { emoji: '😭', label: 'Awful' }
  ];

  return (
    <div className="min-h-screen pb-20 px-4 pt-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Brain className="w-8 h-8 text-primary" />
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
            <p className="text-sm opacity-90">{wellnessScore ? "You're doing great today!" : "Check in to see your score"}</p>
          </div>

          {/* Heart Rate Card */}
          <HeartRateCard />
        </div>

        {/* Secondary Column */}
        <div className="lg:col-span-5 flex flex-col gap-6 h-full">
          {/* Mood Check */}
          <div onClickCapture={handleMoodCheckClick} className="bg-card rounded-3xl p-6 shadow-sm w-full">
            <h3 className="mb-4 font-medium text-lg">How are you feeling today?</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {moodsList.map((m) => (
                <button
                  key={m.label}
                  className={`flex flex-col items-center justify-center p-3 rounded-2xl transition-all duration-200 ${
                    mood === m.emoji 
                      ? 'bg-primary text-primary-foreground shadow-md scale-105 ring-2 ring-primary/50' 
                      : 'bg-muted/50 hover:bg-muted text-foreground'
                  }`}
                >
                  <span className="text-2xl mb-1 block">{m.emoji}</span>
                  <span className="text-xs font-medium">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Tips */}
          <div className="bg-card rounded-3xl p-6 shadow-sm flex-1">
            <h3 className="mb-3">Today's Tip</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{todaysTip}</p>
          </div>
        </div>
      </div>

    </div>
  );
}
