import React, { useState } from 'react';
import { 
  Menu, 
  Plus, 
  MessageSquare, 
  Trash2, 
  Settings, 
  User, 
  Camera,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Chat, UserProfile } from '../types';
import { cn } from '../lib/utils';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  chats: Chat[];
  currentChatId: string;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
  userProfile: UserProfile;
  onUpdateProfile: (profile: UserProfile) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  chats,
  currentChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  userProfile,
  onUpdateProfile
}) => {
  const [showSettings, setShowSettings] = useState(false);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        onUpdateProfile({ ...userProfile, avatar: event.target?.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
            />

            {/* Sidebar Content */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-80 bg-white border-l border-gray-100 shadow-2xl z-50 flex flex-col"
            >
              {/* Header */}
              <div className="p-6 flex items-center justify-between border-b border-gray-50">
                <button onClick={onClose} className="lg:hidden p-2 hover:bg-gray-100 rounded-full">
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-xl tracking-tighter">ULTRA Chat</span>
                  <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
                    <span className="text-white text-xs font-bold">UC</span>
                  </div>
                </div>
              </div>

              {/* New Chat Button */}
              <div className="p-4">
                <button
                  onClick={() => {
                    onNewChat();
                    onClose();
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-black text-white py-3 rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-lg"
                >
                  <Plus className="w-5 h-5" />
                  <span className="font-medium">دردشة جديدة</span>
                </button>
              </div>

              {/* Chat History */}
              <div className="flex-1 overflow-y-auto px-4 py-2 space-y-2">
                <p className="text-xs font-bold text-gray-400 px-2 mb-4 uppercase tracking-widest">سجل الدردشات</p>
                {chats.length === 0 ? (
                  <div className="text-center py-10 text-gray-400">
                    <MessageSquare className="w-10 h-10 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">لا توجد دردشات بعد</p>
                  </div>
                ) : (
                  chats.map((chat) => (
                    <div
                      key={chat.id}
                      className={cn(
                        "group flex items-center gap-3 p-3 rounded-2xl transition-all cursor-pointer",
                        currentChatId === chat.id 
                          ? "bg-gray-100 text-black" 
                          : "hover:bg-gray-50 text-gray-600"
                      )}
                      onClick={() => {
                        onSelectChat(chat.id);
                        onClose();
                      }}
                    >
                      <MessageSquare className="w-5 h-5 flex-shrink-0 opacity-50" />
                      <span className="flex-1 truncate text-sm font-medium text-right">
                        {chat.title || "دردشة جديدة"}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteChat(chat.id);
                        }}
                        className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-500 rounded-lg transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Footer / Settings */}
              <div className="p-4 border-t border-gray-50">
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-gray-50 transition-all"
                >
                  <Settings className="w-5 h-5 text-gray-400" />
                  <span className="flex-1 text-right text-sm font-medium">الإعدادات</span>
                  <div className="w-8 h-8 rounded-full bg-gray-100 overflow-hidden border border-gray-200">
                    {userProfile.avatar ? (
                      <img src={userProfile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-full h-full p-1.5 text-gray-400" />
                    )}
                  </div>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-md rounded-[32px] p-8 shadow-2xl"
            >
              <h2 className="text-2xl font-bold text-center mb-8">إعدادات الملف الشخصي</h2>
              
              <div className="flex flex-col items-center gap-6">
                <div className="relative group">
                  <div className="w-24 h-24 rounded-full bg-gray-100 overflow-hidden border-2 border-gray-100 shadow-inner">
                    {userProfile.avatar ? (
                      <img src={userProfile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-full h-full p-6 text-gray-300" />
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 bg-black text-white p-2 rounded-full cursor-pointer hover:scale-110 transition-transform shadow-lg">
                    <Camera className="w-4 h-4" />
                    <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} />
                  </label>
                </div>

                <div className="w-full space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mr-2">الاسم</label>
                  <input
                    type="text"
                    value={userProfile.name}
                    onChange={(e) => onUpdateProfile({ ...userProfile, name: e.target.value })}
                    placeholder="أدخل اسمك..."
                    className="w-full bg-gray-50 border-none rounded-2xl py-4 px-6 text-right focus:ring-2 focus:ring-black transition-all"
                    dir="rtl"
                  />
                </div>

                <button
                  onClick={() => setShowSettings(false)}
                  className="w-full bg-black text-white py-4 rounded-2xl font-bold hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl mt-4"
                >
                  حفظ التغييرات
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
