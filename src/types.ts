export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  attachments?: Attachment[];
}

export interface Attachment {
  type: 'image' | 'video' | 'file';
  url: string;
  name: string;
  mimeType: string;
  data?: string; // base64 for AI processing
}

export interface Chat {
  id: string;
  uid: string;
  title: string;
  messages: Message[];
  createdAt: number;
}

export interface UserProfile {
  uid: string;
  name: string;
  avatar: string;
}
