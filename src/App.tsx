import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Info,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { CypReferencePanel } from './components/CypReferencePanel';
import { DrugStandardizationTable } from './components/DrugStandardizationTable';
import { Header } from './components/Header';
import { InteractionCard } from './components/InteractionCard';
import { InteractionMatrix } from './components/InteractionMatrix';
import { PharmacistChat } from './components/PharmacistChat';
import { CLINICAL_CASE_PRESETS, type ClinicalCasePreset } from './data/clinicalCases';
import type {
  AnalysisResult,
  DrugSuggestion,
  PatientContext,
  SeverityLevel,
} from './types/pharmacology';

type SeverityFilter = 'Tất cả' | SeverityLevel;

const DEFAULT_DISCLAIMER =
  'Cảnh báo miễn trừ trách nhiệm y khoa: Kết quả phân tích chỉ mang tính chất tham khảo và phục vụ mục đích học tập, nghiên cứu dược lý lâm sàng cho sinh viên Dược và nhân viên y tế. Hệ thống AI và cơ sở dữ liệu tích hợp không thay thế cho chẩn đoán y khoa, quyết định kê đơn hoặc tư vấn chuyên môn trực tiếp của bác sĩ và dược sĩ lâm sàng. Tuyệt đối không tự ý thay đổi liều lượng hoặc ngừng thuốc của bệnh nhân khi chưa có chỉ định của bác sĩ điều trị.';

