import { getAllCastles } from '@/app/actions/castles';
import { getWarAttendance } from '@/app/actions/attendance';
import { getWarById } from '@/app/actions/wars';
import { getWarAccountDeliveries } from '@/app/actions/account-delivery';
import { getWarSchedule } from '@/app/actions/war-schedule';
import { getSavedWarReports, type SavedWarReport } from '@/app/actions/war-reports';
import { getCoordinatorPermissionContext } from '@/lib/permissions';
import { AttendanceRecord } from '@/types/attendance';
import { Castle, CASTLE_RANKS, CastleRank } from '@/types/castle';
import { WarSchedule } from '@/types/war-schedule';
import { WAR_TYPES } from '@/types/war';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Castle as CastleIcon,
  CheckCircle2,
  Clock,
  FileBarChart,
  Layers,
  Lock,
  MapPin,
  Package,
  Shield,
  Swords,
  Target,
  UserCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import PrintReportButton from './PrintReportButton';
import SavedWarReports from './SavedWarReports';

type DeliveryRecord = {
  castleId: string;
  recipient?: string;
  delivered?: boolean;
};

type Tone = 'blue' | 'emerald' | 'purple' | 'amber' | 'rose' | 'slate';

const RANKS: CastleRank[] = ['row1', 'row2', 'row3'];
const RANK_ORDER: Record<CastleRank, number> = { row1: 0, row2: 1, row3: 2 };

const TONES: Record<
  Tone,
  { card: string; icon: string; value: string; bar: string; ring: string }
> = {
  blue: {
    card: 'border-blue-500/20 bg-blue-500/5',
    icon: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
    value: 'text-blue-300',
    bar: 'from-blue-500 to-cyan-400',
    ring: '#60a5fa',
  },
  emerald: {
    card: 'border-emerald-500/20 bg-emerald-500/5',
    icon: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    value: 'text-emerald-300',
    bar: 'from-emerald-500 to-teal-400',
    ring: '#34d399',
  },
  purple: {
    card: 'border-purple-500/20 bg-purple-500/5',
    icon: 'bg-purple-500/15 text-purple-400 border-purple-500/20',
    value: 'text-purple-300',
    bar: 'from-purple-500 to-pink-400',
    ring: '#c084fc',
  },
  amber: {
    card: 'border-amber-500/20 bg-amber-500/5',
    icon: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
    value: 'text-amber-300',
    bar: 'from-amber-500 to-orange-400',
    ring: '#fbbf24',
  },
  rose: {
    card: 'border-rose-500/20 bg-rose-500/5',
    icon: 'bg-rose-500/15 text-rose-400 border-rose-500/20',
    value: 'text-rose-300',
    bar: 'from-rose-500 to-red-400',
    ring: '#fb7185',
  },
  slate: {
    card: 'border-white/10 bg-white/[0.03]',
    icon: 'bg-slate-500/15 text-slate-300 border-white/10',
    value: 'text-slate-200',
    bar: 'from-slate-500 to-slate-400',
    ring: '#94a3b8',
  },
};

function Ring({
  value,
  color,
  label,
}: {
  value: number;
  color: string;
  label: string;
}) {
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <div className="relative h-32 w-32 shrink-0">
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(${color} ${safeValue * 3.6}deg, rgba(255,255,255,0.08) 0deg)`,
        }}
      />
      <div className="absolute inset-[11px] rounded-full bg-[#111c33] border border-white/5 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-white">{safeValue}%</span>
        <span className="text-[11px] text-slate-400">{label}</span>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
  tone = 'slate',
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  const styles = TONES[tone];

  return (
    <div className={`rounded-2xl border p-4 backdrop-blur-md ${styles.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-slate-400 font-medium">{label}</p>
          <p className={`text-2xl font-bold mt-1 ${styles.value}`}>{value}</p>
          {hint && <p className="text-[11px] text-slate-500 mt-1">{hint}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${styles.icon}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  tone: Tone;
}) {
  const styles = TONES[tone];

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2.5">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className={`text-lg font-bold mt-0.5 ${styles.value}`}>{value}</p>
    </div>
  );
}

