import React, { useState, useRef, useEffect } from 'react';

// A simple type for our message objects
interface Message {
  id: number;
  text: string;
  sender: 'user' | 'ai';
}

const ChatPage = () => {
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, text: "Hello! I'm MindCare's AI assistant. How are you feeling today?", sender: 'ai' },
    { id: 2, text: "I've been feeling a bit overwhelmed with my classes.", sender: 'user' },
    { id: 3, text: "I understand. It's common to feel that way. Can you tell me more about what's causing the stress?", sender: 'ai' },
  ]);
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<null | HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = () => {
    if (inputText.trim() === '') return;

    const newUserMessage: Message = {
      id: messages.length + 1,
      text: inputText,
      sender: 'user',
    };

    setMessages([...messages, newUserMessage]);
    setInputText('');

    // Simulate AI response
    setTimeout(() => {
      const aiResponse: Message = {
        id: messages.length + 3, // Ensure unique ID
        text: "Thanks for sharing. Let's explore some ways to manage that.",
        sender: 'ai',
      };
      setMessages(prevMessages => [...prevMessages, aiResponse]);
    }, 1000);
  };

  return (
    // This is the main container for the chat page.
    // 'flex flex-col' creates a vertical layout.
    // 'h-full' makes it take up the full height of its parent. For a mobile-first PWA,
    // this parent is likely the main app container which would be set to the screen height.
    <div className="flex flex-col h-full bg-gray-100">
      
      {/* Chat Messages Area */}
      {/* 'flex-1' is crucial. It makes this div expand to fill all available
          vertical space, pushing the input form to the bottom. */}
      {/* 'overflow-y-auto' enables vertical scrolling for when messages exceed the screen height. */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl ${
                message.sender === 'user'
                  ? 'bg-blue-500 text-white rounded-br-lg'
                  : 'bg-white text-gray-800 rounded-bl-lg shadow-sm'
              }`}
            >
              <p>{message.text}</p>
            </div>
          </div>
        ))}
        {/* This empty div is a target for auto-scrolling to the latest message */}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input Form */}
      {/* This container sticks to the bottom because of the flexbox layout. */}
      <div className="bg-white p-4 border-t">
        <div className="flex items-center max-w-4xl mx-auto">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type a message..."
            className="flex-grow w-full px-4 py-2 bg-gray-100 border border-transparent rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <button
            onClick={handleSend}
            className="ml-3 flex-shrink-0 bg-blue-500 text-white w-12 h-12 rounded-full flex items-center justify-center hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;