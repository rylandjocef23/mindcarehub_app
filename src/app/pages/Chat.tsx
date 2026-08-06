import { useState, useRef, useEffect } from 'react';
import { Send, Bot, Sparkles, Plus, History, X, MessageSquare, Trash2 } from 'lucide-react';

type Message = {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: Date;
};

type ChatSession = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: Date;
};

export function Chat() {
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const savedSessions = localStorage.getItem('mindcare_chat_sessions');
    if (savedSessions) {
      try {
        const parsed = JSON.parse(savedSessions);
        if (parsed.length > 0) {
          return parsed.map((s: any) => ({
            ...s,
            updatedAt: new Date(s.updatedAt),
            messages: s.messages.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }))
          }));
        }
      } catch (e) {
        console.error('Failed to parse chat sessions', e);
      }
    }
    
    // migrate old history
    const oldHistory = localStorage.getItem('mindcare_chat_history');
    if (oldHistory) {
      try {
        const parsed = JSON.parse(oldHistory);
        if (parsed.length > 0) {
          const messages = parsed.map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp)
          }));
          return [{
            id: Date.now().toString(),
            title: 'Previous Conversation',
            messages,
            updatedAt: new Date()
          }];
        }
      } catch (e) {
        console.error('Failed to parse old chat history', e);
      }
    }

    return [{
      id: Date.now().toString(),
      title: 'New Conversation',
      messages: [{
        id: '1',
        text: "Hello! I'm Mio! your Mental Health companion bot. How are you feeling today?",
        sender: 'ai',
        timestamp: new Date(),
      }],
      updatedAt: new Date()
    }];
  });

  const [currentSessionId, setCurrentSessionId] = useState<string>(sessions[0]?.id || '');
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const currentSession = sessions.find(s => s.id === currentSessionId) || sessions[0];
  const messages = currentSession?.messages || [];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    localStorage.setItem('mindcare_chat_sessions', JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const getAIResponse = (userMessage: string): string => {
    const lowerMessage = userMessage.toLowerCase();
    
    // Profanity Filter
    if (lowerMessage.match(/\b(fuck|shit|bitch|asshole|cunt|dick|pussy|bastard|slut|whore|motherfucker)\b/)) {
      return "I'm here to help and support you, but I ask that we keep our conversation respectful. Please refrain from using profanity so I can better assist you.";
    }
    
    if (lowerMessage.includes('heartrate') || lowerMessage.includes('heart rate')) {
      const hr = parseInt(localStorage.getItem('mindcare_today_hr') || '0', 10);
      if (hr > 0) {
        let comment = "That's a great, healthy resting heart rate.";
        if (hr > 100) comment = "Your heart rate is a bit elevated. Taking a few slow, deep breaths might help you relax.";
        if (hr < 60) comment = "Your heart rate is quite low, which is typical if you're very relaxed or resting.";
        return `Your current recorded heart rate is ${hr} BPM. ${comment}`;
      }
      return "I don't have a heart rate recorded for you today. Try syncing your smartwatch on the Dashboard!";
    }
    if (lowerMessage.includes('streak')) {
      const currentStreak = parseInt(localStorage.getItem('mindcare_streak') || '0', 10);
      return currentStreak > 0 
        ? `You're currently on a ${currentStreak}-day streak! 🔥 Consistency is key to building healthy habits, and I'm so proud of your progress.`
        : `Your current streak is 0. Head over to the Dashboard to take your wellness assessment and start a new streak today!`;
    }
    if (lowerMessage.includes('wellness score')) {
      const score = parseFloat(localStorage.getItem('mindcare_today_wellness') || '0');
      if (score > 0) {
        let feedback = "You're doing great today!";
        if (score <= 5) feedback = "It seems like you're having a tough day. Remember, it's okay not to be okay, and I'm always here for you.";
        if (score >= 8.5) feedback = "You're having a fantastic day! Keep riding that positive wave.";
        return `Your wellness score for today is ${score}/10. ${feedback}`;
      }
      return "You haven't checked in today yet. Head over to the Dashboard to take your wellness assessment, and I'll give you your score!";
    }
    if (lowerMessage.includes('check-ins') || lowerMessage.includes('check ins')) {
      const checkIns = parseInt(localStorage.getItem('mindcare_total_checkins') || '0', 10);
      return `You have ${checkIns} check-in${checkIns === 1 ? '' : 's'} so far! Taking the daily assessment regularly is a wonderful step toward self-awareness and mindfulness.`;
    }

    // --- THERAPEUTIC & CBT-INSPIRED RESPONSES ---

    // Severe distress / Crisis (High Priority)
    if (lowerMessage.match(/(depress|hopeless|give up|giving up|pointless|worthless|suicide|die|kill myself|hurting too much)/)) {
      return "CRISIS ALERT: I hear how much pain you're in, and your life has immense value. Because I am an AI, I cannot provide the emergency professional help you deserve right now.\n\nEMERGENCY CONTACTS:\n• Immediate Emergency: 911\n• Gordon College Main: (047) 222-4080\n• GC Security Services: (047) 222-4080 (Local 100)\n• GC College Clinic: (047) 222-4080 (Local 317)\n• NCMH Crisis Hotline: 1553 or 0917-899-8727\n\nPlease reach out to them or a trusted friend immediately. You don't have to carry this alone. 💙";
    }
    // Panic / Panic Attacks
    if (lowerMessage.match(/(panic|freaking out|can't breathe|heart racing)/)) {
      return "You are safe. I am right here with you, and this feeling will pass. Let's try to ground your body: take a slow, deep breath through your nose for 4 seconds... hold it for 4 seconds... and exhale slowly through your mouth for 6 seconds. You are going to be okay.";
    }
    // Overwhelmed / Cognitive Overload
    if (lowerMessage.match(/(overwhelm|too much|cannot handle|can't handle|stressing me out)/)) {
      return "It is completely normal to feel overwhelmed when everything piles up at once. Let's pause for a moment. Instead of looking at the whole mountain, can we pick just ONE small thing to focus on right now? Breaking things down makes them much more manageable.";
    }
    // Anger / Frustration
    if (lowerMessage.match(/(angry|mad|furious|frustrated|hate)/)) {
      return "It sounds like you're feeling incredibly frustrated right now. Anger is a valid emotion, and it's okay to feel it. Try taking a step back from whatever is causing this, or channel that energy into a brisk walk. How does your body feel right now?";
    }
    // Grief / Loss
    if (lowerMessage.match(/(grief|loss|died|passed away|miss them)/)) {
      return "I am so deeply sorry for your loss. Grief is a heavy burden, and there is no 'right' way or timeline to process it. Please be gentle with yourself, and allow yourself the space and grace to feel whatever comes up.";
    }
    // Explicitly asking about therapy
    if (lowerMessage.match(/(therapist|therapy|counseling|counselor)/)) {
      return "While I am designed to offer supportive, therapy-inspired techniques (like mindfulness and CBT exercises), I am an AI companion and not a licensed therapist. If you're looking for deeper, structured support, I highly encourage connecting with your campus counseling center or a professional therapist.";
    }

    // Health / Medical advice catch-all
    if (lowerMessage.match(/(sick|pain|headache|ill|doctor|hospital|medical|health concern|hurt)/)) {
      return "I'm sorry you're not feeling well physically. While I can help you track your daily wellness and manage stress, I'm an AI and not a medical professional. If you are experiencing physical pain, illness, or a serious health concern, please consider reaching out to a doctor or your campus health clinic.";
    }
    // Exercise & Fitness
    if (lowerMessage.match(/(exercise|workout|fitness|run|gym|active)/)) {
      return "Physical activity is fantastic for your mental health! Even a 15-minute walk can boost your mood by releasing endorphins and lowering stress. How are you incorporating movement into your day?";
    }
    // Diet & Nutrition
    if (lowerMessage.match(/(diet|food|eat|hungry|meal|water)/)) {
      return "Nutrition plays a huge role in how we feel mentally. Staying hydrated and eating balanced meals can help stabilize your energy and mood. Make sure you're treating your body kindly today!";
    }
    // Loneliness & Social
    if (lowerMessage.match(/(lonely|alone|friends|isolated)/)) {
      return "Feeling lonely can be really heavy. Please know you're not alone in feeling this way. Sometimes it helps to reach out to a classmate, a family member, or join a campus group. I'm always here to chat with you too. 💙";
    }

    if (lowerMessage.includes('anxious') || lowerMessage.includes('anxiety')) {
      return "I understand you're feeling anxious. Try the 5-4-3-2-1 grounding technique: Name 5 things you see, 4 you can touch, 3 you hear, 2 you smell, and 1 you taste. Would you like to try it together?";
    }
    if (lowerMessage.includes('sad') || lowerMessage.includes('down')) {
      return "I'm sorry you're feeling down. Remember, it's okay to feel this way. Have you tried going for a short walk or talking to someone you trust? Sometimes small steps can make a big difference.";
    }
    if (lowerMessage.includes('stress')) {
      return "Stress can be overwhelming. Let's try a quick breathing exercise: Breathe in deeply for 4 counts, hold for 4, then exhale for 4. Repeat this 3 times. I'm here with you.";
    }
    if (lowerMessage.includes('sleep') || lowerMessage.includes('tired')) {
      return "Good sleep is crucial for mental health. Try to maintain a consistent sleep schedule, avoid screens before bed, and create a calming bedtime routine. Your smartwatch data shows your average heart rate - let's use it to track your sleep quality!";
    }
    if (lowerMessage.includes('thank')) {
      return "You're very welcome! I'm always here to support you. Remember, taking care of your mental health is a sign of strength. 💙";
    }
    
    return "I'm still learning and might not understand everything perfectly yet. I'm best at discussing stress, anxiety, sleep, general wellness, or checking your daily stats like your heart rate and streak. Could you tell me a bit more about how you're feeling?";
  };

  const processMessage = (text: string) => {
    if (!text.trim()) return;
    
    const userMessage: Message = {
      id: Date.now().toString(),
      text: text,
      sender: 'user',
      timestamp: new Date(),
    };

    const sessionToUpdate = currentSessionId;

    setSessions(prev => {
      const sessionIndex = prev.findIndex(s => s.id === sessionToUpdate);
      if (sessionIndex >= 0) {
        const updatedSession = { ...prev[sessionIndex], messages: [...prev[sessionIndex].messages, userMessage], updatedAt: new Date() };
        if (prev[sessionIndex].messages.length === 1 && prev[sessionIndex].title === 'New Conversation') {
          updatedSession.title = text.substring(0, 30) + (text.length > 30 ? '...' : '');
        }
        const newSessions = [...prev];
        newSessions[sessionIndex] = updatedSession;
        return newSessions.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      }
      return prev;
    });

    setIsTyping(true);

    // Simulate AI thinking time
    setTimeout(() => {
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: getAIResponse(text),
        sender: 'ai',
        timestamp: new Date(),
      };
      setSessions(prev => {
        const sessionIndex = prev.findIndex(s => s.id === sessionToUpdate);
        if (sessionIndex >= 0) {
          const updatedSession = { ...prev[sessionIndex], messages: [...prev[sessionIndex].messages, aiMessage], updatedAt: new Date() };
          const newSessions = [...prev];
          newSessions[sessionIndex] = updatedSession;
          return newSessions.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        }
        return prev;
      });
      setIsTyping(false);
    }, 1500);
  };

  const handleSendMessage = () => {
    processMessage(inputValue);
    setInputValue('');
  };

  const sendSuggestion = (suggestion: string) => {
    setShowSuggestions(false);
    processMessage(suggestion);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleNewChat = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'New Conversation',
      messages: [{
        id: Date.now().toString(),
        text: "Hello! I'm Mio! your Mental Health companion bot. How are you feeling today?",
        sender: 'ai',
        timestamp: new Date(),
      }],
      updatedAt: new Date()
    };
    setSessions(prev => [newSession, ...prev].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
    setCurrentSessionId(newSession.id);
    setShowHistory(false);
  };

  const handleDeleteSession = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    
    const sessionToDelete = sessions.find(s => s.id === sessionId);
    if (sessionToDelete && window.confirm(`Are you sure you want to delete "${sessionToDelete.title}"?`)) {
      setSessions(prev => {
        const filtered = prev.filter(s => s.id !== sessionId);
        
        if (filtered.length === 0) {
          const newSession: ChatSession = {
            id: Date.now().toString(),
            title: 'New Conversation',
            messages: [{
              id: Date.now().toString(),
              text: "Hello! I'm Mio! your Mental Health companion bot. How are you feeling today?",
              sender: 'ai',
              timestamp: new Date(),
            }],
            updatedAt: new Date()
          };
          setCurrentSessionId(newSession.id);
          return [newSession];
        }
        if (sessionId === currentSessionId) {
          setCurrentSessionId(filtered[0].id);
        }
        return filtered;
      });
    }
  };

  return (
    <div className="h-[100dvh] pb-20 md:pb-6 flex flex-col w-full overflow-x-hidden max-w-4xl mx-auto md:pt-6 md:px-4" style={{ height: '100dvh' }}>
      {/* Header */}
      <div className="bg-card md:rounded-t-3xl border-b md:border border-border px-4 md:px-6 py-4 shadow-sm shrink-0 z-10 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-primary/10 dark:bg-white flex items-center justify-center overflow-hidden border border-border shadow-sm">
            <img src="/mio-avatar.png" alt="Mio" className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0 truncate">
            <h2 className="text-lg truncate">Chatbot Mio</h2>
            <p className="text-xs text-muted-foreground truncate">Always here to assist!</p>
          </div>
        </div>
        <div className="flex items-center gap-2 ml-4 shrink-0">
          <button
            onClick={handleNewChat}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
            title="New Conversation"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowHistory(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
            title="Chat History"
          >
            <History className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto bg-card/50 px-3 md:px-6 py-6 space-y-4 md:border-x border-border shadow-sm">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[95%] md:max-w-[80%] rounded-2xl px-4 py-3 ${
                message.sender === 'user'
                  ? 'bg-primary text-primary-foreground rounded-br-sm'
                  : 'bg-muted text-foreground rounded-bl-sm'
              }`}
            >
              <p className="text-sm leading-relaxed">{message.text}</p>
              <span className={`text-xs mt-1 block ${
                message.sender === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'
              }`}>
                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}
        
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3">
              <div className="flex gap-1">
                <div className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-card md:rounded-b-3xl border-t md:border border-border px-4 md:px-6 py-4 shadow-sm shrink-0 z-10 md:mb-4">
        <div className="flex gap-2 items-end">
        
          {/* Toggle Button & Suggestions Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowSuggestions(!showSuggestions)}
              className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                showSuggestions ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              <Sparkles className="w-5 h-5" />
            </button>
            
            {showSuggestions && (
              <div className="absolute bottom-full left-0 mb-3 w-64 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-10 animate-in fade-in slide-in-from-bottom-2">
                <div className="p-2 space-y-1">
                  {[
                    "Check my current heartrate",
                    "What's my current streak status?",
                    "What is my wellness score?",
                    "How many check-ins this week?",
                    "I am feeling anxious"
                  ].map((suggestion, index) => (
                    <button
                      key={index}
                      onClick={() => sendSuggestion(suggestion)}
                      className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-primary/10 hover:text-primary rounded-lg transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type your message..."
            className="flex-1 min-w-0 w-full bg-background border border-border text-foreground rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/20 transition-all"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim()}
            className="shrink-0 bg-primary text-primary-foreground w-12 h-12 rounded-xl flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground text-center mt-3 pt-2 border-t border-border/50 leading-relaxed">
          Mio is an AI companion. Responses are generated algorithmically and should not replace professional medical or psychological advice.
        </p>
      </div>

      {/* History Drawer */}
      {showHistory && (
        <>
          <div 
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40"
            onClick={() => setShowHistory(false)}
          />
          <div className="fixed inset-y-0 right-0 w-80 max-w-[80vw] bg-card border-l border-border shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-300">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                Chat History
              </h2>
              <button 
                onClick={() => setShowHistory(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {sessions.map(session => (
                <div
                  key={session.id}
                  className={`w-full flex items-center justify-between p-2 rounded-xl transition-colors ${
                    session.id === currentSessionId 
                      ? 'bg-primary/10 text-primary' 
                      : 'hover:bg-muted'
                  }`}
                >
                  <button
                    onClick={() => {
                      setCurrentSessionId(session.id);
                      setShowHistory(false);
                    }}
                    className="flex-1 text-left flex flex-col gap-1 min-w-0 pr-2"
                  >
                    <span className="font-medium text-sm flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 shrink-0" />
                      <span className="truncate">{session.title}</span>
                    </span>
                    <span className="text-xs opacity-70 truncate">
                      {session.updatedAt.toLocaleDateString()} {session.updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </button>
                  <button 
                    onClick={(e) => handleDeleteSession(e, session.id)}
                    className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors shrink-0"
                    title="Delete Conversation"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
