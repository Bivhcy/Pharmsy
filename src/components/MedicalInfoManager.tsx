import React, { useState } from 'react';
import {
  FileHeart,
  Search,
  AlertOctagon,
  CheckCircle2,
  AlertTriangle,
  Info,
  Printer,
  Sparkles,
  Pill,
  BookOpen,
  HelpCircle,
  Copy,
  Layers,
} from 'lucide-react';
import { Product, MedicalInfo } from '../types';
import { db } from '../db/localDatabase';

interface MedicalInfoManagerProps {
  products: Product[];
  onDataUpdated: () => void;
  canEdit: boolean;
}

export const MedicalInfoManager: React.FC<MedicalInfoManagerProps> = ({
  products,
  onDataUpdated,
  canEdit,
}) => {
  const [selectedProduct, setSelectedProduct] = useState<Product>(products[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  // Edit form state for 8 medical fields
  const [indications, setIndications] = useState('');
  const [dosage, setDosage] = useState('');
  const [contraindications, setContraindications] = useState('');
  const [sideEffects, setSideEffects] = useState('');
  const [interactions, setInteractions] = useState('');
  const [alternatives, setAlternatives] = useState('');
  const [warnings, setWarnings] = useState('');
  const [patientInstructions, setPatientInstructions] = useState('');

  // Drug interaction checker state
  const [interactionDrugs, setInteractionDrugs] = useState<string[]>([]);

  const handleSelectProduct = (prod: Product) => {
    setSelectedProduct(prod);
    setIsEditing(false);
    const m = prod.medicalInfo;
    setIndications(m?.indications || '');
    setDosage(m?.dosage || '');
    setContraindications(m?.contraindications || '');
    setSideEffects(m?.sideEffects || '');
    setInteractions(m?.interactions || '');
    setAlternatives(m?.alternatives || '');
    setWarnings(m?.warnings || '');
    setPatientInstructions(m?.patientInstructions || '');
  };

  const handleSaveMedicalInfo = (e: React.FormEvent) => {
    e.preventDefault();
    const currentProducts = db.getProducts();
    const pIdx = currentProducts.findIndex((p) => p.id === selectedProduct.id);
    if (pIdx === -1) return;

    const updatedMedicalInfo: MedicalInfo = {
      indications: indications.trim(),
      dosage: dosage.trim(),
      contraindications: contraindications.trim(),
      sideEffects: sideEffects.trim(),
      interactions: interactions.trim(),
      drugInteractions: interactions.trim(),
      alternatives: alternatives.trim(),
      warnings: warnings.trim(),
      patientInstructions: patientInstructions.trim(),
      counselingTips: patientInstructions.trim(),
    };

    currentProducts[pIdx].medicalInfo = updatedMedicalInfo;
    db.saveProducts(currentProducts);

    setSelectedProduct({ ...currentProducts[pIdx] });
    setIsEditing(false);
    onDataUpdated();
    alert(`تم تحديث الدليل والمعلومات الطبية لدواء (${selectedProduct.tradeName}) بنجاح!`);
  };

  const filteredProducts = products.filter(
    (p) =>
      p.tradeName.includes(searchQuery) ||
      p.scientificName.includes(searchQuery) ||
      p.medicalInfo?.indications?.includes(searchQuery)
  );

  return (
    <div className="space-y-6 text-right">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <FileHeart className="w-6 h-6 text-emerald-600" />
              قسم المعلومات الدوائية والإرشاد الصيدلاني (Clinical Pharmacology)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              دواعي الاستعمال، الجرعات، موانع الاستعمال، الآثار الجانبية، التداخلات، البدائل الدوائية، والتحذيرات وإرشادات المريض.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              طباعة إرشادات الدواء للمريض
            </button>

            {canEdit && !isEditing && (
              <button
                onClick={() => {
                  handleSelectProduct(selectedProduct);
                  setIsEditing(true);
                }}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
              >
                تعديل وتحديث البيانات الطبية
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Layout: List of Medications on right, Details on left */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Medication Selector (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 shadow-xs border border-slate-200 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            <input
              type="text"
              placeholder="ابحث بالاسم التجاري أو العلمي..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pr-9 pl-4 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
            />
          </div>

          <div className="space-y-1.5 max-h-[600px] overflow-y-auto pr-1">
            {filteredProducts.map((p) => {
              const isSelected = selectedProduct?.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => handleSelectProduct(p)}
                  className={`p-3 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/50 shadow-2xs'
                      : 'border-slate-100 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">{p.tradeName}</span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 font-mono px-1.5 py-0.5 rounded">
                      {p.unit}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">{p.scientificName}</div>
                  <div className="text-[10px] text-emerald-700 mt-1 truncate">
                    {p.medicalInfo?.indications || 'لا توجد بيانات مدخلة'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Medication Medical Sheet (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {selectedProduct && (
            <div id="printable-area" className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
              {/* Header */}
              <div className="pb-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-black text-slate-900">{selectedProduct.tradeName}</h3>
                    <span className="text-xs bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded font-mono">
                      الاسم العلمي: {selectedProduct.scientificName}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    الشكل الصيدلاني والوحدة: <strong>{selectedProduct.unit}</strong> | الباركود:{' '}
                    <strong className="font-mono">{selectedProduct.barcode}</strong>
                  </div>
                </div>

                <span className="text-xs bg-emerald-100 text-emerald-900 font-bold px-3 py-1 rounded-full">
                  معتمد في الدليل الدوائي
                </span>
              </div>

              {/* Form or View Mode */}
              {isEditing ? (
                <form onSubmit={handleSaveMedicalInfo} className="space-y-4 my-6">
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                    ✏️ أنت الآن في وضع تعديل البيانات السريرية للدواء. يرجى تحري الدقة العلمية وفق المراجع الطبية المعتمدة.
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">1. دواعي الاستعمال (Indications)</label>
                    <textarea
                      rows={2}
                      value={indications}
                      onChange={(e) => setIndications(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">2. الجرعة وطريقة الاستخدام (Dosage)</label>
                    <textarea
                      rows={2}
                      value={dosage}
                      onChange={(e) => setDosage(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">3. موانع الاستعمال (Contraindications)</label>
                    <textarea
                      rows={2}
                      value={contraindications}
                      onChange={(e) => setContraindications(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">4. الآثار الجانبية الشائعة (Side Effects)</label>
                    <textarea
                      rows={2}
                      value={sideEffects}
                      onChange={(e) => setSideEffects(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">5. التداخلات الدوائية (Drug Interactions)</label>
                    <textarea
                      rows={2}
                      value={interactions}
                      onChange={(e) => setInteractions(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">6. البدائل الدوائية والمثائل (Alternatives)</label>
                    <textarea
                      rows={2}
                      value={alternatives}
                      onChange={(e) => setAlternatives(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">7. تحذيرات خاصة (Special Warnings)</label>
                    <textarea
                      rows={2}
                      value={warnings}
                      onChange={(e) => setWarnings(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">8. إرشادات ونصائح للمريض (Patient Counseling)</label>
                    <textarea
                      rows={2}
                      value={patientInstructions}
                      onChange={(e) => setPatientInstructions(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      حفظ التعديلات
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
                  {/* 1. دواعي الاستعمال */}
                  <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40">
                    <span className="text-xs font-black text-emerald-900 flex items-center gap-1.5 mb-1.5">
                      <BookOpen className="w-4 h-4 text-emerald-700" />
                      1. دواعي الاستعمال (Indications)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {selectedProduct.medicalInfo?.indications || 'لا توجد بيانات مسجلة'}
                    </p>
                  </div>

                  {/* 2. الجرعة */}
                  <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40">
                    <span className="text-xs font-black text-blue-900 flex items-center gap-1.5 mb-1.5">
                      <Info className="w-4 h-4 text-blue-700" />
                      2. الجرعة وطريقة الاستخدام (Dosage)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed font-mono">
                      {selectedProduct.medicalInfo?.dosage || 'لا توجد بيانات مسجلة'}
                    </p>
                  </div>

                  {/* 3. موانع الاستعمال */}
                  <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/40">
                    <span className="text-xs font-black text-rose-900 flex items-center gap-1.5 mb-1.5">
                      <AlertOctagon className="w-4 h-4 text-rose-700" />
                      3. موانع الاستعمال (Contraindications)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {selectedProduct.medicalInfo?.contraindications || 'لا توجد بيانات مسجلة'}
                    </p>
                  </div>

                  {/* 4. الآثار الجانبية */}
                  <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40">
                    <span className="text-xs font-black text-amber-900 flex items-center gap-1.5 mb-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-700" />
                      4. الآثار الجانبية (Side Effects)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {selectedProduct.medicalInfo?.sideEffects || 'لا توجد بيانات مسجلة'}
                    </p>
                  </div>

                  {/* 5. التداخلات الدوائية */}
                  <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/40">
                    <span className="text-xs font-black text-purple-900 flex items-center gap-1.5 mb-1.5">
                      <Layers className="w-4 h-4 text-purple-700" />
                      5. التداخلات الدوائية (Interactions)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {selectedProduct.medicalInfo?.interactions || 'لا توجد بيانات مسجلة'}
                    </p>
                  </div>

                  {/* 6. البدائل الدوائية */}
                  <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/40">
                    <span className="text-xs font-black text-teal-900 flex items-center gap-1.5 mb-1.5">
                      <Copy className="w-4 h-4 text-teal-700" />
                      6. البدائل الدوائية والمثائل (Alternatives)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {selectedProduct.medicalInfo?.alternatives || 'لا توجد بيانات مسجلة'}
                    </p>
                  </div>

                  {/* 7. تحذيرات خاصة */}
                  <div className="p-4 rounded-xl border border-orange-200 bg-orange-50/40">
                    <span className="text-xs font-black text-orange-900 flex items-center gap-1.5 mb-1.5">
                      <AlertTriangle className="w-4 h-4 text-orange-700" />
                      7. تحذيرات خاصة (Special Warnings)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {selectedProduct.medicalInfo?.warnings || 'لا توجد بيانات مسجلة'}
                    </p>
                  </div>

                  {/* 8. إرشادات للمريض */}
                  <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40">
                    <span className="text-xs font-black text-indigo-900 flex items-center gap-1.5 mb-1.5">
                      <HelpCircle className="w-4 h-4 text-indigo-700" />
                      8. إرشادات ونصائح للمريض (Patient Instructions)
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {selectedProduct.medicalInfo?.patientInstructions || 'لا توجد بيانات مسجلة'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
