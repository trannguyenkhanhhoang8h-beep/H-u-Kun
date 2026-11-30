export interface ClinicalCasePreset {
  id: string;
  title: string;
  specialty: string;
  medications: string;
  patientContext: {
    age: string;
    egfr: string;
    notes: string;
  };
  learningObjective: string;
}

export const CLINICAL_CASE_PRESETS: ClinicalCasePreset[] = [
  {
    id: 'cardio-anticoag',
    title: 'Tim mạch & Chống đông',
    specialty: 'Nội tim mạch',
    medications: 'Warfarin 5mg\nAspirin 81mg\nAmiodarone 200mg\nOmeprazole 20mg',
    patientContext: {
      age: '68 tuổi',
      egfr: '58 mL/phút/1.73m²',
      notes: 'Rung nhĩ mạn tính, tiền sử loét dạ dày tá tràng',
    },
    learningObjective:
      'Quan sát ức chế CYP2C9 (Amiodarone/Omeprazole trên Warfarin) và hiệp đồng xuất huyết (Warfarin + Aspirin).',
  },
  {
    id: 'macrolide-statin',
    title: 'Kháng sinh & Rối loạn lipid',
    specialty: 'Nhiễm khuẩn / Chuyển hóa',
    medications: 'Clarithromycin 500mg, Simvastatin 40mg, Amlodipine 5mg, Colchicine 1mg',
    patientContext: {
      age: '62 tuổi',
      egfr: '42 mL/phút/1.73m²',
      notes: 'Viêm phổi cộng đồng trên nền tăng huyết áp, gút và rối loạn lipid máu',
    },
    learningObjective:
      'Nhận diện ức chế mạnh CYP3A4 & P-gp của Clarithromycin gây nguy cơ tiêu cơ vân (Simvastatin) và ngộ độc Colchicine.',
  },
  {
    id: 'triple-whammy',
    title: 'Tam giác nguy hiểm thận (Triple Whammy)',
    specialty: 'Thận học / Cơ xương khớp',
    medications: 'Enalapril 10mg, Furosemide 40mg, Ibuprofen 400mg, Metformin 850mg',
    patientContext: {
      age: '71 tuổi',
      egfr: '38 mL/phút/1.73m²',
      notes: 'Đái tháo đường type 2, suy tim nhẹ, đau khớp gối cấp',
    },
    learningObjective:
      'Phân tích tương tác dược lực học ACEi + Lợi tiểu + NSAID gây tổn thương thận cấp và tích lũy Metformin.',
  },
  {
    id: 'serotonin-qt',
    title: 'Tâm thần & Nguy cơ Serotonin / QT',
    specialty: 'Tâm thần / Nội tổng quát',
    medications: 'Sertraline 50mg, Tramadol 50mg, Ondansetron 8mg, Ciprofloxacin 500mg',
    patientContext: {
      age: '45 tuổi',
      egfr: '85 mL/phút/1.73m²',
      notes: 'Trầm cảm đang điều trị SSRI, đau sau phẫu thuật kèm buồn nôn',
    },
    learningObjective:
      'Nhận biết nguy cơ Hội chứng Serotonin (SSRI + Tramadol + Ondansetron) và hiệp đồng kéo dài khoảng QT.',
  },
];

export interface CypPathwayRow {
  enzyme: string;
  substrates: string;
  inhibitors: string;
  inducers: string;
  clinicalNote: string;
}

export const CYP_REFERENCE_ROWS: CypPathwayRow[] = [
  {
    enzyme: 'CYP3A4',
    substrates: 'Simvastatin, Atorvastatin, Amlodipine, Tacrolimus, Apixaban, Colchicine',
    inhibitors: 'Clarithromycin, Erythromycin, Ketoconazole, Ritonavir, Nước bưởi chùm',
    inducers: 'Rifampicin, Carbamazepine, Phenytoin, St. John’s Wort',
    clinicalNote: 'Chuyển hóa ~50% thuốc lâm sàng; ức chế mạnh dễ gây tiêu cơ vân hoặc độc tính cấp.',
  },
  {
    enzyme: 'CYP2C9',
    substrates: 'S-Warfarin, Phenytoin, Losartan, Glimepiride, Celecoxib',
    inhibitors: 'Amiodarone, Fluconazole, Metronidazole, Sulfamethoxazole',
    inducers: 'Rifampicin, Phenobarbital, Carbamazepine',
    clinicalNote: 'Ảnh hưởng trực tiếp đến chỉ số INR của Warfarin và nồng độ Phenytoin (cửa sổ hẹp).',
  },
  {
    enzyme: 'CYP2C19',
    substrates: 'Clopidogrel (tiền thuốc), Omeprazole, Diazepam, Voriconazole',
    inhibitors: 'Omeprazole, Esomeprazole, Fluoxetine, Fluvoxamine',
    inducers: 'Rifampicin, Efavirenz',
    clinicalNote: 'Ức chế CYP2C19 làm giảm hoạt hóa Clopidogrel thành chất chuyển hóa có hoạt tính.',
  },
  {
    enzyme: 'CYP2D6',
    substrates: 'Codeine, Tramadol, Metoprolol, Tamoxifen, Amitriptyline',
    inhibitors: 'Fluoxetine, Paroxetine, Bupropion, Quinidine',
    inducers: 'Không cảm ứng đáng kể về mặt lâm sàng',
    clinicalNote: 'Giảm chuyển hóa tiền thuốc (Codeine, Tramadol) thành dạng giảm đau có hoạt tính.',
  },
  {
    enzyme: 'P-gp (Bơm đẩy)',
    substrates: 'Digoxin, Dabigatran, Colchicine, Loperamide, Fexofenadine',
    inhibitors: 'Amiodarone, Verapamil, Clarithromycin, Quinidine, Itraconazole',
    inducers: 'Rifampicin, Carbamazepine',
    clinicalNote: 'Ức chế P-gp làm tăng sinh khả dụng và giảm thải trừ Digoxin/Dabigatran.',
  },
];
