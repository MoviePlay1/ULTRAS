import { useState, useEffect, useRef } from 'react';
import { Menu as MenuIcon, Plus, MessageSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  onAuthStateChanged, 
  signInAnonymously 
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  deleteDoc,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { auth, db, OperationType, handleFirestoreError } from './lib/firebase';
import { Sidebar } from './components/Sidebar';
import { MessageItem } from './components/MessageItem';
import { InputArea } from './components/InputArea';
import { Chat, Message, UserProfile, Attachment } from './types';
import { sendMessageToAI, generateImage, editImage } from './services/gemini';
import { cn } from './lib/utils';

export default function App() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string>('');
  const [userProfile, setUserProfile] = useState<UserProfile>({ uid: '', name: '', avatar: '' });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const currentChat = chats.find(c => c.id === currentChatId);

  // Auth initialization
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (user) {
          // User is signed in
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            setUserProfile(userDoc.data() as UserProfile);
          } else {
            const newProfile: UserProfile = {
              uid: user.uid,
              name: `مستخدم ${user.uid.slice(0, 4)}`,
              avatar: ''
            };
            await setDoc(doc(db, 'users', user.uid), newProfile);
            setUserProfile(newProfile);
          }
          setIsAuthReady(true);
        } else {
          // Sign in anonymously
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Auth initialization error:", error);
        // Fallback to allow app to load even if profile fetch fails
        if (auth.currentUser) {
          setUserProfile({
            uid: auth.currentUser.uid,
            name: `مستخدم ${auth.currentUser.uid.slice(0, 4)}`,
            avatar: ''
          });
        }
        setIsAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  // Sync Chats
  useEffect(() => {
    if (!isAuthReady || !userProfile.uid) return;

    const q = query(
      collection(db, 'chats'),
      where('uid', '==', userProfile.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatsData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
        messages: [] // Messages will be loaded separately
      })) as Chat[];
      setChats(chatsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chats');
    });

    return () => unsubscribe();
  }, [isAuthReady, userProfile.uid]);

  // Sync Messages for current chat
  useEffect(() => {
    if (!isAuthReady || !currentChatId) return;

    const q = query(
      collection(db, `chats/${currentChatId}/messages`),
      orderBy('timestamp', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const messagesData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      })) as Message[];
      
      setChats(prev => prev.map(c => 
        c.id === currentChatId ? { ...c, messages: messagesData } : c
      ));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `chats/${currentChatId}/messages`);
    });

    return () => unsubscribe();
  }, [isAuthReady, currentChatId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentChat?.messages]);

  const handleNewChat = async () => {
    if (!userProfile.uid) return;
    
    try {
      const newChatRef = doc(collection(db, 'chats'));
      const newChat: any = {
        uid: userProfile.uid,
        title: 'دردشة جديدة',
        createdAt: Date.now()
      };
      await setDoc(newChatRef, newChat);
      setCurrentChatId(newChatRef.id);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'chats');
    }
  };

  const handleSendMessage = async (text: string, attachments: Attachment[]) => {
    if (!userProfile.uid) return;

    let chatId = currentChatId;
    setIsLoading(true);
    try {
      if (!chatId) {
        const newChatRef = doc(collection(db, 'chats'));
        const newChat: any = {
          uid: userProfile.uid,
          title: text.slice(0, 30) || 'دردشة جديدة',
          createdAt: Date.now()
        };
        await setDoc(newChatRef, newChat);
        chatId = newChatRef.id;
        setCurrentChatId(chatId);
      }

      // 1. Prepare message for AI (with base64 data)
      const userMessageForAI: Message = {
        id: Date.now().toString(),
        role: 'user',
        content: text,
        attachments: attachments,
        timestamp: Date.now()
      };

      // 2. Prepare message for Firestore (WITHOUT large base64 data to avoid 1MB limit)
      const userMessageForDB: any = {
        role: 'user',
        content: text,
        attachments: attachments.map(a => ({
          type: a.type,
          url: a.url,
          name: a.name,
          mimeType: a.mimeType
          // data is NOT saved to DB
        })),
        timestamp: Date.now()
      };

      await addDoc(collection(db, `chats/${chatId}/messages`), userMessageForDB);

      // Update chat title if it's the first message
      const chat = chats.find(c => c.id === chatId);
      if (chat && (chat.title === 'دردشة جديدة' || !chat.title)) {
        await setDoc(doc(db, 'chats', chatId), { title: text.slice(0, 30) }, { merge: true });
      }

      // 3. Get AI Response
      const history = [...(chat?.messages || []), userMessageForAI];
      const aiResponse = await sendMessageToAI(history);
      
      const modelMessage: any = {
        role: 'model',
        content: aiResponse || '',
        timestamp: Date.now()
      };

      await addDoc(collection(db, `chats/${chatId}/messages`), modelMessage);
    } catch (error) {
      console.error("Send error:", error);
      handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateImage = async (prompt: string) => {
    if (!userProfile.uid) return;

    let chatId = currentChatId;
    try {
      if (!chatId) {
        const newChatRef = doc(collection(db, 'chats'));
        await setDoc(newChatRef, {
          uid: userProfile.uid,
          title: 'إنشاء صورة',
          createdAt: Date.now()
        });
        chatId = newChatRef.id;
        setCurrentChatId(chatId);
      }

      const userMessage: any = {
        role: 'user',
        content: `أنشئ صورة: ${prompt}`,
        timestamp: Date.now()
      };
      await addDoc(collection(db, `chats/${chatId}/messages`), userMessage);

      setIsLoading(true);
      const imageUrl = await generateImage(prompt);
      const modelMessage: any = {
        role: 'model',
        content: "تم إنشاء الصورة بنجاح!",
        attachments: [{
          type: 'image',
          url: imageUrl,
          name: 'generated-image.png',
          mimeType: 'image/png'
        }],
        timestamp: Date.now()
      };

      await addDoc(collection(db, `chats/${chatId}/messages`), modelMessage);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditImage = async (prompt: string, attachment: Attachment) => {
    if (!userProfile.uid) return;

    let chatId = currentChatId;
    try {
      if (!chatId) {
        const newChatRef = doc(collection(db, 'chats'));
        await setDoc(newChatRef, {
          uid: userProfile.uid,
          title: 'تعديل صورة',
          createdAt: Date.now()
        });
        chatId = newChatRef.id;
        setCurrentChatId(chatId);
      }

      const userMessage: any = {
        role: 'user',
        content: `عدل هذه الصورة: ${prompt}`,
        attachments: [attachment],
        timestamp: Date.now()
      };
      await addDoc(collection(db, `chats/${chatId}/messages`), userMessage);

      setIsLoading(true);
      const editedUrl = await editImage(attachment.data || "", attachment.mimeType, prompt);
      const modelMessage: any = {
        role: 'model',
        content: "تم تعديل الصورة بنجاح!",
        attachments: [{
          type: 'image',
          url: editedUrl,
          name: 'edited-image.png',
          mimeType: 'image/png'
        }],
        timestamp: Date.now()
      };

      await addDoc(collection(db, `chats/${chatId}/messages`), modelMessage);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteChat = async (id: string) => {
    try {
      // Note: Subcollections are not deleted automatically in Firestore client SDK
      // For a production app, you'd use a Cloud Function or delete messages first
      await deleteDoc(doc(db, 'chats', id));
      if (currentChatId === id) {
        setCurrentChatId('');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `chats/${id}`);
    }
  };

  const handleUpdateProfile = async (profile: UserProfile) => {
    try {
      await setDoc(doc(db, 'users', userProfile.uid), {
        ...profile,
        updatedAt: Date.now()
      }, { merge: true });
      setUserProfile(profile);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
    }
  };

  if (!isAuthReady) {
    return (
      <div className="h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 bg-black rounded-2xl flex items-center justify-center animate-pulse">
            <span className="text-white text-xl font-bold">UC</span>
          </div>
          <p className="text-gray-400 font-medium">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-white overflow-hidden">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        chats={chats}
        currentChatId={currentChatId}
        onSelectChat={setCurrentChatId}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        userProfile={userProfile}
        onUpdateProfile={handleUpdateProfile}
      />

      <main className="flex-1 flex flex-col relative h-full">
        {/* Header */}
        <header className="h-20 flex items-center justify-between px-6 border-b border-gray-50 bg-white/80 backdrop-blur-md sticky top-0 z-30">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="p-3 hover:bg-gray-100 rounded-2xl transition-all"
          >
            <MenuIcon className="w-6 h-6" />
          </button>

          <div className="flex items-center gap-3">
            <span className="font-black text-2xl tracking-tighter">ULTRA Chat</span>
            <div className="w-10 h-10 bg-black rounded-xl flex items-center justify-center shadow-lg">
              <span className="text-white text-sm font-bold">UC</span>
            </div>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto px-4 py-8">
          <div className="max-w-4xl mx-auto">
            {!currentChatId || (currentChat && currentChat.messages.length === 0) ? (
              <div className="h-[60vh] flex flex-col items-center justify-center text-center space-y-6">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-24 h-24 bg-black rounded-[32px] flex items-center justify-center shadow-2xl mb-4"
                >
                  <span className="text-white text-3xl font-bold">UC</span>
                </motion.div>
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                >
                  <h1 className="text-4xl font-black tracking-tight mb-2">مرحباً بك في ULTRA Chat</h1>
                  <p className="text-gray-400 text-lg">ابدأ الدردشة الآن.. ذكاء اصطناعي متطور بين يديك</p>
                </motion.div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl mt-12">
                  <QuickAction 
                    title="إنشاء صورة" 
                    desc="حول كلماتك إلى لوحات فنية" 
                    onClick={() => handleGenerateImage("منظر طبيعي خيالي لمدينة مستقبلية")} 
                  />
                  <QuickAction 
                    title="تحليل الملفات" 
                    desc="ارفع ملفاً واطلب تلخيصه أو شرحه" 
                    onClick={() => setIsSidebarOpen(true)}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {currentChat?.messages.map((msg) => (
                  <MessageItem key={msg.id} message={msg} userProfile={userProfile} />
                ))}
                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex gap-4 mb-8"
                  >
                    <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center">
                      <span className="text-white text-xs font-bold">UC</span>
                    </div>
                    <div className="bg-gray-50 rounded-2xl p-4 shadow-sm">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce" />
                        <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce [animation-delay:0.2s]" />
                        <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce [animation-delay:0.4s]" />
                      </div>
                    </div>
                  </motion.div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Input Area */}
        <InputArea 
          onSendMessage={handleSendMessage} 
          onGenerateImage={handleGenerateImage}
          onEditImage={handleEditImage}
          isLoading={isLoading} 
        />
      </main>
    </div>
  );
}

const QuickAction = ({ title, desc, onClick }: { title: string, desc: string, onClick: () => void }) => (
  <button
    onClick={onClick}
    className="p-6 bg-gray-50 border border-gray-100 rounded-3xl text-right hover:bg-gray-100 transition-all group"
  >
    <h3 className="font-bold text-lg mb-1 group-hover:text-black">{title}</h3>
    <p className="text-sm text-gray-400">{desc}</p>
  </button>
);
