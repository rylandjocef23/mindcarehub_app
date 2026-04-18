import { useState, useEffect } from 'react';
import { Frown, Meh, Smile } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { projectId } from '/utils/supabase/info';
import { toast } from 'sonner';

type MoodType = 'awful' | 'okay' | 'great' | null;

export function MoodCheck() {
  const { accessToken } = useAuth();
  const [selectedMood, setSelectedMood] = useState<MoodType>(null);
  const [saving, setSaving] = useState(false);

  // Load today's mood on mount
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const savedMood = localStorage.getItem(`mood-${today}`) as MoodType;
    if (savedMood) {
      setSelectedMood(savedMood);
    }
  }, []);

  const moods = [
    { type: 'awful' as MoodType, icon: Frown, label: 'Awful', emoji: '😔', score: 3, color: 'bg-red-100 text-red-600 border-red-300' },
    { type: 'okay' as MoodType, icon: Meh, label: 'Okay', emoji: '😐', score: 6.5, color: 'bg-yellow-100 text-yellow-600 border-yellow-300' },
    { type: 'great' as MoodType, icon: Smile, label: 'Great', emoji: '😊', score: 9, color: 'bg-green-100 text-green-600 border-green-300' },
  ];

  const handleMoodSelect = async (moodType: MoodType) => {
    setSelectedMood(moodType);
    
    // Save to localStorage
    const today = new Date().toISOString().split('T')[0];
    localStorage.setItem(`mood-${today}`, moodType || '');

    // Save to backend
    if (accessToken && moodType) {
      setSaving(true);
      try {
        const mood = moods.find(m => m.type === moodType);
        if (!mood) return;

        const response = await fetch(
          `https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/mood`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              mood: mood.emoji,
              wellnessScore: mood.score,
              timestamp: new Date().toISOString()
            })
          }
        );

        if (response.ok) {
          toast.success('Mood saved successfully!');
        } else {
          console.error('Failed to save mood');
        }
      } catch (error) {
        console.error('Error saving mood:', error);
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="bg-card rounded-3xl p-6 shadow-sm">
      <h3 className="mb-4">Daily Check-in</h3>
      <p className="text-sm text-muted-foreground mb-4">How are you feeling today?</p>
      
      <div className="flex justify-between gap-3">
        {moods.map((mood) => {
          const Icon = mood.icon;
          const isSelected = selectedMood === mood.type;
          
          return (
            <button
              key={mood.type}
              onClick={() => handleMoodSelect(mood.type)}
              disabled={saving}
              className={`flex-1 flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all ${
                isSelected 
                  ? mood.color 
                  : 'bg-muted/30 text-muted-foreground border-transparent hover:border-border'
              } disabled:opacity-50`}
            >
              <Icon className="w-8 h-8 mb-2" />
              <span className="text-xs">{mood.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}