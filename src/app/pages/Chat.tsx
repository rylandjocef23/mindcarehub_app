import { useState, useRef, useEffect } from 'react';
import { Send, Bot, Sparkles } from 'lucide-react';

type Message = {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: Date;
};

export function Chat() {
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem('mindcare_chat_history');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp)
        }));
      } catch (e) {
        console.error('Failed to parse chat history', e);
      }
    }
    return [{
      id: '1',
      text: "Hello! I'm Mio! your Mental Health companion. How are you feeling today?",
      sender: 'ai',
      timestamp: new Date(),
    }];
  });
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    localStorage.setItem('mindcare_chat_history', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const getAIResponse = (userMessage: string): string => {
    const lowerMessage = userMessage.toLowerCase();
    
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
    
    return "I'm here to listen and support you. Can you tell me more about what's on your mind? Remember, you can also check your heart rate data from your smartwatch to see how your body is responding.";
  };

  const processMessage = (text: string) => {
    if (!text.trim()) return;
    
    const userMessage: Message = {
      id: Date.now().toString(),
      text: text,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);

    // Simulate AI thinking time
    setTimeout(() => {
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: getAIResponse(text),
        sender: 'ai',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, aiMessage]);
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

  return (
    <div className="h-screen pb-24 md:pb-6 flex flex-col max-w-4xl mx-auto pt-6 px-4">
      {/* Header */}
      <div className="bg-card rounded-t-3xl border border-border px-6 py-4 shadow-sm shrink-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Bot className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h2 className="text-lg">Chatbot Mio</h2>
            <p className="text-xs text-muted-foreground">Always here to assist!</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto bg-card/50 px-6 py-6 space-y-4 border-x border-border shadow-sm">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 ${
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
      <div className="bg-card rounded-b-3xl border border-border px-6 py-4 shadow-sm mb-4 shrink-0 z-10">
        <div className="flex gap-2 items-end">
        
          {/* Toggle Button & Suggestions Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowSuggestions(!showSuggestions)}
              className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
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
            className="flex-1 bg-background border border-border text-foreground rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/20 transition-all"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim()}
            className="bg-primary text-primary-foreground w-12 h-12 rounded-xl flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
