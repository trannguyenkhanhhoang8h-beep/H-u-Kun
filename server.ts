import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AnalysisResult,
  DrugInteractionItem,
  PatientContext,
  StandardizedDrug,
} from './src/types/pharmacology.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const MEDICAL_DISCLAIMER =
  'Cảnh báo miễn trừ trách nhiệm y khoa: Kết quả phân tích chỉ mang tính chất tham khảo và phục vụ mục đích học tập, nghiên cứu dược lý lâm sàng cho sinh viên Dược và nhân viên y tế. Hệ thống AI và cơ sở dữ liệu tích hợp không thay thế cho chẩn đoán y khoa, quyết định kê đơn hoặc tư vấn chuyên môn trực tiếp của bác sĩ và dược sĩ lâm sàng. Tuyệt đối không tự ý thay đổi liều lượng hoặc ngừng thuốc của bệnh nhân khi chưa có chỉ định của bác sĩ điều trị.';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return 'Hệ thống AI phân tích dược lâm sàng đang quá tải tạm thời (503). Vui lòng nhấn "Phân tích" lại sau vài giây.';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return 'Khóa API Gemini không hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra mục Settings > Secrets.';
  }
  return raw;
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 4): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isTransientGeminiError(err)) {
        const delayMs = 700 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 300);
        await sleep(delayMs);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PharmCheck-Clinical-Education/1.0',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

interface ParsedDrugToken {
  originalInput: string;
  genericNameEn: string;
  displayName: string;
  dosageNote: string;
  drugClassVi: string;
}

async function parseMedicationsWithGemini(
  ai: GoogleGenAI,
  medicationText: string
): Promise<ParsedDrugToken[]> {
  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
    contents: `Phân tích danh sách thuốc bệnh nhân đang dùng dưới đây thành từng hoạt chất đơn lẻ chuẩn hóa theo tên gốc quốc tế (INN / USAN tiếng Anh).
Nếu người dùng nhập biệt dược (vd: Plavix, Nexium, Coumadin, Lipitor, Augmentin) hoặc thuốc phối hợp (vd: Augmentin = Amoxicillin + Clavulanic acid, Coversyl Plus = Perindopril + Indapamide), hãy tách thành từng hoạt chất đơn lẻ tương ứng để kiểm tra tương tác chính xác.

Danh sách đầu vào:
"""
${medicationText}
"""`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction:
        'Bạn là dược sĩ lâm sàng chuyên chuẩn hóa tên thuốc (RxNorm/INN). Trả về JSON danh sách các hoạt chất chính xác. Không bịa đặt thuốc không có trong đầu vào.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            originalInput: {
              type: Type.STRING,
              description: 'Tên thuốc hoặc cụm từ gốc người dùng đã nhập',
            },
            genericNameEn: {
              type: Type.STRING,
              description:
                'Tên hoạt chất chuẩn quốc tế viết bằng tiếng Anh chữ thường (ví dụ: warfarin, aspirin, omeprazole, clarithromycin)',
            },
            displayName: {
              type: Type.STRING,
              description:
                'Tên hiển thị chuẩn hóa cho sinh viên Dược (ví dụ: Warfarin hoặc Amoxicillin (trong Augmentin))',
            },
            dosageNote: {
              type: Type.STRING,
              description: 'Liều lượng/hàm lượng nếu có trong đầu vào, để trống nếu không có',
            },
            drugClassVi: {
              type: Type.STRING,
              description:
                'Nhóm dược lý bằng tiếng Việt (ví dụ: Kháng đông đường uống kháng vitamin K, Ức chế bơm proton (PPI))',
            },
          },
          required: ['originalInput', 'genericNameEn', 'displayName', 'drugClassVi'],
        },
      },
    },
  })
  );

  const raw = (response.text ?? '[]').trim();
  const parsed = JSON.parse(raw) as ParsedDrugToken[];
  return Array.isArray(parsed) ? parsed : [];
}

