import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { DrugInteractionItem, SeverityLevel } from '../types/pharmacology';

interface InteractionCardProps {
  interaction: DrugInteractionItem;
  isHighlighted: boolean;
}

const SEVERITY_STYLE: Record<
  SeverityLevel,
  {
    container: string;
    labelText: string;
    icon: React.ReactNode;
    symbol: string;
  }
> = {
  'Nghiêm trọng': {
    container: 'border-red-200 bg-white',
    labelText: 'text-red-700',
    icon: <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />,
    symbol: '✖',
  },
  'Trung bình': {
    container: 'border-amber-200 bg-white',
    labelText: 'text-amber-700',
    icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />,
    symbol: '▲',
  },
  'Nhẹ': {
    container: 'border-sky-200 bg-white',
    labelText: 'text-sky-700',
    icon: <Info className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />,
    symbol: '●',
  },
};

export const InteractionCard: React.FC<InteractionCardProps> = ({
  interaction,
  isHighlighted,
}) => {
  const style = SEVERITY_STYLE[interaction.severity] ?? SEVERITY_STYLE['Trung bình'];

  return (
    <article
      id={interaction.id}
      className={`rounded-lg border p-5 transition-all duration-200 ${style.container} ${
        isHighlighted ? 'ring-2 ring-[#0F4C81] ring-offset-2' : ''
      }`}
    >
      {/* Header row: Pair title + severity + unboxed metadata */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-900 tracking-tight">
            {interaction.drugA}{' '}
            <span className="text-slate-400 font-normal mx-1" aria-hidden="true">
              ↔
            </span>{' '}
            {interaction.drugB}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{interaction.mechanismType}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-600">{interaction.pathwayTag}</span>
            {interaction.fdaCorroborated && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Đối chiếu OpenFDA Label
                </span>
              </>
            )}
          </div>
        </div>

        {/* Dual-coded severity indicator (icon + explicit text label) */}
        <div
          className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${style.labelText}`}
        >
          {style.icon}
          <span>Mức độ: {interaction.severity}</span>
        </div>
      </div>

      {/* Clinical breakdown: Whitespace + hairline separation */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <h4 className="text-xs font-semibold text-slate-500 mb-1.5">
            Cơ chế tương tác
          </h4>
          <p className="text-sm text-slate-800 leading-relaxed">{interaction.mechanism}</p>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-slate-500 mb-1.5">
            Hậu quả lâm sàng
          </h4>
          <p className="text-sm text-slate-800 leading-relaxed">
            {interaction.clinicalConsequence}
          </p>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-slate-500 mb-1.5">
            Xử trí & Theo dõi
          </h4>
          <p className="text-sm text-slate-800 leading-relaxed">{interaction.management}</p>
          {interaction.monitoringParameters.length > 0 && (
            <p className="mt-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-700">Thông số theo dõi:</span>{' '}
              <span className="font-mono">{interaction.monitoringParameters.join(', ')}</span>
            </p>
          )}
        </div>
      </div>

      {/* Footer citations: clean unboxed text */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-medium text-slate-600">Nguồn tham chiếu:</span>
        <span>{interaction.references.join(' · ')}</span>
      </div>
    </article>
  );
};
