import { HeartRateCard } from '../components/HeartRateCard';
import { MoodCheck } from '../components/MoodCheck';
import { Brain, TrendingUp } from 'lucide-react';

export function Dashboard() {
  return (
    <div className="min-h-screen pb-20 px-4 pt-6 max-w-md mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Brain className="w-8 h-8 text-primary" />
          <h1 className="text-2xl">MindCare</h1>
        </div>
        <p className="text-sm text-muted-foreground">Your AI Mental Health Companion</p>
      </div>

      {/* Wellness Score */}
      <div className="bg-gradient-to-br from-primary to-blue-400 dark:from-blue-600 dark:to-blue-800 rounded-3xl p-6 mb-4 text-white shadow-lg border border-transparent dark:border-blue-600/50">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm opacity-90">Wellness Score</span>
          <TrendingUp className="w-4 h-4" />
        </div>
        <div className="text-5xl font-light mb-1">8.2</div>
        <p className="text-sm opacity-90">You're doing great today!</p>
      </div>

      {/* Heart Rate Card */}
      <div className="mb-4">
        <HeartRateCard />
      </div>

      {/* Mood Check */}
      <div className="mb-4">
        <MoodCheck />
      </div>

      {/* Quick Tips */}
      <div className="bg-card rounded-3xl p-6 shadow-sm">
        <h3 className="mb-3">Today's Tip</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Take a moment to practice deep breathing. Inhale for 4 counts, hold for 4, exhale for 4. 
          This simple technique can help reduce stress and anxiety.
        </p>
      </div>
    </div>
  );
}