async function lookupRxNorm(genericNameEn: string): Promise<{ rxcui: string | null }> {
  const cleanName = genericNameEn.trim().toLowerCase();
  if (!cleanName) return { rxcui: null };

  try {
    const exactUrl = `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(
      cleanName
    )}&search=2`;
    const res = await fetchWithTimeout(exactUrl, 4000);
    if (res.ok) {
      const data = (await res.json()) as { idGroup?: { rxnormId?: string[] } };
      const firstId = data?.idGroup?.rxnormId?.[0];
      if (firstId) {
        return { rxcui: firstId };
      }
    }

    const approxUrl = `https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term=${encodeURIComponent(
      cleanName
    )}&maxEntries=1`;
    const approxRes = await fetchWithTimeout(approxUrl, 4000);
    if (approxRes.ok) {
      const approxData = (await approxRes.json()) as {
        approximateGroup?: { candidate?: Array<{ rxcui?: string }> };
      };
      const candidateId = approxData?.approximateGroup?.candidate?.[0]?.rxcui;
      if (candidateId) {
        return { rxcui: candidateId };
      }
    }
  } catch {
    // External API timeout or unavailable: continue gracefully
  }
  return { rxcui: null };
}

function truncateClinicalText(text: string | undefined, maxLen = 1100): string | null {
  if (!text) return null;
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return null;
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen).trim()}…`;
}

async function lookupOpenFdaLabel(genericNameEn: string): Promise<{
  fdaMatched: boolean;
  fdaPharmClass: string | null;
  fdaSetId: string | null;
  fdaInteractionExcerpt: string | null;
  fdaBoxedWarning: string | null;
}> {
  const cleanName = genericNameEn.trim().replace(/"/g, '');
  if (!cleanName) {
    return {
      fdaMatched: false,
      fdaPharmClass: null,
      fdaSetId: null,
      fdaInteractionExcerpt: null,
      fdaBoxedWarning: null,
    };
  }

  const queries = [
    `openfda.generic_name:"${cleanName}"`,
    `openfda.substance_name:"${cleanName}"`,
  ];

  for (const q of queries) {
    try {
      const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(q)}&limit=1`;
      const res = await fetchWithTimeout(url, 4500);
      if (!res.ok) continue;

      const data = (await res.json()) as {
        results?: Array<{
          set_id?: string;
          drug_interactions?: string[];
          boxed_warning?: string[];
          warnings?: string[];
          openfda?: {
            pharm_class_epc?: string[];
          };
        }>;
      };
      const label = data?.results?.[0];
      if (!label) continue;

      const interactionText = label.drug_interactions?.[0] || label.warnings?.[0];
      const boxedText = label.boxed_warning?.[0];
      const pharmClass = label.openfda?.pharm_class_epc?.[0] ?? null;

      return {
        fdaMatched: true,
        fdaPharmClass: pharmClass,
        fdaSetId: label.set_id ?? null,
        fdaInteractionExcerpt: truncateClinicalText(interactionText, 1200),
        fdaBoxedWarning: truncateClinicalText(boxedText, 600),
      };
    } catch {
      // Try next query or fail gracefully
    }
  }

  return {
    fdaMatched: false,
    fdaPharmClass: null,
    fdaSetId: null,
    fdaInteractionExcerpt: null,
    fdaBoxedWarning: null,
  };
}

async function enrichDrugMetadata(tokens: ParsedDrugToken[]): Promise<StandardizedDrug[]> {
  const tasks = tokens.map(async (token) => {
    const [rx, fda] = await Promise.all([
      lookupRxNorm(token.genericNameEn),
      lookupOpenFdaLabel(token.genericNameEn),
    ]);

    return {
      originalInput: token.originalInput,
      genericNameEn: token.genericNameEn,
      displayName: token.displayName,
      dosageNote: token.dosageNote || undefined,
      drugClassVi: token.drugClassVi,
      rxcui: rx.rxcui,
      fdaMatched: fda.fdaMatched,
      fdaPharmClass: fda.fdaPharmClass,
      fdaSetId: fda.fdaSetId,
      fdaInteractionExcerpt: fda.fdaInteractionExcerpt,
      fdaBoxedWarning: fda.fdaBoxedWarning,
    } satisfies StandardizedDrug;
  });

  return Promise.all(tasks);
}

