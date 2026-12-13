import type { Counts, Message } from "@/types/message";
import { acknowledgeDelivered } from "@/services/conversationApi";

// Live events may overtake a REST response. Never move receipt counts backwards.
export function withCounts(m: Message, next: Counts): Message {
  const old = m.receipt_counts;
  const read = Math.max(old.read, next.read);
  const delivered = Math.max(old.delivered, next.delivered);
  const total = next.total;
  return {
    ...m,
    receipt_counts: { total, read, delivered },
    status:
      total && read === total
        ? "READ"
        : total && delivered === total
          ? "DELIVERED"
          : "SENT",
  };
}
export function merge(old: Message[], incoming: Message[]) {
  const byId = new Map(old.map((m) => [m.id, m]));
  for (const m of incoming) {
    const previous = byId.get(m.id);
    byId.set(m.id, previous ? withCounts(m, previous.receipt_counts) : m);
  }
  return [...byId.values()].sort((a, b) => a.sequence - b.sequence);
}
export async function deliver(id: string, messages: Message[]) {
  const ids = messages.filter((m) => m.can_acknowledge).map((m) => m.id);
  for (let i = 0; i < ids.length; i += 100)
    await acknowledgeDelivered(id, ids.slice(i, i + 100));
}
