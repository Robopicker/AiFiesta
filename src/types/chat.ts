export type MessageSender = 'user' | 'bot';

export type Message = {
  id: string;
  text: string;
  sender: MessageSender;
  timestamp: number;
  /** True while the bot is still streaming tokens into this message. */
  streaming?: boolean;
};

export const ACCENT = '#6C63FF';
