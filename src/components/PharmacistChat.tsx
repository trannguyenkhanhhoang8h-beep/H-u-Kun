import React, { useState } from 'react';
import { Send, Loader2 } from 'lucide-react';
import type {
  DrugInteractionItem,
  PatientContext,
  PharmacistChatMessage,
  StandardizedDrug,
} from '../types/pharmacology';

interface PharmacistChatProps {
  drugs: StandardizedDrug[];
  interactions: DrugInteractionItem[];
  patientContext?: PatientContext;
}

const QUICK_QUESTIONS = [
  'Đề xuất phương án thay thế thuốc ít tương tác nhất trong đơn này?',
  'Giải thích chi tiết hơn cơ chế dược động học / dược lực học ở mức độ sinh viên Dược?',
  'Cần dặn dò bệnh nhân những dấu hiệu cảnh báo sớm nào tại nhà?',
];

export const PharmacistChat: React.FC<PharmacistChatProps> = ({
  drugs,
  interactions,
  patientContext,
}) => {
  const [messages, setMessages] = useState<PharmacistChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: PharmacistChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          drugs,
          interactions,
          patientContext,
        }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể gửi câu hỏi tới Dược sĩ AI.');
      }

      const botMsg: PharmacistChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer || '',
        timestamp: new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Trao đổi thêm với Dược sĩ Lâm sàng AI
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Đặt câu hỏi về thuốc thay thế, chỉnh liều theo eGFR hoặc đào sâu cơ chế tương tác cho ca bệnh này.
        </p>
      </div>

      {/* Quick study prompts */}
      <div className="flex flex-wrap gap-2 mb-4">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isLoading}
            onClick={() => sendQuestion(q)}
            className="text-left text-xs px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation thread */}
      {messages.length > 0 && (
        <div className="space-y-3 mb-4 max-h-96 overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`p-3.5 rounded-lg border text-sm ${
                msg.role === 'user'
                  ? 'bg-slate-50 border-slate-200 text-slate-900'
                  : 'bg-blue-50/40 border-blue-200 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
                <span className="font-semibold text-slate-700">
                  {msg.role === 'user' ? 'Sinh viên Dược' : 'Dược sĩ Lâm sàng AI'}
                </span>
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
              </div>
              <div className="whitespace-pre-line leading-relaxed">{msg.content}</div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mb-3 p-2.5 rounded border border-red-200 bg-red-50 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Input form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhập câu hỏi chuyên môn về đơn thuốc này..."
          disabled={isLoading}
          className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F4C81] focus:border-transparent"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-[#0F4C81] hover:bg-[#0B3A63] disabled:bg-slate-300 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="w-4 h-4" aria-hidden="true" />
          )}
          <span>Hỏi Dược sĩ</span>
        </button>
      </form>
    </section>
  );
};
