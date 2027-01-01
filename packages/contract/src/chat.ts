import { z } from "zod";
import { Id, OrderNumber, PageQuery, Store, Waktu } from "./common.ts";

// Tahap 2. Masih draf: sepakati ulang sebelum dikerjakan.
export const ChatStatus = z.enum(["bot", "antrean", "ditangani", "selesai"]);
export const ChatInput = z.object({ store: Store.nullable(), orderNumber: OrderNumber.optional() });
export const Chat = z.object({
  id: Id,
  store: Store.nullable(),
  status: ChatStatus,
  adminName: z.string().nullable(),
  createdAt: Waktu,
});
export const ChatMessage = z.object({
  id: Id,
  from: z.enum(["pembeli", "faq", "ai", "admin", "sistem"]),
  text: z.string(),
  at: Waktu,
});
export const MessageInput = z.object({ text: z.string().min(1).max(2000) });
export const MessagesQuery = z.object({ after: Id.optional() });
export const RatingInput = z.object({ score: z.int().min(1).max(5), comment: z.string().optional() });
export const AdminChat = Chat.extend({
  buyerName: z.string(),
  queuedAt: Waktu.nullable(),
  lastMessage: z.string(),
});
export const AdminChatQuery = PageQuery.extend({ view: z.enum(["antrean", "milik_saya", "selesai"]) });
export const TransferInput = z.object({ adminId: Id.nullable() });
export const PresenceInput = z.object({ online: z.boolean() });
export const AdminStats = z.object({
  adminId: Id,
  name: z.string(),
  chatsHandled: z.int().min(0),
  firstReplySeconds: z.number().nullable(),
  nextReplySeconds: z.number().nullable(),
  rating: z.number().min(1).max(5).nullable(),
  chatToOrderRate: z.number().min(0).max(1).nullable(),
  score: z.number().min(0).max(100).nullable(),
});
export const FaqInput = z.object({ question: z.string().min(1), answer: z.string().min(1), active: z.boolean() });
export const Faq = FaqInput.extend({ id: Id });