function RankBar({
  label,
  attended,
  delivered,
  total,
  showDelivery,
  mode = 'attendance',
}: {
  label: string;
  attended: number;
  delivered: number;
  total: number;
  showDelivery: boolean;
  mode?: 'attendance' | 'delivery';
}) {
  const isDelivery = mode === 'delivery';
  const primaryValue = isDelivery ? delivered : attended;
  const primaryRate = total ? Math.round((primaryValue / total) * 100) : 0;
  const primaryCaption = isDelivery ? 'مسلم' : 'حاضر';
  const primaryBar = isDelivery
    ? 'from-purple-500 to-pink-400'
    : 'from-emerald-500 to-teal-400';
  const deliveryRate = total ? Math.round((delivered / total) * 100) : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-200">{label}</span>
        <span className="text-xs text-slate-400">
          {primaryValue}/{total} {primaryCaption}
        </span>
      </div>
      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-l ${primaryBar}`}
          style={{ width: `${primaryRate}%` }}
        />
      </div>
      {showDelivery && (
        <>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>تسليم الحسابات</span>
            <span>
              {delivered}/{total}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-l from-purple-500 to-pink-400"
              style={{ width: `${deliveryRate}%` }}
            />
          </div>
        </>
      )}
    </div>
  );
}

function EmptyList({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6 text-center">
      <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
      <p className="text-sm text-emerald-300">{message}</p>
    </div>
  );
}

export default async function WarReportsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { permissions } = await getCoordinatorPermissionContext();

  if (permissions.wars === 'none') {
    return (
      <div className="p-8 rounded-3xl bg-secondary/30 border border-border">
        <div className="flex items-center gap-3 mb-3">
          <Lock className="w-6 h-6 text-muted-foreground" />
          <h1 className="text-2xl font-bold">تقارير الحرب</h1>
        </div>
        <p className="text-muted-foreground">ليس لديك صلاحية الوصول إلى قسم الحروب.</p>
      </div>
    );
  }

  const canViewAccounts = permissions.accounts !== 'none';
  const canViewSchedule = permissions.warTable !== 'none';

  const [warRes, castlesRes, attendanceRes, deliveriesRes, scheduleRes, savedReportsRes] =
    await Promise.all([
      getWarById(id),
      getAllCastles(),
      getWarAttendance(id),
      canViewAccounts
        ? getWarAccountDeliveries(id)
        : Promise.resolve({ records: {} as Record<string, DeliveryRecord> }),
      canViewSchedule
        ? getWarSchedule(id)
        : Promise.resolve({ schedule: null as WarSchedule | null }),
      getSavedWarReports(id),
    ]);

  const war = 'war' in warRes ? warRes.war : null;
  if (!war) {
    notFound();
  }

  const castles = ((castlesRes as { castles?: Castle[] }).castles || []) as Castle[];
  const attendance = ((attendanceRes as { attendance?: AttendanceRecord[] }).attendance ||
    []) as AttendanceRecord[];
  const deliveries = ((deliveriesRes as { records?: Record<string, DeliveryRecord> }).records ||
    {}) as Record<string, DeliveryRecord>;
  const schedule = ((scheduleRes as { schedule?: WarSchedule | null }).schedule ||
    null) as WarSchedule | null;
  const savedReports = ((savedReportsRes as { reports?: SavedWarReport[] }).reports ||
    []) as SavedWarReport[];

  const attendanceIds = new Set(attendance.map((record) => record.castleId));
  const attendedCastles = castles.filter((castle) => attendanceIds.has(castle.id));
  const absentCastles = castles.filter((castle) => !attendanceIds.has(castle.id));
  const deliveredCastles = castles.filter((castle) => Boolean(deliveries[castle.id]?.recipient));
  const undeliveredCastles = castles.filter((castle) => !deliveries[castle.id]?.recipient);

  const totalCastles = castles.length;
  const attendanceRate = totalCastles
    ? Math.round((attendedCastles.length / totalCastles) * 100)
    : 0;
  const deliveryRate = totalCastles
    ? Math.round((deliveredCastles.length / totalCastles) * 100)
    : 0;

  const rankStats = RANKS.map((rank) => {
    const rankCastles = castles.filter((castle) => castle.rank === rank);
    return {
      rank,
      label: CASTLE_RANKS[rank],
      total: rankCastles.length,
      attended: rankCastles.filter((castle) => attendanceIds.has(castle.id)).length,
      delivered: rankCastles.filter((castle) => Boolean(deliveries[castle.id]?.recipient))
        .length,
    };
  });

  const sortedAbsentCastles = [...absentCastles].sort(
    (a, b) => RANK_ORDER[a.rank] - RANK_ORDER[b.rank] || a.name.localeCompare(b.name, 'ar')
  );
  const sortedUndeliveredCastles = [...undeliveredCastles].sort(
    (a, b) => RANK_ORDER[a.rank] - RANK_ORDER[b.rank] || a.name.localeCompare(b.name, 'ar')
  );

  const enemyPlatforms = schedule?.enemyPlatforms || [];
  const enemyTiles = schedule?.enemyTiles || [];
  const supers = schedule?.supers || [];
  const totalEnemyPower = enemyPlatforms.reduce(
    (sum, platform) => sum + (Number(platform.arenaCorpsPower) || 0),
    0
  );
  const archerTiles = enemyTiles.filter((tile) => tile.type === 'Archer').length;
  const barracksTiles = enemyTiles.filter((tile) => tile.type === 'Barracks').length;

  const compactNumber = new Intl.NumberFormat('ar-EG', {
    notation: 'compact',
    maximumFractionDigits: 1,
  });
  const regularNumber = new Intl.NumberFormat('ar-EG');
  const reportDate = new Date().toLocaleString('ar-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const kpiCount = 2 + (canViewAccounts ? 1 : 0) + (canViewSchedule ? 1 : 0);
  const kpiGridClass =
    kpiCount === 4 ? 'lg:grid-cols-4' : kpiCount === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2';

  const locationLabel: Record<string, string> = {
    Defense: 'دفاع',
    Attack: 'هجوم',
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200 p-4 md:p-6 relative overflow-hidden">
      <div className="absolute top-[-12%] left-[-10%] w-[55%] h-[55%] bg-blue-600/10 rounded-full blur-[120px] animate-pulse print:hidden" />
      <div className="absolute bottom-[-12%] right-[-10%] w-[55%] h-[55%] bg-purple-600/10 rounded-full blur-[120px] animate-pulse delay-700 print:hidden" />

      <div className="relative z-10 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-700">
          <div className="flex items-start gap-4">
            <Link
              href={`/coordinator/war-management/${id}`}
              className="group p-3 bg-slate-800/50 hover:bg-slate-700/50 border border-white/10 rounded-xl transition-all hover:scale-105 print:hidden"
            >
              <ArrowRight className="w-6 h-6 text-slate-400 group-hover:text-white transition-colors" />
            </Link>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-medium">
                <FileBarChart className="w-3.5 h-3.5" />
                تقرير الحرب
              </div>
              <h1 className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400">
                {war.name}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Swords className="w-4 h-4 text-slate-500" />
                  {WAR_TYPES[war.type] || war.type}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-slate-500" />
                  {new Date(war.date).toLocaleDateString('ar-EG')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-500" />
                  {reportDate}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              تقرير لحظي
            </span>
            <PrintReportButton />
          </div>
        </div>

        <div className={`grid grid-cols-2 ${kpiGridClass} gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500`}>
          <StatCard
            icon={<CastleIcon className="w-5 h-5" />}
            label="إجمالي القلاع"
            value={regularNumber.format(totalCastles)}
            hint="القلاع المسجلة في السيرفر"
            tone="blue"
          />
          <StatCard
            icon={<UserCheck className="w-5 h-5" />}
            label="حضور الحرب"
            value={`${regularNumber.format(attendedCastles.length)} / ${regularNumber.format(totalCastles)}`}
            hint={`${attendanceRate}% نسبة الحضور`}
            tone="emerald"
          />
          {canViewAccounts && (
            <StatCard
              icon={<Package className="w-5 h-5" />}
              label="تسليم الحسابات"
              value={`${regularNumber.format(deliveredCastles.length)} / ${regularNumber.format(totalCastles)}`}
              hint={`${deliveryRate}% نسبة التسليم`}
              tone="purple"
            />
          )}
          {canViewSchedule && (
            <StatCard
              icon={<Zap className="w-5 h-5" />}
              label="قوة منصات الخصم"
              value={compactNumber.format(totalEnemyPower)}
              hint={`${regularNumber.format(enemyPlatforms.length)} منصة مسجلة`}
              tone="amber"
            />
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <section
            className={`rounded-3xl bg-slate-900/50 border border-white/10 backdrop-blur-xl p-6 ${
              canViewAccounts ? '' : 'xl:col-span-2'
            }`}
          >
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-400" />
                  حضور القلاع
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  ملخص الحضور حسب صفوف القلاع
                </p>
              </div>
              <Link
                href={`/coordinator/war-management/${id}/attendance`}
                className="text-xs text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1 print:hidden"
              >
                التفاصيل
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              <Ring value={attendanceRate} color={TONES.emerald.ring} label="حضور" />
              <div className="flex-1 w-full space-y-5">
                {rankStats.map((rank) => (
                  <RankBar
                    key={rank.rank}
                    label={rank.label}
                    attended={rank.attended}
                    delivered={rank.delivered}
                    total={rank.total}
                    showDelivery={canViewAccounts}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-6">
              <MiniStat
                label="قلاع حاضرة"
                value={regularNumber.format(attendedCastles.length)}
                tone="emerald"
              />
              <MiniStat
                label="قلاع غائبة"
                value={regularNumber.format(absentCastles.length)}
                tone="rose"
              />
            </div>
          </section>

          {canViewAccounts && (
            <section className="rounded-3xl bg-slate-900/50 border border-white/10 backdrop-blur-xl p-6">
              <div className="flex items-start justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Package className="w-5 h-5 text-purple-400" />
                    تسليم الحسابات
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    حالة تسليم حسابات القلاع لهذه الحرب
                  </p>
                </div>
                <Link
                  href={`/coordinator/war-management/${id}/account-delivery`}
                  className="text-xs text-purple-300 hover:text-purple-200 inline-flex items-center gap-1 print:hidden"
                >
                  التفاصيل
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                <Ring value={deliveryRate} color={TONES.purple.ring} label="تسليم" />
                <div className="flex-1 w-full space-y-5">
                  {rankStats.map((rank) => (
                    <RankBar
                      key={rank.rank}
                      label={rank.label}
                      attended={rank.attended}
                      delivered={rank.delivered}
                      total={rank.total}
                      showDelivery={false}
                      mode="delivery"
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-6">
                <MiniStat
                  label="حسابات مسلمة"
                  value={regularNumber.format(deliveredCastles.length)}
                  tone="purple"
                />
                <MiniStat
                  label="حسابات غير مسلمة"
                  value={regularNumber.format(undeliveredCastles.length)}
                  tone="amber"
                />
              </div>
            </section>
          )}
        </div>

        {canViewSchedule && (
          <section className="rounded-3xl bg-slate-900/50 border border-white/10 backdrop-blur-xl p-6">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Swords className="w-5 h-5 text-blue-400" />
                  ملخص جدول الحرب
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  نظرة سريعة على منصات الخصم والأرضيات والسوابر
                </p>
              </div>
              <Link
                href={`/coordinator/war-management/${id}/schedule`}
                className="text-xs text-blue-300 hover:text-blue-200 inline-flex items-center gap-1 print:hidden"
              >
                فتح الجدول
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard
                icon={<Swords className="w-5 h-5" />}
                label="منصات الخصم"
                value={regularNumber.format(enemyPlatforms.length)}
                hint="منصة"
                tone="blue"
              />
              <StatCard
                icon={<MapPin className="w-5 h-5" />}
                label="الأرضيات"
                value={regularNumber.format(enemyTiles.length)}
                hint={`${regularNumber.format(archerTiles)} رماة · ${regularNumber.format(barracksTiles)} ثكنة`}
                tone="emerald"
              />
              <StatCard
                icon={<Shield className="w-5 h-5" />}
                label="السوابر"
                value={regularNumber.format(supers.length)}
                hint="سوبر مسجل"
                tone="purple"
              />
              <StatCard
                icon={<Zap className="w-5 h-5" />}
                label="القوة الكلية"
                value={compactNumber.format(totalEnemyPower)}
                hint="قوة منصات الخصم"
                tone="amber"
              />
            </div>

            {supers.length > 0 ? (
              <div className="mt-5">
                <div className="flex items-center gap-2 mb-3 text-sm font-medium text-slate-300">
                  <Clock className="w-4 h-4 text-purple-400" />
                  توزيع السوابر
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {supers.slice(0, 8).map((sup) => (
                    <div
                      key={sup.id}
                      className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2"
                    >
                      <p className="text-xs text-slate-400 truncate">
                        {sup.platformName || 'منصة غير محددة'}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-sm font-bold text-white">
                          توقيت {sup.time}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                          {locationLabel[sup.location] || sup.location}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-white/5 bg-white/[0.02] p-5 text-center text-sm text-slate-500">
                لم يتم تسجيل سوابر في جدول هذه الحرب بعد.
              </div>
            )}
          </section>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <section
            className={`rounded-3xl bg-slate-900/50 border border-white/10 backdrop-blur-xl p-6 ${
              canViewAccounts ? '' : 'xl:col-span-2'
            }`}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-400" />
                  قلاع لم تسجل الحضور
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  قلاع تحتاج متابعة قبل انتهاء تسجيل الحضور
                </p>
              </div>
              <Link
                href={`/coordinator/war-management/${id}/attendance`}
                className="text-xs text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 print:hidden"
              >
                عرض الكل
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {sortedAbsentCastles.length === 0 ? (
              <EmptyList message="جميع القلاع سجلت الحضور. لا توجد نواقص." />
            ) : (
              <div className="space-y-2">
                {sortedAbsentCastles.slice(0, 6).map((castle) => (
                  <div
                    key={castle.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="text-sm font-medium text-slate-200 truncate">
                        {castle.name}
                      </span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-400 border border-white/10 shrink-0">
                      {CASTLE_RANKS[castle.rank]}
                    </span>
                  </div>
                ))}
                {sortedAbsentCastles.length > 6 && (
                  <p className="text-xs text-slate-500 text-center pt-2">
                    و{regularNumber.format(sortedAbsentCastles.length - 6)} قلعة أخرى
                  </p>
                )}
              </div>
            )}
          </section>

          {canViewAccounts && (
            <section className="rounded-3xl bg-slate-900/50 border border-white/10 backdrop-blur-xl p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                    حسابات لم يتم تسليمها
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    قلاع لم يُسجل لها مستلم حتى الآن
                  </p>
                </div>
                <Link
                  href={`/coordinator/war-management/${id}/account-delivery`}
                  className="text-xs text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 print:hidden"
                >
                  عرض الكل
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {sortedUndeliveredCastles.length === 0 ? (
                <EmptyList message="تم تسليم جميع حسابات القلاع. لا توجد نواقص." />
              ) : (
                <div className="space-y-2">
                  {sortedUndeliveredCastles.slice(0, 6).map((castle) => (
                    <div
                      key={castle.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Package className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-sm font-medium text-slate-200 truncate">
                          {castle.name}
                        </span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-400 border border-white/10 shrink-0">
                        {CASTLE_RANKS[castle.rank]}
                      </span>
                    </div>
                  ))}
                  {sortedUndeliveredCastles.length > 6 && (
                    <p className="text-xs text-slate-500 text-center pt-2">
                      و{regularNumber.format(sortedUndeliveredCastles.length - 6)} قلعة أخرى
                    </p>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-white/5 bg-slate-900/40 px-4 py-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="w-4 h-4" />
            تقرير مُجمّع تلقائياً من بيانات الحضور والتسليم وجدول الحرب.
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Target className="w-4 h-4" />
            آخر تحديث: {reportDate}
          </span>
        </div>

        <SavedWarReports
          warId={id}
          initialReports={savedReports}
          canEdit={permissions.wars === 'edit'}
        />
      </div>
    </div>
  );
}
