import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { TopicItem } from '../types/elio.ts';

interface TopicCardProps {
  topic: TopicItem;
}

export function TopicCard({ topic }: TopicCardProps) {
  return (
    <Link
      to={`/explore?topic=${encodeURIComponent(topic.name)}`}
      className="group bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-4 sm:p-5 flex flex-col justify-between transition-colors hover:border-[#547D68] dark:hover:border-[#8EB79A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
    >
      <div>
        <div className="flex items-center justify-between gap-2 text-xs text-[#777970] dark:text-[#B0B9B1]">
          <span className="font-medium text-[#547D68] dark:text-[#8EB79A]">{topic.category}</span>
          <span className="font-mono tabular-nums">{topic.resourceCount} demo items</span>
        </div>
        <h3 className="mt-2 font-serif text-base sm:text-lg font-semibold text-[#242822] dark:text-[#F1F3EF] group-hover:text-[#23483C] dark:group-hover:text-[#A8C9B1] transition-colors">
          {topic.name}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1]">{topic.subtitle}</p>
      </div>

      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#23483C] dark:text-[#A8C9B1]">
        <span>Explore topic</span>
        <ArrowRight
          className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}
