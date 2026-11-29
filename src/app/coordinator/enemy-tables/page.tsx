import { getEnemyTables } from '@/app/actions/enemy-tables';
import EnemyTablesClient from './EnemyTablesClient';

export default async function EnemyTablesPage() {
  const tablesRes = await getEnemyTables();
  const tables = (tablesRes as any).items || [];
  return <EnemyTablesClient tables={tables} />;
}