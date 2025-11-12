import React, { useState, useRef, useEffect } from "react";
import Header from "../../components/Header";
import { FiSend, FiUser, FiMessageSquare, FiChevronDown, FiZap, FiClock } from "react-icons/fi";
import { ImSpinner8 } from "react-icons/im";

const Chatbot = () => {
  const [messages, setMessages] = useState([
    {
      text: "Hello! I'm your chatbot assistant. How can I help you today?",
      sender: "bot",
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    // Add user message to chat
    const userMessage = { 
      text: inputText, 
      sender: "user", 
      timestamp: new Date() 
    };
    setMessages((prev) => [...prev, userMessage]);
    setInputText("");
    setIsLoading(true);
    setIsTyping(true);

    try {
      // Simulate typing delay for better UX
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Send to chatbot API
      const response = await fetch("http://127.0.0.1:8000/chatbot/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({ text: inputText }),
      });

      const data = await response.json();
      console.log("API Response:", data);
      setMessages((prev) => [...prev, { 
        text: data.response, 
        sender: "bot", 
        timestamp: new Date() 
      }]);
    } catch (error) {
      console.error("Error:", error);
      setMessages((prev) => [
        ...prev,
        {
          text: "Sorry, I encountered an error. Please try again later.",
          sender: "bot",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
      setIsTyping(false);
    }
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const quickQuestions = [
    "Explain binary search trees",
    "What's the time complexity of quicksort?",
    "How to prepare for coding interviews?",
    "Difference between TCP and UDP",
    "Best practices for React development"
  ];

  return (
    <>
      <Header />
      <div
  className="min-h-screen bg-cover bg-center text-gray-100"
  style={{ backgroundImage: "url('https://images.pexels.com/photos/956981/milky-way-starry-sky-night-sky-star-956981.jpeg')" }}
>
        <div className="container mx-auto px-4 py-8 max-w-4xl">
          {/* Header Section */}
          <div className="text-center mb-8 mt-[50px]">
            <div className="inline-flex items-center space-x-3 bg-gray-800/50 backdrop-blur-lg rounded-2xl px-6 py-4 border border-gray-700/50">
              <div className="p-2 bg-indigo-600 rounded-xl">
                <FiMessageSquare className="text-2xl text-white" />
              </div>
              <div className="text-left">
                <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                  AI Assistant
                </h1>
                <p className="text-gray-400 text-sm">Powered by advanced AI technology</p>
              </div>
            </div>
          </div>

          {/* Chat Container */}
          <div className="bg-gray-800/60 backdrop-blur-xl rounded-3xl shadow-2xl border border-gray-700/50 h-[70vh] flex flex-col transform transition-all duration-300 hover:shadow-2xl">
            {/* Chat Header */}
            <div className="p-4 border-b border-gray-700/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <div className="w-3 h-3 bg-green-400 rounded-full absolute -right-1 -top-1 ring-2 ring-gray-800"></div>
                    <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl">
                      <FiMessageSquare className="text-xl text-white" />
                    </div>
                  </div>
                  <div>
                    <h2 className="font-semibold text-white">Chat Assistant</h2>
                    <p className="text-gray-400 text-sm">
                      {isTyping ? "Typing..." : "Online • Ready to help"}
                    </p>
                  </div>
                </div>
                <button className="p-2 hover:bg-gray-700/50 rounded-xl transition-colors">
                  <FiChevronDown className="text-gray-400" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
              <div className="space-y-6">
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`flex ${
                      message.sender === "user" ? "justify-end" : "justify-start"
                    } animate-fade-in`}
                  >
                    <div
                      className={`max-w-3/4 rounded-3xl px-5 py-4 relative group ${
                        message.sender === "user"
                          ? "bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-br-none shadow-lg"
                          : "bg-gray-700/80 backdrop-blur-sm rounded-bl-none border border-gray-600/30"
                      } transform transition-transform duration-200 hover:scale-[1.02]`}
                    >
                      <div className="flex items-start space-x-3">
                        <div
                          className={`p-2 rounded-full shadow-lg ${
                            message.sender === "user"
                              ? "bg-indigo-500"
                              : "bg-gray-600"
                          }`}
                        >
                          {message.sender === "user" ? (
                            <FiUser className="text-white text-sm" />
                          ) : (
                            <FiMessageSquare className="text-white text-sm" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="whitespace-pre-wrap text-gray-100 leading-relaxed">
                            {message.text}
                          </p>
                          <div className={`flex ${message.sender === "user" ? "justify-end" : "justify-start"} mt-2`}>
                            <span className="text-xs text-gray-400 flex items-center space-x-1">
                              <FiClock className="text-xs" />
                              <span>{formatTime(message.timestamp)}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Message decoration */}
                      <div className={`absolute bottom-0 w-4 h-4 ${
                        message.sender === "user" 
                          ? "bg-indigo-600 -right-4 rounded-br-xl" 
                          : "bg-gray-700/80 -left-4 rounded-bl-xl"
                      }`}></div>
                    </div>
                  </div>
                ))}
                
                {isLoading && (
                  <div className="flex justify-start animate-pulse">
                    <div className="bg-gray-700/80 rounded-3xl rounded-bl-none px-5 py-4 border border-gray-600/30">
                      <div className="flex items-center space-x-3">
                        <div className="p-2 rounded-full bg-gray-600 shadow-lg">
                          <FiMessageSquare className="text-white text-sm" />
                        </div>
                        <div className="flex space-x-1">
                          <div className="flex space-x-1">
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input Area */}
            <div className="p-6 border-t border-gray-700/50 bg-gray-800/40 backdrop-blur-lg">
              <form onSubmit={handleSubmit} className="flex space-x-3">
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Ask me anything about technology..."
                    className="w-full bg-gray-700/50 border border-gray-600/30 rounded-2xl px-6 py-4 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 backdrop-blur-sm placeholder-gray-400 transition-all duration-200"
                    disabled={isLoading}
                  />
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                    <FiZap className="text-gray-400 text-sm" />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isLoading || !inputText.trim()}
                  className={`p-4 rounded-2xl transition-all duration-200 transform ${
                    isLoading || !inputText.trim()
                      ? "bg-gray-700/50 text-gray-500 cursor-not-allowed scale-95"
                      : "bg-gradient-to-br from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl hover:scale-105"
                  }`}
                >
                  {isLoading ? (
                    <ImSpinner8 className="animate-spin text-xl" />
                  ) : (
                    <FiSend className="text-xl" />
                  )}
                </button>
              </form>
              
              {/* Quick Questions */}
              <div className="mt-4">
                <div className="flex overflow-x-auto pb-2 space-x-2 custom-scrollbar">
                  {quickQuestions.map((question, index) => (
                    <button
                      key={index}
                      onClick={() => setInputText(question)}
                      disabled={isLoading}
                      className="flex-shrink-0 px-4 py-2 bg-gray-700/30 hover:bg-gray-700/60 rounded-full text-xs text-gray-300 border border-gray-600/30 backdrop-blur-sm transition-all duration-200 hover:scale-105 whitespace-nowrap"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Features Section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
            <div className="bg-gray-800/40 backdrop-blur-lg rounded-2xl p-4 border border-gray-700/30 text-center">
              <div className="inline-flex p-3 bg-indigo-600/20 rounded-xl mb-2">
                <FiZap className="text-indigo-400 text-xl" />
              </div>
              <h3 className="font-semibold text-white mb-1">Fast Responses</h3>
              <p className="text-gray-400 text-sm">Get instant AI-powered answers</p>
            </div>
            <div className="bg-gray-800/40 backdrop-blur-lg rounded-2xl p-4 border border-gray-700/30 text-center">
              <div className="inline-flex p-3 bg-purple-600/20 rounded-xl mb-2">
                <FiMessageSquare className="text-purple-400 text-xl" />
              </div>
              <h3 className="font-semibold text-white mb-1">24/7 Available</h3>
              <p className="text-gray-400 text-sm">Always here to help you</p>
            </div>
            <div className="bg-gray-800/40 backdrop-blur-lg rounded-2xl p-4 border border-gray-700/30 text-center">
              <div className="inline-flex p-3 bg-green-600/20 rounded-xl mb-2">
                <FiUser className="text-green-400 text-xl" />
              </div>
              <h3 className="font-semibold text-white mb-1">Smart Learning</h3>
              <p className="text-gray-400 text-sm">Adapts to your needs</p>
            </div>
          </div>
        </div>

        {/* Custom Scrollbar Styles */}
        <style jsx>{`
          .custom-scrollbar::-webkit-scrollbar {
            width: 6px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: rgba(75, 85, 99, 0.3);
            border-radius: 10px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background: rgba(139, 92, 246, 0.5);
            border-radius: 10px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: rgba(139, 92, 246, 0.7);
          }
          .animate-fade-in {
            animation: fadeIn 0.3s ease-in-out;
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}</style>
      </div>
    </>
  );
};

export default Chatbot;