async function analyzeInteractionsWithGemini(
  ai: GoogleGenAI,
  drugs: StandardizedDrug[],
  patientContext?: PatientContext
): Promise<{
  interactions: DrugInteractionItem[];
  overallRiskLabel: string;
  clinicalOverview: string;
}> {
  const fdaDossier = drugs
    .map((d, idx) => {
      return [
        `[${idx + 1}] ${d.displayName} (INN: ${d.genericNameEn}${d.dosageNote ? `, liều: ${d.dosageNote}` : ''})`,
        `- RxCUI (NIH RxNorm): ${d.rxcui ?? 'Không tìm thấy mã trực tiếp'}`,
        `- Nhóm dược lý: ${d.drugClassVi}${d.fdaPharmClass ? ` / ${d.fdaPharmClass}` : ''}`,
        d.fdaBoxedWarning ? `- FDA Boxed Warning: ${d.fdaBoxedWarning}` : '',
        d.fdaInteractionExcerpt
          ? `- Trích lục mục Drug Interactions từ OpenFDA Label: ${d.fdaInteractionExcerpt}`
          : '- OpenFDA Label: Không có trích lục trực tiếp, sử dụng kiến thức dược lý chuẩn (DrugBank / Lexicomp / Dược thư Quốc gia Việt Nam).',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');

  const patientBlock =
    patientContext && (patientContext.age || patientContext.egfr || patientContext.notes)
      ? `Thông tin bệnh nhân bổ sung:
- Tuổi: ${patientContext.age || 'Chưa cung cấp'}
- Chức năng thận (eGFR / CrCl): ${patientContext.egfr || 'Chưa cung cấp'}
- Ghi chú lâm sàng: ${patientContext.notes || 'Không có'}`
      : 'Thông tin bệnh nhân bổ sung: Không có dữ liệu đặc biệt.';

  const prompt = `Hãy đóng vai một Dược sĩ lâm sàng giàu kinh nghiệm đang hướng dẫn sinh viên Dược phân tích đơn thuốc dưới đây.

${patientBlock}

Hồ sơ thuốc đã chuẩn hóa và đối chiếu từ cơ sở dữ liệu dược lý (NIH RxNorm & OpenFDA Drug Labeling):
${fdaDossier}

Yêu cầu phân tích:
1. Kiểm tra toàn diện tất cả các cặp thuốc có tương tác tiềm ẩn trong danh sách trên (chú ý cả tương tác Dược động học qua CYP450, P-gp, OATP, hấp thu/thải trừ thận và Dược lực học như hiệp đồng xuất huyết, kéo dài khoảng QT, hội chứng Serotonin, tăng kali máu, độc thận Triple Whammy...).
2. Chỉ báo cáo những cặp có tương tác lâm sàng thực sự có ý nghĩa (không bịa đặt tương tác nếu cặp đó an toàn). Nếu không có tương tác nào đáng kể, trả về mảng interactions rỗng và nêu rõ trong clinicalOverview.
3. Phân loại mức độ nghiêm trọng CHÍNH XÁC theo 3 cấp độ: "Nghiêm trọng", "Trung bình", hoặc "Nhẹ".
   - "Nghiêm trọng": Chống chỉ định hoặc tương tác đe dọa tính mạng / tổn thương cơ quan nặng / cần tránh phối hợp hoặc thay thế thuốc ngay.
   - "Trung bình": Cần thận trọng, theo dõi sát lâm sàng/xét nghiệm, điều chỉnh liều hoặc giãn cách thời điểm uống.
   - "Nhẹ": Ảnh hưởng lâm sàng hạn chế, thường không cần đổi phác đồ nhưng sinh viên Dược cần nhận biết cơ chế.
4. Giải thích cơ chế ngắn gọn, súc tích, chuẩn thuật ngữ dược lý (nêu rõ isoenzyme CYP hoặc receptor/kênh ion liên quan nếu có).
5. Đưa ra hậu quả lâm sàng và khuyến nghị xử trí, thông số theo dõi cụ thể (vd: INR, K+ huyết thanh, ECG QTc, CK, SCr).
6. Sắp xếp các tương tác theo thứ tự ưu tiên từ "Nghiêm trọng" -> "Trung bình" -> "Nhẹ".`;

  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      systemInstruction:
        'Bạn là Dược sĩ lâm sàng & Giảng viên Dược lâm sàng. Luôn trình bày tiếng Việt chuẩn xác, khoa học, súc tích cho sinh viên Dược. Tuân thủ nghiêm ngặt schema JSON trả về.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallRiskLabel: {
            type: Type.STRING,
            description:
              'Nhận định tổng quan ngắn gọn về mức độ nguy cơ của phác đồ (ví dụ: Nguy cơ cao — Phát hiện tương tác nghiêm trọng cần can thiệp)',
          },
          clinicalOverview: {
            type: Type.STRING,
            description:
              'Tóm tắt nhận định dược lâm sàng tổng thể (2-4 câu), nhấn mạnh điểm trọng tâm sinh viên Dược cần lưu ý trên đơn thuốc này.',
          },
          interactions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                drugA: {
                  type: Type.STRING,
                  description: 'Tên hiển thị thuốc thứ nhất',
                },
                drugB: {
                  type: Type.STRING,
                  description: 'Tên hiển thị thuốc thứ hai',
                },
                severity: {
                  type: Type.STRING,
                  enum: ['Nghiêm trọng', 'Trung bình', 'Nhẹ'],
                  description: 'Mức độ nghiêm trọng của tương tác',
                },
                mechanismType: {
                  type: Type.STRING,
                  enum: ['Dược động học (PK)', 'Dược lực học (PD)', 'Hỗn hợp (PK & PD)'],
                  description: 'Phân loại bản chất cơ chế tương tác',
                },
                pathwayTag: {
                  type: Type.STRING,
                  description:
                    'Nhãn đường tác động ngắn gọn (ví dụ: Ức chế CYP2C9 & CYP3A4, Hiệp đồng chống kết tập tiểu cầu, Kéo dài khoảng QT)',
                },
                mechanism: {
                  type: Type.STRING,
                  description:
                    'Giải thích cơ chế tương tác ngắn gọn, rõ ràng và chuẩn dược lý (2-3 câu).',
                },
                clinicalConsequence: {
                  type: Type.STRING,
                  description: 'Hậu quả lâm sàng tiềm ẩn trên bệnh nhân.',
                },
                management: {
                  type: Type.STRING,
                  description:
                    'Khuyến nghị xử trí của dược sĩ lâm sàng (đổi thuốc thay thế, chỉnh liều, giãn cách giờ uống).',
                },
                monitoringParameters: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Các chỉ số cận lâm sàng/lâm sàng cần theo dõi (vd: INR, eGFR, QTc)',
                },
                fdaCorroborated: {
                  type: Type.BOOLEAN,
                  description:
                    'true nếu tương tác này được ghi nhận trực tiếp trong dữ liệu OpenFDA trích lục ở trên hoặc chuyên luận FDA chuẩn',
                },
                references: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'Nguồn tham chiếu uy tín (vd: OpenFDA Drug Label, NIH RxNorm, DrugBank, Lexicomp, Dược thư Quốc gia VN)',
                },
              },
              required: [
                'drugA',
                'drugB',
                'severity',
                'mechanismType',
                'pathwayTag',
                'mechanism',
                'clinicalConsequence',
                'management',
                'monitoringParameters',
                'fdaCorroborated',
                'references',
              ],
            },
          },
        },
        required: ['overallRiskLabel', 'clinicalOverview', 'interactions'],
      },
    },
  })
  );

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as {
    overallRiskLabel?: string;
    clinicalOverview?: string;
    interactions?: Array<Omit<DrugInteractionItem, 'id'>>;
  };

  const severityRank: Record<string, number> = {
    'Nghiêm trọng': 0,
    'Trung bình': 1,
    'Nhẹ': 2,
  };

  const interactions: DrugInteractionItem[] = (parsed.interactions ?? [])
    .map((item, index) => ({
      ...item,
      id: `ix-${index + 1}`,
      monitoringParameters: Array.isArray(item.monitoringParameters)
        ? item.monitoringParameters
        : [],
      references:
        Array.isArray(item.references) && item.references.length > 0
          ? item.references
          : ['OpenFDA Drug Labeling', 'Dược thư Quốc gia Việt Nam'],
    }))
    .sort((a, b) => (severityRank[a.severity] ?? 3) - (severityRank[b.severity] ?? 3));

  return {
    interactions,
    overallRiskLabel:
      parsed.overallRiskLabel ||
      (interactions.length > 0
        ? 'Phát hiện tương tác thuốc cần lưu ý'
        : 'Chưa ghi nhận tương tác thuốc đáng kể'),
    clinicalOverview:
      parsed.clinicalOverview ||
      'Đã hoàn tất rà soát các hoạt chất theo dữ liệu chuẩn hóa RxNorm, OpenFDA và chuyên luận dược lâm sàng.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'pharmcheck-clinical' });
  });

  // Live Drug Autocomplete via NIH NLM ClinicalTables RxTerms
  app.get('/api/drugs/suggest', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) {
      res.json({ suggestions: [] });
      return;
    }

    try {
      const url = `https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?terms=${encodeURIComponent(
        q
      )}&ef=STRENGTHS_AND_FORMS,RXCUIS&maxList=8`;
      const response = await fetchWithTimeout(url, 3500);
      if (!response.ok) {
        res.json({ suggestions: [] });
        return;
      }

      const data = (await response.json()) as [
        number,
        string[],
        { STRENGTHS_AND_FORMS?: string[][]; RXCUIS?: string[][] },
        string[][],
      ];

      const names = data?.[1] ?? [];
      const extra = data?.[2] ?? {};
      const suggestions = names.map((name, idx) => ({
        name,
        rxCui: extra.RXCUIS?.[idx]?.[0] ?? undefined,
        strengths: (extra.STRENGTHS_AND_FORMS?.[idx] ?? []).slice(0, 3),
      }));

      res.json({ suggestions });
    } catch {
      res.json({ suggestions: [] });
    }
  });

  // Main Drug Interaction Analysis Endpoint
  app.post('/api/analyze', async (req, res) => {
    try {
      const { medicationText, patientContext } = req.body as {
        medicationText?: string;
        patientContext?: PatientContext;
      };

      if (!medicationText || typeof medicationText !== 'string' || !medicationText.trim()) {
        res.status(400).json({
          error: 'Vui lòng nhập danh sách ít nhất 2 loại thuốc bệnh nhân đang sử dụng để phân tích.',
        });
        return;
      }

      const ai = getGeminiClient();

      // 1. Parse and standardize drug names
      const parsedTokens = await parseMedicationsWithGemini(ai, medicationText.trim());
      if (parsedTokens.length === 0) {
        res.status(400).json({
          error:
            'Không nhận diện được tên thuốc hợp lệ từ nội dung đã nhập. Vui lòng nhập tên hoạt chất hoặc biệt dược rõ ràng hơn.',
        });
        return;
      }

      // Deduplicate by lowercase genericNameEn
      const uniqueTokens: ParsedDrugToken[] = [];
      const seen = new Set<string>();
      for (const t of parsedTokens) {
        const key = t.genericNameEn.trim().toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          uniqueTokens.push(t);
        }
      }

      if (uniqueTokens.length < 2) {
        res.status(400).json({
          error:
            'Cần ít nhất 2 hoạt chất khác nhau để kiểm tra tương tác thuốc. Vui lòng bổ sung thêm thuốc vào danh sách.',
        });
        return;
      }

      // 2. Enrich against NIH NLM RxNorm & OpenFDA Drug Labeling in parallel
      const enrichedDrugs = await enrichDrugMetadata(uniqueTokens);

      // 3. Clinical Pharmacist Interaction Analysis via Gemini
      const analysis = await analyzeInteractionsWithGemini(ai, enrichedDrugs, patientContext);

      const majorCount = analysis.interactions.filter(
        (i) => i.severity === 'Nghiêm trọng'
      ).length;
      const moderateCount = analysis.interactions.filter(
        (i) => i.severity === 'Trung bình'
      ).length;
      const minorCount = analysis.interactions.filter((i) => i.severity === 'Nhẹ').length;
      const n = enrichedDrugs.length;

      const payload: AnalysisResult = {
        analyzedAt: new Date().toISOString(),
        drugs: enrichedDrugs,
        interactions: analysis.interactions,
        summary: {
          totalDrugs: n,
          totalPairsEvaluated: (n * (n - 1)) / 2,
          totalInteractions: analysis.interactions.length,
          majorCount,
          moderateCount,
          minorCount,
          overallRiskLabel: analysis.overallRiskLabel,
          clinicalOverview: analysis.clinicalOverview,
        },
        databaseSources: {
          rxNormMatchedCount: enrichedDrugs.filter((d) => Boolean(d.rxcui)).length,
          openFdaMatchedCount: enrichedDrugs.filter((d) => d.fdaMatched).length,
        },
        medicalDisclaimer: MEDICAL_DISCLAIMER,
      };

      res.json(payload);
    } catch (error) {
      const message = formatFriendlyError(error);
      console.error('Error in /api/analyze:', error);
      res.status(500).json({ error: message });
    }
  });

  // Clinical Pharmacist Follow-up Q&A for Pharmacy Students
  app.post('/api/chat', async (req, res) => {
    try {
      const { question, drugs, interactions, patientContext } = req.body as {
        question?: string;
        drugs?: StandardizedDrug[];
        interactions?: DrugInteractionItem[];
        patientContext?: PatientContext;
      };

      if (!question || typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Vui lòng nhập câu hỏi chuyên môn.' });
        return;
      }

      const ai = getGeminiClient();

      const contextSummary = [
        `Danh sách hoạt chất đang phân tích: ${(drugs ?? [])
          .map((d) => `${d.displayName} (${d.genericNameEn})`)
          .join(', ')}`,
        patientContext?.age || patientContext?.egfr || patientContext?.notes
          ? `Ngữ cảnh bệnh nhân: Tuổi=${patientContext.age || 'N/A'}, eGFR=${
              patientContext.egfr || 'N/A'
            }, Ghi chú=${patientContext.notes || 'N/A'}`
          : '',
        `Các tương tác đã phát hiện:\n${
          interactions && interactions.length > 0
            ? interactions
                .map(
                  (ix) =>
                    `- ${ix.drugA} ↔ ${ix.drugB} [${ix.severity}]: ${ix.mechanism} | Xử trí: ${ix.management}`
                )
                .join('\n')
            : 'Chưa ghi nhận tương tác đáng kể.'
        }`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `${contextSummary}\n\nCâu hỏi của sinh viên Dược: "${question.trim()}"`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'Bạn là Dược sĩ lâm sàng đang giải đáp trực tiếp cho sinh viên Dược về ca đơn thuốc hiện tại. Trả lời bằng tiếng Việt súc tích, khoa học, tập trung vào cơ chế dược lý, lựa chọn thay thế an toàn và theo dõi lâm sàng. Cuối câu trả lời luôn nhắc ngắn gọn rằng thông tin chỉ phục vụ tham khảo học tập, không thay thế chỉ định của bác sĩ.',
          },
        })
      );

      res.json({
        answer:
          response.text?.trim() ||
          'Hiện chưa thể tổng hợp câu trả lời. Vui lòng thử lại với câu hỏi cụ thể hơn.',
      });
    } catch (error) {
      const message = formatFriendlyError(error);
      console.error('Error in /api/chat:', error);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PharmCheck Clinical Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
