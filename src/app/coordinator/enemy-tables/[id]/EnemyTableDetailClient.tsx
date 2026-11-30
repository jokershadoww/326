'use client';

import { useState, useTransition, useRef } from 'react';
import { toPng } from 'html-to-image';
import { saveEnemyTable } from '@/app/actions/enemy-tables';
import { Plus, Trash2, Save, Swords, MapPin, Download, X } from 'lucide-react';

interface Platform {
  id: string;
  uid: string;
  name: string;
  type: string;
  arenaCorpsPower: number;
  archerArmorCount?: number;
  barracksArmorCount?: number;
  archersGold?: number;
  barracksGold?: number;
  archerPiercingCount?: number;
  barracksPiercingCount?: number;
  otherNote?: string;
}

interface Tile {
  id: string;
  name: string;
  type: string;
  archerArmorCount: number;
  barracksArmorCount: number;
  archerPiercingCount: number;
  barracksPiercingCount: number;
}

const xmlEscape = (value: any) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

function downloadExcel(
  filename: string,
  sheets: { name: string; header: string[]; rows: (string | number)[][] }[]
) {
  const sheetsXml = sheets
    .map((sheet) => {
      const headerRow = `<Row>${sheet.header
        .map((h) => `<Cell><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`)
        .join('')}</Row>`;
      const bodyRows = sheet.rows
        .map(
          (row) =>
            `<Row>${row
              .map((v) =>
                typeof v === 'number'
                  ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>`
                  : `<Cell><Data ss:Type="String">${xmlEscape(v)}</Data></Cell>`
              )
              .join('')}</Row>`
        )
        .join('');
      return `<Worksheet ss:Name="${xmlEscape(sheet.name)}"><Table>${headerRow}${bodyRows}</Table></Worksheet>`;
    })
    .join('');

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<?mso-application progid="Excel.Sheet"?>\n` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" ` +
    `xmlns:o="urn:schemas-microsoft-com:office:office" ` +
    `xmlns:x="urn:schemas-microsoft-com:office:excel" ` +
    `xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheetsXml}</Workbook>`;

  const blob = new Blob(['\ufeff', xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function EnemyTableDetailClient({
  id,
  name,
  initialPlatforms,
  initialTiles,
  readOnly = false,
}: {
  id: string;
  name: string;
  initialPlatforms: Platform[];
  initialTiles: Tile[];
  readOnly?: boolean;
}) {
  const [platforms, setPlatforms] = useState<Platform[]>(initialPlatforms || []);
  const [tiles, setTiles] = useState<Tile[]>(initialTiles || []);
  const [isSaving, setIsSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const platformsTableRef = useRef<HTMLDivElement>(null);
  const tilesTableRef = useRef<HTMLDivElement>(null);
  const [armyPlatform, setArmyPlatform] = useState<Platform | null>(null);
  const [armyDraft, setArmyDraft] = useState<Platform | null>(null);
  const [otherPlatform, setOtherPlatform] = useState<Platform | null>(null);
  const [otherNote, setOtherNote] = useState('');

  const addPlatform = () => {
    setPlatforms((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        uid: '',
        name: '',
        type: 'Archer',
        arenaCorpsPower: 0,
        archerArmorCount: 0,
        barracksArmorCount: 0,
        archersGold: 0,
        barracksGold: 0,
        archerPiercingCount: 0,
        barracksPiercingCount: 0,
      },
    ]);
  };

  const updatePlatform = (pid: string, field: keyof Platform, value: any) => {
    setPlatforms((prev) => prev.map((p) => (p.id === pid ? { ...p, [field]: value } : p)));
  };

  const deletePlatform = (pid: string) => {
    setPlatforms((prev) => prev.filter((p) => p.id !== pid));
  };

  const addTile = () => {
    setTiles((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: '',
        type: 'Archer',
        archerArmorCount: 0,
        barracksArmorCount: 0,
        archerPiercingCount: 0,
        barracksPiercingCount: 0,
      },
    ]);
  };

  const updateTile = (tid: string, field: keyof Tile, value: any) => {
    setTiles((prev) => prev.map((t) => (t.id === tid ? { ...t, [field]: value } : t)));
  };

  const deleteTile = (tid: string) => {
    setTiles((prev) => prev.filter((t) => t.id !== tid));
  };

  const openArmy = (p: Platform) => {
    setArmyPlatform(p);
    setArmyDraft({ ...p });
  };

  const updateArmyDraft = (field: keyof Platform, value: any) => {
    setArmyDraft((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const saveArmy = async () => {
    if (!armyDraft) return;
    const nextPlatforms = platforms.map((p) => (p.id === armyDraft.id ? armyDraft : p));
    setIsSaving(true);
    const res = await saveEnemyTable(id, { platforms: nextPlatforms, tiles });
    setIsSaving(false);
    if ((res as any)?.success) {
      setPlatforms(nextPlatforms);
      setMsg('تم حفظ جيش القلعة');
      setArmyPlatform(null);
      setArmyDraft(null);
      setTimeout(() => setMsg(null), 2000);
    } else {
      setMsg('فشل الحفظ');
    }
  };

  const openOther = (p: Platform) => {
    setOtherPlatform(p);
    setOtherNote(p.otherNote || '');
  };

  const saveOther = async () => {
    if (!otherPlatform) return;
    const nextPlatforms = platforms.map((p) =>
      p.id === otherPlatform.id ? { ...p, otherNote } : p
    );
    setIsSaving(true);
    const res = await saveEnemyTable(id, { platforms: nextPlatforms, tiles });
    setIsSaving(false);
    if ((res as any)?.success) {
      setPlatforms(nextPlatforms);
      setMsg('تم حفظ النص');
      setOtherPlatform(null);
      setOtherNote('');
      setTimeout(() => setMsg(null), 2000);
    } else {
      setMsg('فشل الحفظ');
    }
  };

  const captureTable = async () => {
    const el = platformsTableRef.current;
    if (!el) return;
    try {
      const dataUrl = await toPng(el, { cacheBust: true, backgroundColor: '#0f172a', pixelRatio: 2 });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `enemy-platforms-${name}.png`;
      a.click();
    } catch {
      alert('تعذر التقاط الصورة');
    }
  };

  const captureTilesTable = async () => {
    const el = tilesTableRef.current;
    if (!el) return;
    try {
      const dataUrl = await toPng(el, { cacheBust: true, backgroundColor: '#0f172a', pixelRatio: 2 });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `enemy-tiles-${name}.png`;
      a.click();
    } catch {
      alert('تعذر التقاط الصورة');
    }
  };

  const platformHeader = [
    'UID', 'اسم المنصة', 'النوع', 'القوة',
    'مدرع رماة', 'مدرع ثكنة', 'مذهب رماة', 'مذهب ثكنة',
    'خارق رماة', 'خارق ثكنة', 'أخري',
  ];
  const tileHeader = ['اسم الأرضية', 'النوع', 'مدرع رماة', 'مدرع ثكنة', 'خارق رماة', 'خارق ثكنة'];
  const typeLabel = (t: string) => (t === 'Archer' ? 'رماة' : t === 'Barracks' ? 'ثكنة' : 'خطين');

  const platformRows = (): (string | number)[][] =>
    platforms.map((p) => [
      p.uid || '',
      p.name || '',
      typeLabel(p.type),
      p.arenaCorpsPower || 0,
      p.archerArmorCount || 0,
      p.barracksArmorCount || 0,
      p.archersGold || 0,
      p.barracksGold || 0,
      p.archerPiercingCount || 0,
      p.barracksPiercingCount || 0,
      p.otherNote || '',
    ]);

  const tileRows = (): (string | number)[][] =>
    tiles.map((t) => [
      t.name || '',
      t.type === 'Archer' ? 'رماة' : t.type === 'Barracks' ? 'ثكنة' : t.type,
      t.archerArmorCount || 0,
      t.barracksArmorCount || 0,
      t.archerPiercingCount || 0,
      t.barracksPiercingCount || 0,
    ]);

  const exportPlatformsExcel = () => {
    downloadExcel(`enemy-platforms-${name}.xls`, [
      { name: 'المنصات', header: platformHeader, rows: platformRows() },
    ]);
  };

  const exportTilesExcel = () => {
    downloadExcel(`enemy-tiles-${name}.xls`, [
      { name: 'الأرضيات', header: tileHeader, rows: tileRows() },
    ]);
  };

  const exportAllExcel = () => {
    downloadExcel(`enemy-all-${name}.xls`, [
      { name: 'المنصات', header: platformHeader, rows: platformRows() },
      { name: 'الأرضيات', header: tileHeader, rows: tileRows() },
    ]);
  };

  const handleSave = async () => {
    setIsSaving(true);
    const res = await saveEnemyTable(id, { platforms, tiles });
    setIsSaving(false);
    if ((res as any)?.success) {
      setMsg('تم الحفظ بنجاح ✓');
    } else {
      setMsg('فشل الحفظ');
    }
    setTimeout(() => setMsg(null), 3500);
  };

  return (
    <div className="p-6 space-y-8">
      <div className="p-6 rounded-2xl bg-secondary/30 border border-border flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">مملكة / {name}</h1>
          {readOnly && (
            <span className="px-2 py-1 rounded text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20">
              عرض فقط
            </span>
          )}
        </div>
        <button
          onClick={exportAllExcel}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 transition-all border border-amber-500/20 text-sm"
        >
          <Download className="w-4 h-4" /> تصدير الكل
        </button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{msg}</div>}

      {/* Platforms section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2"><Swords className="w-5 h-5" /> منصات الخصم</h2>
          <div className="flex items-center gap-2">
            {!readOnly && (
              <button
                onClick={addPlatform}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 transition-all border border-blue-500/20"
              >
                <Plus className="w-4 h-4" /> إضافة منصة
              </button>
            )}
            <button
              onClick={captureTable}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition-all border border-white/10"
            >
              <Download className="w-4 h-4" /> حفظ صورة
            </button>
            <button
              onClick={exportPlatformsExcel}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 transition-all border border-amber-500/20"
            >
              <Download className="w-4 h-4" /> تصدير
            </button>
            {!readOnly && (
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-all border border-emerald-500/20"
              >
                <Save className="w-4 h-4" /> {isSaving ? 'جاري الحفظ...' : 'حفظ'}
              </button>
            )}
          </div>
        </div>

        <div ref={platformsTableRef} className="rounded-2xl bg-secondary/30 border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-secondary/50 text-muted-foreground text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">UID</th>
                  <th className="px-4 py-3">اسم المنصة</th>
                  <th className="px-4 py-3 text-center">النوع</th>
                  <th className="px-4 py-3 text-center">القوة</th>
                  <th className="px-4 py-3 text-center">جيش القلعه</th>
                  <th className="px-4 py-3 text-center">أخري</th>
                  <th className="px-4 py-3 text-center w-16"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {platforms.map((p) => (
                  <tr key={p.id} className="hover:bg-white/5">
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all"
                        value={p.uid}
                        onChange={(e) => updatePlatform(p.id, 'uid', e.target.value)}
                        placeholder="UID"
                        disabled={readOnly}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all"
                        value={p.name}
                        onChange={(e) => updatePlatform(p.id, 'name', e.target.value)}
                        placeholder="اسم المنصة"
                        disabled={readOnly}
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <select
                        className="bg-background border border-border rounded px-2 py-1 text-sm"
                        value={p.type}
                        onChange={(e) => updatePlatform(p.id, 'type', e.target.value)}
                        disabled={readOnly}
                      >
                        <option value="Archer">رماة</option>
                        <option value="Barracks">ثكنة</option>
                        <option value="TwoLines">خطين</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="number"
                        className="w-20 bg-background border border-border rounded px-2 py-1 text-sm text-center"
                        value={p.arenaCorpsPower}
                        onChange={(e) => updatePlatform(p.id, 'arenaCorpsPower', Number(e.target.value))}
                        disabled={readOnly}
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => openArmy(p)}
                        className="p-1.5 rounded hover:bg-blue-500/20 text-blue-400"
                        title="جيش القلعه"
                      >
                        ⚔️
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => openOther(p)}
                        className="p-1.5 rounded hover:bg-purple-500/20 text-purple-400"
                        title="أخري"
                      >
                        ✨
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {!readOnly && (
                        <button
                          onClick={() => deletePlatform(p.id)}
                          className="p-1.5 text-red-400 hover:bg-red-500/20 rounded"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {platforms.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">لا توجد منصات</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Tiles section */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2"><MapPin className="w-5 h-5" /> أرضيات الخصم</h2>
        <div ref={tilesTableRef} className="rounded-2xl bg-secondary/30 border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-secondary/50 text-muted-foreground text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">اسم الأرضية</th>
                  <th className="px-4 py-3 text-center">النوع</th>
                  <th className="px-4 py-3 text-center">مدرع رماة</th>
                  <th className="px-4 py-3 text-center">مدرع ثكنة</th>
                  <th className="px-4 py-3 text-center">خارق رماة</th>
                  <th className="px-4 py-3 text-center">خارق ثكنة</th>
                  <th className="px-4 py-3 text-center w-16"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tiles.map((t) => (
                  <tr key={t.id} className="hover:bg-white/5">
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={t.name}
                        onChange={(e) => updateTile(t.id, 'name', e.target.value)}
                        placeholder="اسم الأرضية"
                        disabled={readOnly}
                        className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all"
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <select
                        className="bg-background border border-border rounded px-2 py-1 text-sm"
                        value={t.type}
                        onChange={(e) => updateTile(t.id, 'type', e.target.value)}
                        disabled={readOnly}
                      >
                        <option value="Archer">رماة</option>
                        <option value="Barracks">ثكنة</option>
                      </select>
                    </td>
                    {([
                      ['archerArmorCount', 'مدرع رماة'],
                      ['barracksArmorCount', 'مدرع ثكنة'],
                      ['archerPiercingCount', 'خارق رماة'],
                      ['barracksPiercingCount', 'خارق ثكنة'],
                    ] as const).map(([field, label]) => (
                      <td key={field} className="px-4 py-3 text-center">
                        <input
                          type="number"
                          aria-label={label}
                          value={(t as any)[field]}
                          onChange={(e) => updateTile(t.id, field as keyof Tile, Number(e.target.value))}
                          disabled={readOnly}
                          className="w-16 bg-slate-900/60 border border-white/10 rounded-xl px-2 py-1.5 text-sm text-white text-center focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all"
                        />
                      </td>
                    ))}
                    <td className="px-4 py-3 text-center">
                      {!readOnly && (
                        <button
                          onClick={() => deleteTile(t.id)}
                          className="p-1.5 text-red-400 hover:bg-red-500/20 rounded"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {tiles.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">لا توجد أرضيات</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="p-3 border-t border-border flex items-center gap-2">
            {!readOnly && (
              <button
                onClick={addTile}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 transition-all border border-blue-500/20 text-sm"
              >
                <Plus className="w-4 h-4" /> إضافة أرضية
              </button>
            )}
            <button
              onClick={captureTilesTable}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition-all border border-white/10 text-sm"
            >
              <Download className="w-4 h-4" /> حفظ صورة
            </button>
            <button
              onClick={exportTilesExcel}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 transition-all border border-amber-500/20 text-sm"
            >
              <Download className="w-4 h-4" /> تصدير أرضيات
            </button>
            {!readOnly && (
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-all border border-emerald-500/20 text-sm"
              >
                <Save className="w-4 h-4" /> {isSaving ? 'جاري الحفظ...' : 'حفظ'}
              </button>
            )}
          </div>
        </div>
      </section>

      {armyPlatform && armyDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-white/10 shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">جيش القلعة</h3>
                <p className="text-sm text-slate-400 mt-1">{armyPlatform.name || 'منصة بدون اسم'}</p>
              </div>
              <button
                onClick={() => { setArmyPlatform(null); setArmyDraft(null); }}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                title="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { key: 'archerArmorCount', label: 'عدد مدرع الرماة' },
                { key: 'barracksArmorCount', label: 'عدد مدرع الثكنة' },
                { key: 'archersGold', label: 'عدد مذهب الرماة' },
                { key: 'barracksGold', label: 'عدد مذهب الثكنة' },
                { key: 'archerPiercingCount', label: 'عدد خارق الرماة' },
                { key: 'barracksPiercingCount', label: 'عدد خارق الثكنة' },
              ].map((f) => (
                <div key={f.key} className="space-y-1">
                  <label className="block text-xs text-slate-400">{f.label}</label>
                  <input
                    type="number"
                    value={(armyDraft as any)[f.key] ?? 0}
                    onChange={(e) => updateArmyDraft(f.key as keyof Platform, Number(e.target.value))}
                    disabled={readOnly}
                    className="w-full bg-slate-800/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => { setArmyPlatform(null); setArmyDraft(null); }}
                className="px-4 py-2 text-sm text-slate-400 hover:text-white"
              >
                إلغاء
              </button>
              {!readOnly && (
                <button
                  onClick={saveArmy}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-sm"
                >
                  <Save className="w-4 h-4" /> {isSaving ? 'جاري الحفظ...' : 'تعديل وحفظ'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {otherPlatform && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-white/10 shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">أخري</h3>
                <p className="text-sm text-slate-400 mt-1">{otherPlatform.name || 'منصة بدون اسم'}</p>
              </div>
              <button
                onClick={() => setOtherPlatform(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                title="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-400">النص</label>
              <textarea
                value={otherNote}
                onChange={(e) => setOtherNote(e.target.value)}
                rows={5}
                placeholder="اكتب نص..."
                disabled={readOnly}
                className="w-full bg-slate-800/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30 transition-all resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setOtherPlatform(null)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-white"
              >
                إلغاء
              </button>
              {!readOnly && (
                <button
                  onClick={saveOther}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/20 text-sm"
                >
                  <Save className="w-4 h-4" /> {isSaving ? 'جاري الحفظ...' : 'حفظ'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}