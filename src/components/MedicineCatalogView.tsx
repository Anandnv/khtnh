import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  bulkUploadMedicines,
  listMedicineCatalog,
  upsertMedicineCatalogItem,
} from '../services/clinicService';
import {
  formatDateTime,
  type MedicineCatalogItem,
  normalizeMedicineId,
  type StaffMember,
  VALIDATION_LIMITS,
} from '../types/clinic';

interface MedicineCatalogViewProps {
  staff: StaffMember;
}

interface ParsedExcelRow {
  name: string;
  strength: string;
  dosageForm: string;
  defaultRoute: string;
}

const COMMON_DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Cream',
  'Gel',
  'Ointment',
  'Drops',
  'Inhaler',
  'Powder',
];

const COMMON_ROUTES = [
  'Oral',
  'Topical',
  'Intravenous',
  'Intramuscular',
  'Subcutaneous',
  'Inhalation',
  'Ophthalmic',
  'Otic',
  'Nasal',
];

function normalizeHeaderKey(key: string): string {
  return key
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function pickColumnValue(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    for (const [rawKey, rawVal] of entries) {
      if (normalizeHeaderKey(rawKey) === candidate) {
        return String(rawVal ?? '').trim();
      }
    }
  }
  return '';
}

export function MedicineCatalogView({ staff }: MedicineCatalogViewProps) {
  const [catalog, setCatalog] = useState<MedicineCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Single medicine add / edit state
  const [editingItem, setEditingItem] = useState<MedicineCatalogItem | null>(null);
  const [medName, setMedName] = useState('');
  const [medStrength, setMedStrength] = useState('');
  const [medForm, setMedForm] = useState('Tablet');
  const [medRoute, setMedRoute] = useState('Oral');
  const [savingSingle, setSavingSingle] = useState(false);

  // Excel upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedExcelRow[]>([]);
  const [skippedBlankCount, setSkippedBlankCount] = useState(0);
  const [duplicateInFileCount, setDuplicateInFileCount] = useState(0);
  const [uploadingExcel, setUploadingExcel] = useState(false);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const items = await listMedicineCatalog(false, 1000);
      setCatalog(items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load medicine catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  function resetSingleForm() {
    setEditingItem(null);
    setMedName('');
    setMedStrength('');
    setMedForm('Tablet');
    setMedRoute('Oral');
  }

  function startEditItem(item: MedicineCatalogItem) {
    setEditingItem(item);
    setMedName(item.name);
    setMedStrength(item.strength);
    setMedForm(item.dosageForm || 'Tablet');
    setMedRoute(item.defaultRoute || 'Oral');
    setBannerMsg(null);
    setErrorMsg(null);
  }

  async function handleSaveSingle(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBannerMsg(null);

    if (!medName.trim()) {
      setErrorMsg('Medicine name is required.');
      return;
    }

    setSavingSingle(true);
    try {
      const saved = await upsertMedicineCatalogItem({
        name: medName,
        strength: medStrength,
        dosageForm: medForm,
        defaultRoute: medRoute,
        isActive: editingItem ? editingItem.isActive : true,
        existing: editingItem,
        actor: staff,
      });
      await loadCatalog();
      setBannerMsg(
        editingItem
          ? `Updated medicine "${saved.name}${saved.strength ? ` ${saved.strength}` : ''}" in clinic catalog.`
          : `Added medicine "${saved.name}${saved.strength ? ` ${saved.strength}` : ''}" to clinic catalog.`
      );
      resetSingleForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save medicine.');
    } finally {
      setSavingSingle(false);
    }
  }

  async function handleToggleActive(item: MedicineCatalogItem) {
    setErrorMsg(null);
    setBannerMsg(null);
    setTogglingId(item.id);
    try {
      await upsertMedicineCatalogItem({
        name: item.name,
        strength: item.strength,
        dosageForm: item.dosageForm,
        defaultRoute: item.defaultRoute,
        isActive: !item.isActive,
        existing: item,
        actor: staff,
      });
      await loadCatalog();
      setBannerMsg(
        `${item.name}${item.strength ? ` ${item.strength}` : ''} marked as ${!item.isActive ? 'Active' : 'Inactive'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update medicine status.');
    } finally {
      setTogglingId(null);
    }
  }

  function handleDownloadTemplate() {
    const sampleRows = [
      {
        'Medicine Name': 'Amoxicillin + Clavulanic Acid',
        Strength: '625 mg',
        'Dosage Form': 'Tablet',
        'Default Route': 'Oral',
      },
      {
        'Medicine Name': 'Paracetamol',
        Strength: '650 mg',
        'Dosage Form': 'Tablet',
        'Default Route': 'Oral',
      },
      {
        'Medicine Name': 'Pantoprazole',
        Strength: '40 mg',
        'Dosage Form': 'Tablet',
        'Default Route': 'Oral',
      },
      {
        'Medicine Name': 'Azithromycin',
        Strength: '500 mg',
        'Dosage Form': 'Tablet',
        'Default Route': 'Oral',
      },
      {
        'Medicine Name': 'Diclofenac Diethylamine',
        Strength: '1.16% w/w',
        'Dosage Form': 'Gel',
        'Default Route': 'Topical',
      },
    ];
    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Medicines');
    XLSX.writeFile(workbook, 'tirur-nursing-home-medicines-template.xlsx');
  }

  async function handleExcelFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    setErrorMsg(null);
    setBannerMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setErrorMsg('The selected Excel file has no worksheets.');
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
      });

      if (rawJson.length === 0) {
        setErrorMsg('The selected Excel worksheet is empty.');
        return;
      }

      const nameKeys = [
        'medicinename',
        'name',
        'medicine',
        'drugname',
        'drug',
        'itemname',
        'item',
        'productname',
        'product',
        'genericname',
        'brandname',
        'particulars',
        'description',
      ];
      const strengthKeys = ['strength', 'dosestrength', 'concentration', 'power', 'mg'];
      const formKeys = ['dosageform', 'form', 'type', 'category', 'packform', 'unit'];
      const routeKeys = ['defaultroute', 'route', 'adminroute', 'administration'];

      const firstRowKeys = Object.keys(rawJson[0]);
      const hasKnownNameColumn = firstRowKeys.some((k) =>
        nameKeys.includes(normalizeHeaderKey(k))
      );
      const fallbackFirstColKey = !hasKnownNameColumn && firstRowKeys.length === 1 ? firstRowKeys[0] : '';

      const dedupedMap = new Map<string, ParsedExcelRow>();
      let blankCount = 0;
      let dupCount = 0;

      for (const row of rawJson) {
        const rawName = fallbackFirstColKey
          ? String(row[fallbackFirstColKey] ?? '').trim()
          : pickColumnValue(row, nameKeys);

        if (!rawName) {
          blankCount += 1;
          continue;
        }

        const strength = pickColumnValue(row, strengthKeys);
        const dosageForm = pickColumnValue(row, formKeys) || 'Tablet';
        const defaultRoute = pickColumnValue(row, routeKeys) || 'Oral';

        const id = normalizeMedicineId(rawName, strength, dosageForm);
        if (dedupedMap.has(id)) {
          dupCount += 1;
        }
        dedupedMap.set(id, {
          name: rawName.slice(0, VALIDATION_LIMITS.MED_NAME_MAX),
          strength: strength.slice(0, VALIDATION_LIMITS.MED_SHORT_MAX),
          dosageForm: dosageForm.slice(0, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX),
          defaultRoute: defaultRoute.slice(0, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX),
        });
      }

      const parsed = Array.from(dedupedMap.values());
      if (parsed.length === 0) {
        setErrorMsg(
          'Could not find a "Medicine Name" or "Name" column with valid medicine rows. Download the template to verify column headers.'
        );
        return;
      }

      setUploadFileName(file.name);
      setParsedRows(parsed);
      setSkippedBlankCount(blankCount);
      setDuplicateInFileCount(dupCount);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Failed to read Excel file: ${err.message}`
          : 'Unable to parse the selected Excel file.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function clearExcelPreview() {
    setUploadFileName('');
    setParsedRows([]);
    setSkippedBlankCount(0);
    setDuplicateInFileCount(0);
  }

  async function handleConfirmBulkUpload() {
    if (parsedRows.length === 0) return;
    setErrorMsg(null);
    setBannerMsg(null);
    setUploadingExcel(true);
    try {
      const result = await bulkUploadMedicines({
        rows: parsedRows,
        sourceFileName: uploadFileName || 'medicines.xlsx',
        actor: staff,
      });
      await loadCatalog();
      setBannerMsg(
        `Imported ${parsedRows.length} medicine${parsedRows.length === 1 ? '' : 's'} from ${uploadFileName} (${result.createdCount} added, ${result.updatedCount} updated).`
      );
      clearExcelPreview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload medicine catalog.');
    } finally {
      setUploadingExcel(false);
    }
  }

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'inactive' && item.isActive) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.strength.toLowerCase().includes(q) ||
        item.dosageForm.toLowerCase().includes(q) ||
        item.defaultRoute.toLowerCase().includes(q)
      );
    });
  }, [catalog, searchQuery, statusFilter]);

  const activeCount = useMemo(
    () => catalog.filter((item) => item.isActive).length,
    [catalog]
  );

  return (
    <div className="space-y-6 no-print">
      {bannerMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-md px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Manual Add / Edit Medicine Card */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {editingItem ? 'Edit Clinic Medicine' : 'Add Medicine to Catalog'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Medicines saved here appear in Doctors&apos; prescription search dropdowns.
              </p>
            </div>
            {editingItem && (
              <button
                type="button"
                onClick={resetSingleForm}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={(e) => void handleSaveSingle(e)} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Medicine Name *
              </label>
              <input
                type="text"
                required
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                maxLength={VALIDATION_LIMITS.MED_NAME_MAX}
                placeholder="e.g. Amoxicillin + Clavulanic Acid"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Strength
                </label>
                <input
                  type="text"
                  value={medStrength}
                  onChange={(e) => setMedStrength(e.target.value)}
                  maxLength={VALIDATION_LIMITS.MED_SHORT_MAX}
                  placeholder="e.g. 625 mg"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Dosage Form
                </label>
                <input
                  type="text"
                  list="catalog-dosage-forms"
                  value={medForm}
                  onChange={(e) => setMedForm(e.target.value)}
                  maxLength={VALIDATION_LIMITS.MED_FORM_ROUTE_MAX}
                  placeholder="Tablet"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
                <datalist id="catalog-dosage-forms">
                  {COMMON_DOSAGE_FORMS.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Route
                </label>
                <input
                  type="text"
                  list="catalog-routes"
                  value={medRoute}
                  onChange={(e) => setMedRoute(e.target.value)}
                  maxLength={VALIDATION_LIMITS.MED_FORM_ROUTE_MAX}
                  placeholder="Oral"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
                <datalist id="catalog-routes">
                  {COMMON_ROUTES.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="pt-1 flex items-center justify-end gap-2">
              <button
                type="submit"
                disabled={savingSingle}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {savingSingle
                  ? 'Saving...'
                  : editingItem
                    ? 'Update Medicine'
                    : 'Add Medicine'}
              </button>
            </div>
          </form>
        </section>

        {/* Excel Bulk Upload Card */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Bulk Upload Medicines via Excel
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Upload an <span className="font-mono">.xlsx</span>,{' '}
                <span className="font-mono">.xls</span>, or{' '}
                <span className="font-mono">.csv</span> file with columns:{' '}
                <span className="font-medium text-slate-700">Medicine Name</span> (required),{' '}
                <span className="font-medium text-slate-700">Strength</span>,{' '}
                <span className="font-medium text-slate-700">Dosage Form</span>, and{' '}
                <span className="font-medium text-slate-700">Default Route</span>.
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 text-xs font-medium text-teal-800 border border-teal-300 hover:bg-teal-50 rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Template
            </button>
          </div>

          {parsedRows.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-md p-6 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <div className="text-sm font-medium text-slate-900">
                  Select an Excel medicine sheet to preview before importing
                </div>
                <div className="text-xs text-slate-500">
                  Single-column lists of medicine names are also accepted (defaulting to Tablet · Oral).
                </div>
              </div>

              <label className="cursor-pointer px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md flex items-center gap-2 whitespace-nowrap shrink-0">
                <Upload className="w-4 h-4" />
                Choose Excel File
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => void handleExcelFileSelected(e)}
                  className="hidden"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-md px-4 py-2.5 text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    Ready to Import: <span className="font-mono">{uploadFileName}</span>
                  </div>
                  <div className="text-slate-600 tabular-nums">
                    {parsedRows.length} unique medicine{parsedRows.length === 1 ? '' : 's'}
                    {duplicateInFileCount > 0 && ` · ${duplicateInFileCount} duplicate rows merged`}
                    {skippedBlankCount > 0 && ` · ${skippedBlankCount} blank rows skipped`}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={clearExcelPreview}
                    disabled={uploadingExcel}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-white flex items-center gap-1 whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    Discard
                  </button>
                  <button
                    type="button"
                    disabled={uploadingExcel}
                    onClick={() => void handleConfirmBulkUpload()}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                  >
                    {uploadingExcel
                      ? 'Importing Medicines...'
                      : `Import ${parsedRows.length} Medicine${parsedRows.length === 1 ? '' : 's'}`}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-md max-h-56 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <th className="py-2 px-3 font-semibold">#</th>
                      <th className="py-2 px-3 font-semibold">Medicine Name</th>
                      <th className="py-2 px-3 font-semibold">Strength</th>
                      <th className="py-2 px-3 font-semibold">Dosage Form</th>
                      <th className="py-2 px-3 font-semibold">Default Route</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {parsedRows.slice(0, 50).map((row, idx) => (
                      <tr key={`${row.name}-${row.strength}-${idx}`}>
                        <td className="py-2 px-3 font-mono text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">{row.name}</td>
                        <td className="py-2 px-3 text-slate-700">{row.strength || '—'}</td>
                        <td className="py-2 px-3 text-slate-700">{row.dosageForm || '—'}</td>
                        <td className="py-2 px-3 text-slate-700">{row.defaultRoute || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedRows.length > 50 && (
                  <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
                    Showing first 50 of {parsedRows.length} medicines. All {parsedRows.length} will be imported.
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Medicine Catalog Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Clinic Medicine Catalog ({activeCount} active · {catalog.length} total)
            </h2>
            <p className="text-xs text-slate-500">
              Active medicines are searchable by Doctors when writing prescriptions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search medicines..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700 w-56"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['all', 'active', 'inactive'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setStatusFilter(mode)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap ${
                    statusFilter === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void loadCatalog()}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading medicine catalog...</div>
        ) : filteredCatalog.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            {catalog.length === 0
              ? 'No medicines added yet. Add a medicine manually or upload an Excel file above.'
              : 'No medicines match the current search or status filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Medicine Name</th>
                  <th className="py-2.5 px-4 font-semibold">Strength</th>
                  <th className="py-2.5 px-4 font-semibold">Dosage Form</th>
                  <th className="py-2.5 px-4 font-semibold">Default Route</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold">Updated</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredCatalog.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{item.name}</td>
                    <td className="py-2.5 px-4 text-slate-700">{item.strength || '—'}</td>
                    <td className="py-2.5 px-4 text-slate-700">{item.dosageForm || '—'}</td>
                    <td className="py-2.5 px-4 text-slate-700">{item.defaultRoute || '—'}</td>
                    <td className="py-2.5 px-4 font-medium">
                      <span className={item.isActive ? 'text-emerald-700' : 'text-slate-500'}>
                        {item.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                      <div>{item.updatedByName || item.createdByName}</div>
                      <div className="font-mono text-slate-400">
                        {formatDateTime(item.updatedAt || item.createdAt)}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-50 inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={togglingId === item.id}
                        onClick={() => void handleToggleActive(item)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-50"
                      >
                        {togglingId === item.id
                          ? 'Saving...'
                          : item.isActive
                            ? 'Deactivate'
                            : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
