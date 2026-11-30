import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import type { StandardizedDrug } from '../types/pharmacology';

interface DrugStandardizationTableProps {
  drugs: StandardizedDrug[];
}

export const DrugStandardizationTable: React.FC<DrugStandardizationTableProps> = ({
  drugs,
}) => {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Chuẩn hóa Hoạt chất & Đối chiếu Cơ sở dữ liệu Dược lý
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Hoạt chất được chuẩn hóa theo chuẩn INN / NIH RxNorm và trích xuất chuyên luận chính thức từ OpenFDA Drug Labeling.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-2.5 px-4">Hoạt chất chuẩn hóa</th>
              <th className="py-2.5 px-4">Đầu vào</th>
              <th className="py-2.5 px-4">Nhóm dược lý</th>
              <th className="py-2.5 px-4">Mã RxCUI</th>
              <th className="py-2.5 px-4 text-right">Chuyên luận OpenFDA</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {drugs.map((drug) => {
              const rowKey = drug.genericNameEn;
              const isOpen = expandedKey === rowKey;
              const hasExcerpt = Boolean(drug.fdaInteractionExcerpt || drug.fdaBoxedWarning);

              return (
                <React.Fragment key={rowKey}>
                  <tr className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{drug.displayName}</div>
                      <div className="text-xs font-mono text-slate-500">
                        {drug.genericNameEn}
                        {drug.dosageNote ? ` · ${drug.dosageNote}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {drug.originalInput}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {drug.drugClassVi}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                      {drug.rxcui ? (
                        <a
                          href={`https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm=${drug.rxcui}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F4C81] hover:underline"
                        >
                          {drug.rxcui}
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {drug.fdaMatched && hasExcerpt ? (
                        <button
                          type="button"
                          onClick={() => setExpandedKey(isOpen ? null : rowKey)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] hover:text-blue-900 cursor-pointer whitespace-nowrap"
                        >
                          <span>{isOpen ? 'Ẩn trích lục FDA' : 'Xem nhãn FDA'}</span>
                          {isOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Tham chiếu dược lý</span>
                      )}
                    </td>
                  </tr>

                  {isOpen && hasExcerpt && (
                    <tr className="bg-slate-50/90">
                      <td colSpan={5} className="px-4 py-4">
                        <div className="space-y-3 text-xs text-slate-700 max-w-4xl">
                          {drug.fdaBoxedWarning && (
                            <div className="p-3 rounded border border-red-200 bg-red-50/60">
                              <div className="font-semibold text-red-800 mb-1">
                                FDA Boxed Warning (Cảnh báo hộp đen)
                              </div>
                              <p className="leading-relaxed text-red-900">
                                {drug.fdaBoxedWarning}
                              </p>
                            </div>
                          )}

                          {drug.fdaInteractionExcerpt && (
                            <div>
                              <div className="font-semibold text-slate-900 mb-1">
                                OpenFDA Drug Interactions Section (Tiếng Anh gốc)
                              </div>
                              <p className="leading-relaxed text-slate-700 font-mono text-[11px]">
                                {drug.fdaInteractionExcerpt}
                              </p>
                            </div>
                          )}

                          {drug.fdaSetId && (
                            <div>
                              <a
                                href={`https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${drug.fdaSetId}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[#0F4C81] hover:underline"
                              >
                                Mở toàn văn chuyên luận trên NIH DailyMed
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
