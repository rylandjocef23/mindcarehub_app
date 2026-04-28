import { useState, useEffect } from 'react';
import { Calendar, TrendingUp, Heart, Brain, Download } from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { projectId } from '/utils/supabase/info';
import { toast } from 'sonner';

export function Activity() {
  const { accessToken } = useAuth();
  const [weekData, setWeekData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Generate accurate real-time days based on current date
  const getAccurateDays = (short = true) => {
    const shortDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const longDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const daysArr = short ? shortDays : longDays;
    const today = new Date();
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      if (i === 6) {
        return short ? 'Today' : `${daysArr[d.getDay()]} (Today)`;
      }
      return daysArr[d.getDay()];
    });
  };

  useEffect(() => {
    if (accessToken) {
      fetchActivityData();
    }
  }, [accessToken]);

  const fetchActivityData = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-f6d2364a/activity/summary?days=7`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`
          }
        }
      );

      if (response.ok) {
        const result = await response.json();
        
        if (result.data && result.data.length > 0) {
          const dataWithIds = result.data.map((item: any, index: number) => {
            const isToday = index === result.data.length - 1;
            const localWellness = parseFloat(localStorage.getItem('mindcare_today_wellness') || '0');
            const localHeartRate = parseInt(localStorage.getItem('mindcare_today_hr') || '0', 10);
            const localMood = localStorage.getItem('mindcare_today_mood');
            
            return {
              id: index + 1,
              day: item.day,
              wellness: item.wellness || (isToday && localWellness > 0 ? localWellness : 0),
              heartRate: item.heartRate || (isToday && localHeartRate > 0 ? localHeartRate : 0),
              mood: item.mood || (isToday && localMood && localMood !== '❓' ? localMood : null),
              isPlaceholder: !item.wellness && !(isToday && localWellness > 0)
            };
          });
          setWeekData(dataWithIds);
        } else {
          throw new Error('No prior data found');
        }
      }
    } catch (error) {
      console.error('Failed to fetch activity data:', error);
      // Use accurate stable historical fallback data mapped to today's local sync
      const localMood = localStorage.getItem('mindcare_today_mood') || '❓';
      const localWellness = parseFloat(localStorage.getItem('mindcare_today_wellness') || '0');
      const localHeartRate = parseInt(localStorage.getItem('mindcare_today_hr') || '0', 10);
      
      const shortDays = getAccurateDays(true);
      const fallbackData = shortDays.map((day, index) => {
        const isToday = index === 6;
        
        return {
          id: index + 1,
          day,
          wellness: isToday && localWellness > 0 ? localWellness : 0,
          heartRate: isToday && localHeartRate > 0 ? localHeartRate : 0,
          mood: isToday && localMood !== '❓' ? localMood : null,
          isPlaceholder: !isToday || localWellness === 0
        };
      });
      setWeekData(fallbackData);
    } finally {
      setLoading(false);
    }
  };

  // Calculate stats strictly from real data only (ignoring the visual wavy placeholders)
  const realData = weekData.filter(d => !d.isPlaceholder);
  const activeDays = realData.filter(d => d.wellness !== null && d.wellness > 0);
  const activeHrDays = realData.filter(d => d.heartRate !== null && d.heartRate > 0);
  const fallbackStreak = parseInt(localStorage.getItem('mindcare_streak') || '0', 10);
  const fallbackTotal = parseInt(localStorage.getItem('mindcare_total_checkins') || '0', 10);
  const stats = weekData.length > 0 ? [
    { 
      label: 'Avg Wellness', 
      value: activeDays.length > 0 ? (activeDays.reduce((sum, d) => sum + d.wellness, 0) / activeDays.length).toFixed(1) : '0.0',
      icon: TrendingUp, 
      color: 'text-green-600' 
    },
    { 
      label: 'Avg Heart Rate', 
      value: activeHrDays.length > 0 ? `${Math.round(activeHrDays.reduce((sum, d) => sum + d.heartRate, 0) / activeHrDays.length)} BPM` : '-- BPM',
      icon: Heart, 
      color: 'text-red-600' 
    },
    { 
      label: 'Check-ins', 
      value: `${fallbackTotal}`,
      icon: Calendar, 
      color: 'text-blue-600' 
    },
    { 
      label: 'Streak', 
      value: `${fallbackStreak} days`,
      icon: Brain, 
      color: 'text-purple-600' 
    },
  ] : [];

  const longDays = getAccurateDays(false);
  const moodHistory = weekData
    .map((d, index) => ({
      day: longDays[index] || d.day,
      mood: d.mood
    }))
    .filter(d => d.mood);

  const handleDownloadReport = () => {
    // 1. Format the daily data
    const headers = ['Date', 'Wellness Score', 'Heart Rate (BPM)', 'Mood'];
    const actualToday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
    const moodTextMap: Record<string, string> = {
      '🤩': 'Amazing', '😊': 'Great', '😌': 'Calm', '😐': 'Okay',
      '😴': 'Tired', '😫': 'Stressed', '😤': 'Frustrated', '😔': 'Sad',
      '🤢': 'Sick', '😭': 'Awful'
    };

    const csvRows = weekData.map(d => [
      d.day === 'Today' ? actualToday : d.day.replace(' (Today)', ''),
      d.isPlaceholder ? 'No Data' : (d.wellness || 'No Data'),
      d.isPlaceholder ? 'No Data' : (d.heartRate || 'No Data'),
      d.mood ? (moodTextMap[d.mood] || d.mood) : 'No Data'
    ]);

    const csvContent = [
      headers.join(','),
      ...csvRows.map(row => row.join(','))
    ].join('\n');

    // 2. Append the weekly summary stats
    const summary = `\n\nWeekly Summary\nAverage Wellness,${stats.find(s => s.label === 'Avg Wellness')?.value || 'N/A'}\nAverage Heart Rate,${stats.find(s => s.label === 'Avg Heart Rate')?.value || 'N/A'}\nCheck-ins,${stats.find(s => s.label === 'Check-ins')?.value || 'N/A'}\nStreak,${stats.find(s => s.label === 'Streak')?.value || 'N/A'}`;

    const finalCsv = csvContent + summary;
    
    // 3. Create a downloadable file and trigger it
    const blob = new Blob([finalCsv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `mindcare_weekly_report_${new Date().toISOString().split('T')[0]}.csv`;
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast.success('Weekly report downloaded successfully!');
  };

  if (loading) {
    return (
      <div className="min-h-screen pb-20 px-4 pt-6 max-w-md mx-auto flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading activity data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 md:pb-8 px-4 pt-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex justify-between items-end">
        <div>
          <h1 className="text-2xl mb-2">Activity</h1>
          <p className="text-sm text-muted-foreground">Track your mental wellness journey</p>
        </div>
        <button
          onClick={handleDownloadReport}
          disabled={weekData.length === 0}
          className="flex items-center gap-2 bg-primary/10 text-primary hover:bg-primary/20 transition-colors px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Export Data</span>
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-card rounded-2xl p-4 shadow-sm">
              <Icon className={`w-5 h-5 ${stat.color} mb-2`} />
              <div className="text-2xl font-light mb-1">{stat.value}</div>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-6 mb-6">
          {/* Wellness Chart */}
          <div className="bg-card rounded-3xl p-6 shadow-sm flex flex-col h-full">
            <h3 className="mb-4">Wellness Score (7 Days)</h3>
            <div className="flex-1 min-h-[12rem]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weekData}>
                  <defs>
                    <linearGradient id="gradientWellness" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6495ED" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#6495ED" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" stroke="#888" fontSize={12} />
                  <YAxis domain={[0, 10]} stroke="#888" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      color: 'hsl(var(--card-foreground))',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="wellness"
                    stroke="#6495ED"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradientWellness)"
                    connectNulls={true}
                    isAnimationActive={false}
                    dot={{ r: 4, fill: '#6495ED', strokeWidth: 2, stroke: 'hsl(var(--card))' }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Heart Rate Chart */}
          <div className="bg-card rounded-3xl p-6 shadow-sm flex flex-col h-full">
            <h3 className="mb-4">Avg Heart Rate (7 Days)</h3>
            <div className="flex-1 min-h-[12rem]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weekData}>
                  <defs>
                    <linearGradient id="gradientHeartRate" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" stroke="#888" fontSize={12} />
                  <YAxis domain={[0, 150]} stroke="#888" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      color: 'hsl(var(--card-foreground))',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="heartRate"
                    stroke="#ef4444"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradientHeartRate)"
                    connectNulls={true}
                    isAnimationActive={false}
                    dot={{ r: 4, fill: '#ef4444', strokeWidth: 2, stroke: 'hsl(var(--card))' }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
      </div>

      {/* Recent Moods */}
      <div className="bg-card rounded-3xl p-6 shadow-sm mb-6">
            <h3 className="mb-4">This Week's Moods</h3>
            <div className="space-y-3">
              {moodHistory.map(({ day, mood }) => (
                <div key={day} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <span className="text-sm">{day}</span>
                  <span className="text-2xl">{mood}</span>
                </div>
              ))}
            </div>
      </div>
    </div>
  );
}