export default function App() {
  const [medicationText, setMedicationText] = useState<string>('');
  const [patientContext, setPatientContext] = useState<PatientContext>({
    age: '',
    egfr: '',
    notes: '',
  });
  const [showPatientContext, setShowPatientContext] = useState(false);

  // Live RxTerms drug lookup helper
  const [drugQuery, setDrugQuery] = useState('');
  const [suggestions, setSuggestions] = useState<DrugSuggestion[]>([]);
  const [isSearchingDrug, setIsSearchingDrug] = useState(false);

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  // Result filters & matrix highlight
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('Tất cả');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  // Debounced live lookup via NIH ClinicalTables RxTerms
  useEffect(() => {
    const trimmed = drugQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsSearchingDrug(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingDrug(true);
      try {
        const res = await fetch(`/api/drugs/suggest?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { suggestions?: DrugSuggestion[] };
          setSuggestions(data.suggestions ?? []);
        }
      } catch {
        // Ignore aborted or network lookup errors during typing
      } finally {
        setIsSearchingDrug(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [drugQuery]);

  // Step progress indicator while waiting for backend pipeline
  useEffect(() => {
    if (!isAnalyzing) {
      setAnalysisStep('');
      return;
    }
    setAnalysisStep('1/3 · Đang chuẩn hóa tên thuốc & tách hoạt chất (INN)...');
    const t1 = setTimeout(() => {
      setAnalysisStep('2/3 · Đang truy vấn mã RxCUI (NIH RxNorm) & nhãn thuốc OpenFDA...');
    }, 1400);
    const t2 = setTimeout(() => {
      setAnalysisStep('3/3 · Dược sĩ lâm sàng AI đang phân tích cơ chế & phân loại mức độ...');
    }, 3200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isAnalyzing]);

  const handleAddSuggestedDrug = (name: string) => {
    setMedicationText((prev) => {
      const cleanPrev = prev.trim();
      if (!cleanPrev) return name;
      const separator = cleanPrev.includes('\n') ? '\n' : ', ';
      return `${cleanPrev}${separator}${name}`;
    });
    setDrugQuery('');
    setSuggestions([]);
    textareaRef.current?.focus();
  };

  const handleLoadPreset = (preset: ClinicalCasePreset) => {
    setActivePresetId(preset.id);
    setMedicationText(preset.medications);
    setPatientContext(preset.patientContext);
    setShowPatientContext(true);
    setError(null);
    textareaRef.current?.focus();
  };

  const handleReset = () => {
    setMedicationText('');
    setPatientContext({ age: '', egfr: '', notes: '' });
    setActivePresetId(null);
    setResult(null);
    setError(null);
    setSeverityFilter('Tất cả');
    setHighlightedId(null);
    setDrugQuery('');
    setSuggestions([]);
    textareaRef.current?.focus();
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = medicationText.trim();
    if (!trimmed) {
      setError('Vui lòng nhập danh sách các loại thuốc bệnh nhân đang dùng trước khi phân tích.');
      textareaRef.current?.focus();
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setSeverityFilter('Tất cả');
    setHighlightedId(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicationText: trimmed,
          patientContext,
        }),
      });

      const data = (await res.json()) as AnalysisResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể hoàn tất phân tích tương tác thuốc.');
      }

      setResult(data);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Đã xảy ra lỗi khi kết nối hệ thống phân tích dược lâm sàng.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleScrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectMatrixInteraction = (interactionId: string) => {
    setSeverityFilter('Tất cả');
    setHighlightedId(interactionId);
    setTimeout(() => {
      const target = document.getElementById(interactionId);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const filteredInteractions =
    result?.interactions.filter((ix) =>
      severityFilter === 'Tất cả' ? true : ix.severity === severityFilter
    ) ?? [];

  const activePreset = CLINICAL_CASE_PRESETS.find((p) => p.id === activePresetId);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header onReset={handleReset} onScrollToSection={handleScrollToSection} />

      <main id="workspace" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Student Attribution Bar */}
        <div className="mb-4 pb-3 border-b border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-700">
          <span>
            Họ và tên:{' '}
            <strong className="font-semibold text-slate-900">Trần Nguyễn Khánh Hoàng</strong>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span>
            Mã số sinh viên:{' '}
            <strong className="font-mono tabular-nums font-semibold text-[#0F4C81]">
              26250024
            </strong>
          </span>
        </div>

        {/* Clinical Page Intro */}
        <div className="mb-8 pb-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-[#0F4C81] mb-1.5">
              Hệ thống Hỗ trợ Thực hành Dược lâm sàng cho Sinh viên Dược
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Trợ lý Tra cứu &amp; Cảnh báo Tương tác Thuốc
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Nhập danh sách thuốc bệnh nhân đang sử dụng để chuẩn hóa hoạt chất qua NIH RxNorm,
              đối chiếu chuyên luận OpenFDA và nhận phân tích cơ chế dược lý từ Dược sĩ lâm sàng AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 shrink-0">
            <span>NIH NLM RxNorm</span>
            <span aria-hidden="true">·</span>
            <span>OpenFDA Drug Label</span>
            <span aria-hidden="true">·</span>
            <span>Phân tầng Nhẹ / Trung bình / Nghiêm trọng</span>
          </div>
        </div>

        {/* Two-Zone Asymmetric Clinical Workstation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT ZONE: Medication Input & Case Presets (4 cols on desktop) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-22 space-y-6">
            <form
              onSubmit={handleAnalyze}
              className="rounded-lg border border-slate-200 bg-white p-5 space-y-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="medication-list"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Danh sách thuốc bệnh nhân đang dùng
                  </label>
                  {medicationText.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMedicationText('')}
                      className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Xóa nhanh
                    </button>
                  )}
                </div>
                <textarea
                  ref={textareaRef}
                  id="medication-list"
                  rows={5}
                  value={medicationText}
                  onChange={(e) => setMedicationText(e.target.value)}
                  placeholder="Ví dụ: Warfarin 5mg, Aspirin 81mg, Amiodarone 200mg, Omeprazole 20mg (hoặc mỗi thuốc một dòng)..."
                  className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F4C81] focus:border-transparent leading-relaxed"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Hỗ trợ tên hoạt chất quốc tế, tên tiếng Việt hoặc biệt dược (vd: Plavix, Nexium,
                  Augmentin). Ngăn cách bằng dấu phẩy hoặc xuống dòng.
                </p>
              </div>

              {/* Live RxTerms Autocomplete Helper */}
              <div className="pt-4 border-t border-slate-100">
                <label
                  htmlFor="rxterms-search"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Tra nhanh &amp; thêm hoạt chất chuẩn (NIH RxTerms)
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="rxterms-search"
                    type="text"
                    value={drugQuery}
                    onChange={(e) => setDrugQuery(e.target.value)}
                    placeholder="Gõ tên thuốc tiếng Anh (vd: metoprolol, furosemide)..."
                    className="w-full pl-9 pr-8 py-2 text-xs rounded-md border border-slate-200 bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F4C81] focus:border-transparent"
                  />
                  {isSearchingDrug && (
                    <Loader2
                      className="w-3.5 h-3.5 text-slate-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  )}
                </div>

                {suggestions.length > 0 && (
                  <ul className="mt-1.5 rounded-md border border-slate-200 bg-white divide-y divide-slate-100 max-h-48 overflow-y-auto">
                    {suggestions.map((item) => (
                      <li key={item.name}>
                        <button
                          type="button"
                          onClick={() => handleAddSuggestedDrug(item.name)}
                          className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 truncate">
                              {item.name}
                            </div>
                            {item.strengths && item.strengths.length > 0 && (
                              <div className="text-[11px] text-slate-500 truncate">
                                {item.strengths.join(' · ')}
                              </div>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[#0F4C81] font-medium shrink-0">
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            Thêm
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Optional Patient Context */}
              <div className="pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPatientContext((v) => !v)}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center justify-between w-full cursor-pointer"
                >
                  <span>Bối cảnh bệnh nhân (Tuổi, eGFR, Bệnh nền — tùy chọn)</span>
                  <span className="text-[#0F4C81]">
                    {showPatientContext ? 'Thu gọn' : 'Mở rộng'}
                  </span>
                </button>

                {showPatientContext && (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="patient-age"
                          className="block text-[11px] font-medium text-slate-600 mb-1"
                        >
                          Tuổi
                        </label>
                        <input
                          id="patient-age"
                          type="text"
                          value={patientContext.age ?? ''}
                          onChange={(e) =>
                            setPatientContext((p) => ({ ...p, age: e.target.value }))
                          }
                          placeholder="vd: 68 tuổi"
                          className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="patient-egfr"
                          className="block text-[11px] font-medium text-slate-600 mb-1"
                        >
                          eGFR / CrCl
                        </label>
                        <input
                          id="patient-egfr"
                          type="text"
                          value={patientContext.egfr ?? ''}
                          onChange={(e) =>
                            setPatientContext((p) => ({ ...p, egfr: e.target.value }))
                          }
                          placeholder="vd: 42 mL/phút"
                          className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="patient-notes"
                        className="block text-[11px] font-medium text-slate-600 mb-1"
                      >
                        Bệnh nền / Ghi chú lâm sàng
                      </label>
                      <input
                        id="patient-notes"
                        type="text"
                        value={patientContext.notes ?? ''}
                        onChange={(e) =>
                          setPatientContext((p) => ({ ...p, notes: e.target.value }))
                        }
                        placeholder="vd: Suy thận mạn giai đoạn 3, tiền sử xuất huyết tiêu hóa..."
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Primary CTA Button */}
              <button
                type="submit"
                disabled={isAnalyzing}
                className="w-full py-3 px-4 rounded-md bg-[#0F4C81] hover:bg-[#0B3A63] disabled:bg-slate-400 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Đang phân tích tương tác...</span>
                  </>
                ) : (
                  <>
                    <Stethoscope className="w-4 h-4" aria-hidden="true" />
                    <span>Phân tích</span>
                  </>
                )}
              </button>

              {isAnalyzing && analysisStep && (
                <p className="text-xs text-slate-600 font-mono text-center">{analysisStep}</p>
              )}
            </form>

            {/* Clinical Case Presets for Pharmacy Students */}
            <section
              id="cases-section"
              className="rounded-lg border border-slate-200 bg-white p-5"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                Ca lâm sàng mẫu cho Sinh viên Dược
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-3">
                Chọn nhanh một đơn thuốc điển hình để nạp vào ô nhập liệu và thực hành phân tích.
              </p>

              <div className="space-y-2">
                {CLINICAL_CASE_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className={`w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#0F4C81] bg-blue-50/40'
                          : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {preset.title}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {preset.specialty}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-mono text-slate-600 truncate">
                        {preset.medications.replace(/\n/g, ', ')}
                      </p>
                    </button>
                  );
                })}
              </div>

              {activePreset && (
                <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Mục tiêu học tập:</span>{' '}
                  {activePreset.learningObjective}
                </div>
              )}
            </section>
          </aside>

          {/* RIGHT ZONE: Main Clinical Analysis Stage (8 cols on desktop) */}
          <div ref={resultsRef} className="lg:col-span-8 space-y-6">
            {/* Error Alert */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-sm text-red-800"
              >
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold">Không thể thực hiện phân tích</div>
                  <p className="mt-1 text-red-700">{error}</p>
                </div>
              </div>
            )}

            {/* Loading Skeleton */}
            {isAnalyzing && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <Loader2 className="w-5 h-5 text-[#0F4C81] animate-spin" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Đang xử lý hồ sơ dược lý lâm sàng
                    </h2>
                    <p className="text-xs text-slate-500">{analysisStep}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="h-20 rounded bg-slate-100 animate-pulse" />
                  <div className="h-20 rounded bg-slate-100 animate-pulse" />
                  <div className="h-20 rounded bg-slate-100 animate-pulse" />
                </div>
                <div className="h-36 rounded bg-slate-100 animate-pulse" />
              </div>
            )}

            {/* Analysis Results */}
            {!isAnalyzing && result && (
              <div className="space-y-6">
                {/* 1. Clinical Summary & Severity Counters */}
                <section className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <div className="text-xs font-medium text-slate-500">
                        Kết luận Dược sĩ Lâm sàng ·{' '}
                        <span className="font-mono tabular-nums">
                          {new Date(result.analyzedAt).toLocaleString('vi-VN')}
                        </span>
                      </div>
                      <h2 className="mt-1 text-lg font-bold text-slate-900">
                        {result.summary.overallRiskLabel}
                      </h2>
                    </div>

                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      RxNorm: {result.databaseSources.rxNormMatchedCount}/{result.summary.totalDrugs} ·
                      OpenFDA: {result.databaseSources.openFdaMatchedCount}/{result.summary.totalDrugs}
                    </div>
                  </div>

                  <p className="mt-4 text-sm text-slate-700 leading-relaxed">
                    {result.summary.clinicalOverview}
                  </p>

                  {/* Tabular Severity KPIs */}
                  <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="p-3 rounded-md border border-slate-200 bg-slate-50/70">
                      <div className="text-[11px] font-medium text-slate-500">Hoạt chất</div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                        {result.summary.totalDrugs}
                      </div>
                    </div>
                    <div className="p-3 rounded-md border border-slate-200 bg-slate-50/70">
                      <div className="text-[11px] font-medium text-slate-500">Cặp rà soát</div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                        {result.summary.totalPairsEvaluated}
                      </div>
                    </div>
                    <div className="p-3 rounded-md border border-red-200 bg-red-50/50">
                      <div className="text-[11px] font-semibold text-red-700 flex items-center gap-1">
                        <span aria-hidden="true">✖</span> Nghiêm trọng
                      </div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-red-700">
                        {result.summary.majorCount}
                      </div>
                    </div>
                    <div className="p-3 rounded-md border border-amber-200 bg-amber-50/50">
                      <div className="text-[11px] font-semibold text-amber-700 flex items-center gap-1">
                        <span aria-hidden="true">▲</span> Trung bình
                      </div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
                        {result.summary.moderateCount}
                      </div>
                    </div>
                    <div className="p-3 rounded-md border border-sky-200 bg-sky-50/50">
                      <div className="text-[11px] font-semibold text-sky-700 flex items-center gap-1">
                        <span aria-hidden="true">●</span> Nhẹ
                      </div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums text-sky-700">
                        {result.summary.minorCount}
                      </div>
                    </div>
                  </div>
                </section>

                {/* 2. Standardized Drugs & OpenFDA Verification Table */}
                <DrugStandardizationTable drugs={result.drugs} />

                {/* 3. Pairwise Interaction Matrix */}
                {result.interactions.length > 0 && (
                  <InteractionMatrix
                    drugs={result.drugs}
                    interactions={result.interactions}
                    onSelectInteraction={handleSelectMatrixInteraction}
                  />
                )}

                {/* 4. Detailed Interactions List with Severity Filter */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-bold text-slate-900">
                      Chi tiết Tương tác Thuốc &amp; Cơ chế Dược lý
                    </h2>

                    {/* Interactive Severity Filter Tabs */}
                    <div
                      role="tablist"
                      aria-label="Lọc theo mức độ nghiêm trọng"
                      className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200"
                    >
                      {(
                        [
                          { label: 'Tất cả', count: result.summary.totalInteractions },
                          { label: 'Nghiêm trọng', count: result.summary.majorCount },
                          { label: 'Trung bình', count: result.summary.moderateCount },
                          { label: 'Nhẹ', count: result.summary.minorCount },
                        ] as const
                      ).map((tab) => {
                        const isActive = severityFilter === tab.label;
                        return (
                          <button
                            key={tab.label}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setSeverityFilter(tab.label)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isActive
                                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {tab.label}{' '}
                            <span className="font-mono tabular-nums text-slate-400 ml-0.5">
                              ({tab.count})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {result.interactions.length === 0 ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-6 flex items-start gap-3">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="text-sm font-semibold text-emerald-900">
                          Không ghi nhận tương tác thuốc có ý nghĩa lâm sàng
                        </h3>
                        <p className="mt-1 text-sm text-emerald-800 leading-relaxed">
                          Qua rà soát {result.summary.totalPairsEvaluated} cặp hoạt chất trên cơ sở
                          dữ liệu OpenFDA và kiến thức dược lâm sàng, các thuốc hiện tại chưa cho
                          thấy tương tác bất lợi đáng kể. Vẫn cần đối chiếu liều lượng theo chức năng
                          gan, thận và tiền sử dị ứng của từng người bệnh.
                        </p>
                      </div>
                    </div>
                  ) : filteredInteractions.length === 0 ? (
                    <div className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
                      Không có tương tác nào ở mức độ <strong className="text-slate-900">{severityFilter}</strong> trong đơn thuốc này.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredInteractions.map((interaction) => (
                        <InteractionCard
                          key={interaction.id}
                          interaction={interaction}
                          isHighlighted={highlightedId === interaction.id}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* 5. Interactive Follow-up Q&A */}
                <PharmacistChat
                  drugs={result.drugs}
                  interactions={result.interactions}
                  patientContext={patientContext}
                />

                {/* 6. MANDATORY MEDICAL DISCLAIMER AT THE END OF RESULTS */}
                <aside
                  aria-label="Cảnh báo miễn trừ trách nhiệm y khoa"
                  className="rounded-lg border border-amber-300 bg-amber-50/70 p-4 flex items-start gap-3"
                >
                  <AlertTriangle
                    className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                    <span className="font-bold">Miễn trừ trách nhiệm y khoa: </span>
                    {result.medicalDisclaimer.replace(
                      /^Cảnh báo miễn trừ trách nhiệm y khoa:\s*/i,
                      ''
                    )}
                  </div>
                </aside>
              </div>
            )}

            {/* Empty / Initial Educational State */}
            {!isAnalyzing && !result && (
              <div className="space-y-6">
                <section className="rounded-lg border border-slate-200 bg-white p-6">
                  <h2 className="text-base font-bold text-slate-900">
                    Quy trình Phân tích Dược lâm sàng 3 Bước
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Nhập danh sách thuốc ở khung bên trái (hoặc chọn một ca lâm sàng mẫu) và nhấn{' '}
                    <strong className="text-slate-900">Phân tích</strong> để bắt đầu.
                  </p>

                  <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5 pt-5 border-t border-slate-100">
                    <div>
                      <div className="text-xs font-mono font-semibold text-[#0F4C81]">01. CHUẨN HÓA</div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">
                        Tách hoạt chất &amp; Tra mã RxCUI
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        Quy đổi biệt dược hoặc thuốc phối hợp về tên gốc quốc tế (INN) và đối chiếu
                        mã định danh RxCUI từ Thư viện Y khoa Quốc gia Hoa Kỳ (NIH RxNorm).
                      </p>
                    </div>

                    <div>
                      <div className="text-xs font-mono font-semibold text-[#0F4C81]">02. ĐỐI CHIẾU</div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">
                        Truy xuất Nhãn thuốc OpenFDA
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        Tải trực tiếp mục <em>Drug Interactions</em> và <em>Boxed Warning</em> từ
                        cơ sở dữ liệu OpenFDA Drug Labeling làm bằng chứng dược lý tham chiếu.
                      </p>
                    </div>

                    <div>
                      <div className="text-xs font-mono font-semibold text-[#0F4C81]">03. PHÂN TÍCH</div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">
                        Phân tầng Mức độ &amp; Cơ chế PK/PD
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        Phân loại từng cặp tương tác theo 3 mức độ (Nhẹ, Trung bình, Nghiêm trọng),
                        nêu rõ cơ chế CYP450/dược lực học và thông số cần theo dõi.
                      </p>
                    </div>
                  </div>
                </section>

                {/* Severity Rubric Legend */}
                <section className="rounded-lg border border-slate-200 bg-white p-6">
                  <h2 className="text-base font-bold text-slate-900">
                    Thang Phân loại Mức độ Nghiêm trọng Tương tác
                  </h2>
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-md border border-red-200 bg-red-50/40">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-red-700">
                        <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>✖ Nghiêm trọng (Major)</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                        Chống chỉ định hoặc nguy cơ đe dọa tính mạng / tổn thương cơ quan nặng. Cần
                        tránh phối hợp hoặc thay thế hoạt chất thay thế an toàn hơn.
                      </p>
                    </div>

                    <div className="p-4 rounded-md border border-amber-200 bg-amber-50/40">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>▲ Trung bình (Moderate)</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                        Có thể làm thay đổi hiệu quả điều trị hoặc tăng tác dụng phụ. Cần điều chỉnh
                        liều, giãn cách giờ uống hoặc theo dõi cận lâm sàng chặt chẽ.
                      </p>
                    </div>

                    <div className="p-4 rounded-md border border-sky-200 bg-sky-50/40">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-sky-700">
                        <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>● Nhẹ (Minor)</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                        Ảnh hưởng lâm sàng hạn chế, ít khi phải đổi phác đồ. Sinh viên Dược cần nắm
                        cơ chế để tư vấn và theo dõi khi có yếu tố nguy cơ đi kèm.
                      </p>
                    </div>
                  </div>
                </section>

                {/* Baseline Medical Disclaimer when idle */}
                <aside className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 flex items-start gap-3">
                  <AlertTriangle
                    className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-xs text-amber-950 leading-relaxed">{DEFAULT_DISCLAIMER}</p>
                </aside>
              </div>
            )}

            {/* Educational CYP450 Reference Section (Always accessible below results or empty state) */}
            <CypReferencePanel />

            {/* Pharmacology Database Sources */}
            <section
              id="database-sources"
              className="rounded-lg border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center gap-2 mb-3">
                <Database className="w-4 h-4 text-[#0F4C81]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-slate-900">
                  Cơ sở Dữ liệu Dược lý Tích hợp &amp; Tham chiếu Chuyên môn
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-slate-600">
                <div className="p-3 rounded border border-slate-100 bg-slate-50/60">
                  <div className="font-semibold text-slate-900">NIH NLM RxNorm &amp; RxTerms</div>
                  <p className="mt-1 leading-relaxed">
                    Truy vấn API trực tiếp để chuẩn hóa tên thuốc, hàm lượng và mã định danh RxCUI.
                  </p>
                </div>
                <div className="p-3 rounded border border-slate-100 bg-slate-50/60">
                  <div className="font-semibold text-slate-900">OpenFDA Drug Labeling</div>
                  <p className="mt-1 leading-relaxed">
                    Trích xuất trực tiếp mục Drug Interactions và Boxed Warning từ nhãn thuốc FDA.
                  </p>
                </div>
                <div className="p-3 rounded border border-slate-100 bg-slate-50/60">
                  <div className="font-semibold text-slate-900">NIH DailyMed</div>
                  <p className="mt-1 leading-relaxed">
                    Liên kết thẳng tới tờ thông tin kê đơn chính thức (SPL) của từng hoạt chất.
                  </p>
                </div>
                <div className="p-3 rounded border border-slate-100 bg-slate-50/60">
                  <div className="font-semibold text-slate-900">Dược thư QG &amp; Lexicomp</div>
                  <p className="mt-1 leading-relaxed">
                    Tham chiếu nguyên tắc phân tầng mức độ và khuyến nghị xử trí lâm sàng chuẩn hóa.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <span>PharmCheck · Công cụ hỗ trợ học tập Dược lâm sàng cho sinh viên Dược</span>
          <span>Dữ liệu tham khảo học thuật — Không thay thế chỉ định điều trị của bác sĩ.</span>
        </div>
      </footer>
    </div>
  );
}
