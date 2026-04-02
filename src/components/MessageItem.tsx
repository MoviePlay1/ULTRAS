import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Download, Copy, Check, User } from 'lucide-react';
import { motion } from 'motion/react';
import { format } from 'date-fns';
import { Message, UserProfile } from '../types';
import { cn } from '../lib/utils';

interface MessageItemProps {
  message: Message;
  userProfile: UserProfile;
}

export const MessageItem: React.FC<MessageItemProps> = ({ message, userProfile }) => {
  const isModel = message.role === 'model';
  const [copied, setCopied] = React.useState(false);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const hasImage = message.attachments?.some(a => a.type === 'image');
  const imageAttachment = message.attachments?.find(a => a.type === 'image');

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex w-full gap-3 mb-6",
        isModel ? "flex-row" : "flex-row-reverse"
      )}
    >
      {/* Avatar */}
      <div className="flex-shrink-0 mt-1">
        <div className={cn(
          "w-9 h-9 rounded-lg flex items-center justify-center overflow-hidden border transition-all",
          isModel ? "bg-slate-400 border-slate-400" : "bg-slate-400 border-slate-400"
        )}>
          {isModel ? (
            <span className="text-white text-sm font-bold">UC</span>
          ) : userProfile.avatar ? (
            <img src={userProfile.avatar} alt="User" className="w-full h-full object-cover" />
          ) : (
            <span className="text-white text-sm font-bold">
              {userProfile.name ? userProfile.name[0].toLowerCase() : 't'}
            </span>
          )}
        </div>
      </div>

      {/* Content Container */}
      <div className={cn(
        "flex flex-col max-w-[85%] sm:max-w-[70%]",
        isModel ? "items-start" : "items-end"
      )}>
        {/* Special Layout for Image Messages */}
        {hasImage ? (
          <div className={cn("flex flex-col", isModel ? "items-start" : "items-end")}>
            <div className="bg-black rounded-[2.5rem] p-5 shadow-2xl overflow-hidden flex flex-col gap-4 w-full max-w-[350px] sm:max-w-[400px]">
              <div className="relative rounded-[1.8rem] overflow-hidden bg-white flex items-center justify-center">
                <img 
                  src={imageAttachment?.url} 
                  alt="attachment" 
                  className="w-full h-auto object-contain"
                />
              </div>
              {message.content && (
                <div className="px-2 pb-1 text-center" dir="rtl">
                  <p className="text-white text-lg font-medium leading-relaxed">
                    {message.content}
                  </p>
                </div>
              )}
            </div>
            <span className="text-[10px] text-gray-400 mt-2 px-2 uppercase font-medium">
              {format(message.timestamp, 'p')}
            </span>
          </div>
        ) : (
          /* Standard Bubble for Text-only or other files */
          <div className="flex flex-col items-end">
            <div className={cn(
              "rounded-2xl p-4 shadow-sm",
              isModel ? "bg-gray-100 text-gray-800" : "bg-black text-white"
            )}>
              {/* Other Attachments (Files/Videos) */}
              {message.attachments && message.attachments.length > 0 && !hasImage && (
                <div className="flex flex-col gap-3 mb-3">
                  {message.attachments.map((att, i) => (
                    <div key={i} className="rounded-xl overflow-hidden border border-white/10">
                      {att.type === 'file' && (
                        <div className="flex items-center gap-3 p-3 bg-white/5">
                          <div className="p-2 bg-white/10 rounded-lg">
                            <Download className="w-5 h-5" />
                          </div>
                          <div className="flex-1 overflow-hidden">
                            <p className="text-sm font-medium truncate">{att.name}</p>
                            <p className="text-xs opacity-50">{att.mimeType}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Text Content */}
              <div className="markdown-body" dir="rtl">
                <ReactMarkdown
                  components={{
                    code({ node, inline, className, children, ...props }: any) {
                      const match = /language-(\w+)/.exec(className || '');
                      const codeString = String(children).replace(/\n$/, '');
                      
                      if (!inline && match) {
                        return (
                          <div className="relative group">
                            <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                              <button
                                onClick={() => handleCopy(codeString)}
                                className="p-1.5 bg-white/10 hover:bg-white/20 text-white rounded-md transition-colors"
                              >
                                {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                              </button>
                            </div>
                            <pre className={className} {...props}>
                              <code>{children}</code>
                            </pre>
                          </div>
                        );
                      }
                      return <code className={className} {...props}>{children}</code>;
                    }
                  }}
                >
                  {message.content}
                </ReactMarkdown>
              </div>
            </div>
            <span className="text-[10px] text-gray-400 mt-1 mr-2 uppercase">
              {format(message.timestamp, 'p')}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
};
