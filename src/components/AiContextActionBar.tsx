import { BookOpen, FileText, HelpCircle, ListChecks, Sparkles } from 'lucide-react';
import { useElio } from '../context/ElioContext.tsx';
import type { AiAssistantAction, AiResourceContext } from '../types/elio.ts';

interface AiContextActionBarProps {
  topic: string;
  resource: AiResourceContext;
}

export function AiContextActionBar({ topic, resource }: AiContextActionBarProps) {
  const { openAiAssistant } = useElio();

  const trigger = (action: AiAssistantAction) => {
    openAiAssistant({
      topic: topic || resource.title,
      action,
      level: 'Beginner',
      resource,
    });
  };

  return (
    <div className="bg-[#FAF8F3] dark:bg-[#141916] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs font-semibold text-[#23483C] dark:text-[#A8C9B1] inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
          <span>AI Learning Assistant</span>
        </p>
        <span className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">
          Uses available summary or metadata only
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => trigger('explain')}
          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/40 dark:hover:bg-[#26312A] transition-colors inline-flex items-center gap-1.5"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
          <span>Explain this</span>
        </button>

        <button
          type="button"
          onClick={() => trigger('summarize')}
          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/40 dark:hover:bg-[#26312A] transition-colors inline-flex items-center gap-1.5"
        >
          <FileText className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
          <span>Summarize this</span>
        </button>

        <button
          type="button"
          onClick={() => trigger('takeaways')}
          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/40 dark:hover:bg-[#26312A] transition-colors inline-flex items-center gap-1.5"
        >
          <ListChecks className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
          <span>Key takeaways</span>
        </button>

        <button
          type="button"
          onClick={() => trigger('ask')}
          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/40 dark:hover:bg-[#26312A] transition-colors inline-flex items-center gap-1.5"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
          <span>Ask a question</span>
        </button>
      </div>
    </div>
  );
}
