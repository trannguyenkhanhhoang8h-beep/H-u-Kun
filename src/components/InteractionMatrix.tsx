import React from 'react';
import type { DrugInteractionItem, SeverityLevel, StandardizedDrug } from '../types/pharmacology';

interface InteractionMatrixProps {
  drugs: StandardizedDrug[];
  interactions: DrugInteractionItem[];
  onSelectInteraction: (interactionId: string) => void;
}

function findInteraction(
  drug1: string,
  drug2: string,
  interactions: DrugInteractionItem[]
): DrugInteractionItem | undefined {
  const n1 = drug1.toLowerCase();
  const n2 = drug2.toLowerCase();
  return interactions.find((ix) => {
    const a = ix.drugA.toLowerCase();
    const b = ix.drugB.toLowerCase();
    return (
      (a.includes(n1) || n1.includes(a)) && (b.includes(n2) || n2.includes(b))
    ) || (
      (a.includes(n2) || n2.includes(a)) && (b.includes(n1) || n1.includes(b))
    );
  });
}

const CELL_STYLES: Record<SeverityLevel, { bg: string; symbol: string; title: string }> = {
  'Nghiêm trọng': {
    bg: 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200',
    symbol: '✖',
    title: 'Nghiêm trọng',
  },
  'Trung bình': {
    bg: 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200',
    symbol: '▲',
    title: 'Trung bình',
  },
  'Nhẹ': {
    bg: 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200',
    symbol: '●',
    title: 'Nhẹ',
  },
};

export const InteractionMatrix: React.FC<InteractionMatrixProps> = ({
  drugs,
  interactions,
  onSelectInteraction,
}) => {
  if (drugs.length < 2) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Ma trận Tương tác Từng cặp (N×N)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Nhấn vào ô có ký hiệu tương tác để cuộn tới phần giải thích cơ chế chi tiết.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="font-bold text-red-700">✖</span> Nghiêm trọng
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-bold text-amber-700">▲</span> Trung bình
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-bold text-sky-700">●</span> Nhẹ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="text-slate-400">—</span> Không ghi nhận
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="p-2 text-left font-medium text-slate-500 border-b border-slate-200 min-w-[140px]">
                Hoạt chất
              </th>
              {drugs.map((drug) => (
                <th
                  key={`col-${drug.genericNameEn}`}
                  className="p-2 text-center font-semibold text-slate-700 border-b border-slate-200 min-w-[92px] max-w-[120px] truncate"
                  title={drug.displayName}
                >
                  {drug.displayName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {drugs.map((rowDrug, rowIdx) => (
              <tr key={`row-${rowDrug.genericNameEn}`} className="border-b border-slate-100 last:border-b-0">
                <td
                  className="p-2 font-semibold text-slate-800 truncate max-w-[160px]"
                  title={rowDrug.displayName}
                >
                  {rowDrug.displayName}
                </td>
                {drugs.map((colDrug, colIdx) => {
                  if (rowIdx === colIdx) {
                    return (
                      <td
                        key={`cell-${rowIdx}-${colIdx}`}
                        className="p-1.5 text-center bg-slate-50 text-slate-300 select-none"
                      >
                        \
                      </td>
                    );
                  }
                  if (colIdx < rowIdx) {
                    return (
                      <td
                        key={`cell-${rowIdx}-${colIdx}`}
                        className="p-1.5 text-center bg-slate-50/50 text-slate-300 select-none"
                      />
                    );
                  }

                  const match = findInteraction(
                    rowDrug.displayName,
                    colDrug.displayName,
                    interactions
                  ) ?? findInteraction(rowDrug.genericNameEn, colDrug.genericNameEn, interactions);

                  if (!match) {
                    return (
                      <td
                        key={`cell-${rowIdx}-${colIdx}`}
                        className="p-1.5 text-center text-slate-400"
                        title={`${rowDrug.displayName} + ${colDrug.displayName}: Không ghi nhận tương tác`}
                      >
                        —
                      </td>
                    );
                  }

                  const cellStyle = CELL_STYLES[match.severity];
                  return (
                    <td key={`cell-${rowIdx}-${colIdx}`} className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => onSelectInteraction(match.id)}
                        title={`${match.drugA} ↔ ${match.drugB} (${cellStyle.title})`}
                        className={`w-full py-1.5 px-2 rounded border font-semibold transition-colors cursor-pointer ${cellStyle.bg}`}
                      >
                        <span aria-hidden="true">{cellStyle.symbol}</span>{' '}
                        <span className="sr-only">{cellStyle.title}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
