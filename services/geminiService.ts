import api from './api';
import { Message } from '../types';

export interface BotChatResponse {
  reply: string;
  message: Message;
}

export const getGeminiResponse = async (conversationId: string, prompt: string): Promise<BotChatResponse> => {
  const { data } = await api.post('/ai/chat', { conversationId, prompt });
  return data;
};
