import React from 'react';
import { CYP_REFERENCE_ROWS } from '../data/clinicalCases';

export const CypReferencePanel: React.FC = () => {
  return (
    <section id="cyp-reference" className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200">
        <h2 className="text-base font-bold text-slate-900">
          Bảng Tham chiếu Nhanh Enzyme Chuyển hóa CYP450 & P-gp
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Tài liệu ôn tập tương tác dược động học (Cơ chất — Chất ức chế — Chất cảm ứng) dành cho sinh viên Dược.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-2.5 px-4 whitespace-nowrap">Hệ thống / Isoenzyme</th>
              <th className="py-2.5 px-4">Cơ chất điển hình</th>
              <th className="py-2.5 px-4">Chất ức chế (Tăng độc tính cơ chất)</th>
              <th className="py-2.5 px-4">Chất cảm ứng (Giảm hiệu quả cơ chất)</th>
              <th className="py-2.5 px-4">Ý nghĩa lâm sàng</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {CYP_REFERENCE_ROWS.map((row) => (
              <tr key={row.enzyme} className="hover:bg-slate-50/70 align-top">
                <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                  {row.enzyme}
                </td>
                <td className="py-3 px-4 text-slate-700 leading-relaxed">{row.substrates}</td>
                <td className="py-3 px-4 text-red-700 leading-relaxed">{row.inhibitors}</td>
                <td className="py-3 px-4 text-amber-700 leading-relaxed">{row.inducers}</td>
                <td className="py-3 px-4 text-slate-600 leading-relaxed">{row.clinicalNote}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
