import React, { useState, useRef, useEffect } from 'react';
import { 
  Plus, 
  Send, 
  Image as ImageIcon, 
  Video, 
  FileText, 
  Palette, 
  Edit3, 
  X,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Attachment } from '../types';
import { cn } from '../lib/utils';

interface InputAreaProps {
  onSendMessage: (text: string, attachments: Attachment[]) => void;
  onGenerateImage: (prompt: string) => void;
  onEditImage: (prompt: string, attachment: Attachment) => void;
  isLoading: boolean;
}

export const InputArea: React.FC<InputAreaProps> = ({ 
  onSendMessage, 
  onGenerateImage, 
  onEditImage,
  isLoading 
}) => {
  const [text, setText] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [mode, setMode] = useState<'chat' | 'generate' | 'edit'>('chat');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, type: Attachment['type']) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = (event.target?.result as string).split(',')[1];
      const newAttachment: Attachment = {
        type,
        url: URL.createObjectURL(file),
        name: file.name,
        mimeType: file.type,
        data: base64
      };
      setAttachments(prev => [...prev, newAttachment]);
    };
    reader.readAsDataURL(file);
    setShowMenu(false);
  };

  const handleSend = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!text.trim() && attachments.length === 0) return;

    const currentText = text.trim();
    const currentAttachments = [...attachments];

    if (mode === 'generate') {
      onGenerateImage(currentText);
    } else if (mode === 'edit' && currentAttachments.length > 0) {
      onEditImage(currentText, currentAttachments[0]);
    } else {
      onSendMessage(currentText, currentAttachments);
    }

    // Reset local state
    setText('');
    setAttachments([]);
    setMode('chat');
    setShowMenu(false);
    
    // Maintain focus
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 10);
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [text]);

  return (
    <div className="max-w-4xl mx-auto w-full px-4 pb-8 pt-2">
      <div className="relative bg-white border border-gray-200 rounded-3xl shadow-lg transition-all duration-300 focus-within:border-gray-400 focus-within:shadow-xl">
        
        {/* Attachments Preview */}
        <AnimatePresence>
          {attachments.length > 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex flex-wrap gap-2 p-3 border-b border-gray-100"
            >
              {attachments.map((att, i) => (
                <div key={i} className="relative group">
                  {att.type === 'image' ? (
                    <img src={att.url} alt="preview" className="w-16 h-16 object-cover rounded-xl border border-gray-200" />
                  ) : (
                    <div className="w-16 h-16 flex items-center justify-center bg-gray-50 rounded-xl border border-gray-200">
                      <FileText className="w-6 h-6 text-gray-400" />
                    </div>
                  )}
                  <button 
                    onClick={() => removeAttachment(i)}
                    className="absolute -top-2 -right-2 bg-black text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-end p-2 gap-2">
          {/* Plus Button */}
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className={cn(
                "p-3 rounded-full hover:bg-gray-100 transition-all duration-300",
                showMenu && "rotate-45 bg-gray-100"
              )}
            >
              <Plus className="w-6 h-6 text-gray-600" />
            </button>

            <AnimatePresence>
              {showMenu && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: 10 }}
                  className="absolute bottom-full left-0 mb-4 bg-white border border-gray-100 rounded-2xl shadow-2xl p-2 min-w-[180px] z-50"
                >
                  <MenuButton icon={<ImageIcon />} label="إرسال صورة" onClick={() => {
                    setMode('chat');
                    fileInputRef.current?.setAttribute('accept', 'image/*');
                    fileInputRef.current?.click();
                  }} />
                  <MenuButton icon={<Video />} label="إرسال فيديو" onClick={() => {
                    setMode('chat');
                    fileInputRef.current?.setAttribute('accept', 'video/*');
                    fileInputRef.current?.click();
                  }} />
                  <MenuButton icon={<FileText />} label="إرسال ملف" onClick={() => {
                    setMode('chat');
                    fileInputRef.current?.setAttribute('accept', '*/*');
                    fileInputRef.current?.click();
                  }} />
                  <div className="h-px bg-gray-100 my-1" />
                  <MenuButton icon={<Palette />} label="إنشاء صورة" onClick={() => {
                    setMode('generate');
                    setShowMenu(false);
                  }} />
                  <MenuButton icon={<Edit3 />} label="تعديل صورة" onClick={() => {
                    setMode('edit');
                    fileInputRef.current?.setAttribute('accept', 'image/*');
                    fileInputRef.current?.click();
                  }} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Input Field */}
          <div className="flex-1 relative">
            {mode !== 'chat' && (
              <div className="absolute -top-8 left-0 text-xs font-medium text-gray-400 flex items-center gap-1">
                {mode === 'generate' ? 'وضع إنشاء الصور' : 'وضع تعديل الصور'}
                <button onClick={() => setMode('chat')} className="hover:text-black">
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              autoFocus
              placeholder={mode === 'generate' ? "صف الصورة التي تريد إنشاءها..." : "اكتب وارسل"}
              className="w-full bg-transparent border-none focus:ring-0 py-3 px-2 resize-none text-right placeholder:text-gray-400 min-h-[44px]"
              dir="rtl"
            />
          </div>

          {/* Send Button */}
          <button
            onClick={handleSend}
            disabled={isLoading || (!text.trim() && attachments.length === 0)}
            className={cn(
              "p-3 rounded-full transition-all duration-300 flex items-center justify-center",
              isLoading || (!text.trim() && attachments.length === 0) 
                ? "bg-gray-100 text-gray-300" 
                : "bg-black text-white hover:scale-105 active:scale-95"
            )}
          >
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <Send className="w-6 h-6 rotate-180" />
            )}
          </button>
        </div>
      </div>

      <input 
        type="file" 
        ref={fileInputRef} 
        className="hidden" 
        onChange={(e) => {
          const type = e.target.accept.includes('image') ? 'image' : e.target.accept.includes('video') ? 'video' : 'file';
          handleFileSelect(e, type);
        }} 
      />
    </div>
  );
};

const MenuButton = ({ icon, label, onClick }: { icon: React.ReactNode, label: string, onClick: () => void }) => (
  <button
    onClick={onClick}
    className="w-full flex items-center justify-end gap-3 px-4 py-2.5 hover:bg-gray-50 rounded-xl transition-colors text-right text-gray-700"
  >
    <span className="text-sm font-medium">{label}</span>
    <span className="text-gray-400">{icon}</span>
  </button>
);
