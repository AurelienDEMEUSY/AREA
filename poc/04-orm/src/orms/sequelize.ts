import { Sequelize, DataTypes, QueryTypes, UniqueConstraintError } from 'sequelize';
import { QUEUE, boom, type OrmCase } from '../common.ts';

export async function create(url: string): Promise<OrmCase> {
  const s = new Sequelize(url, { logging: false, pool: { max: 50 } });
  const HookEvent = s.define('HookEvent', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    dedupKey: { type: DataTypes.TEXT, field: 'dedup_key', unique: true, allowNull: false },
  }, { tableName: 'hook_events', timestamps: false });
  const Node = s.define('Node', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    workflowId: { type: DataTypes.INTEGER, field: 'workflow_id' },
    kind: { type: DataTypes.TEXT },
    config: { type: DataTypes.JSONB },
  }, { tableName: 'nodes', timestamps: false });
  return {
    dedup: {
      findOrCreate: async (k) => (await HookEvent.findOrCreate({ where: { dedupKey: k } }))[1],
      create_catch_unique: async (k) => { try { await HookEvent.create({ dedupKey: k }); return true; } catch (e) { if (e instanceof UniqueConstraintError) return false; throw e; } },
      bulkCreate_ignoreDuplicates: async (k) => (await HookEvent.bulkCreate([{ dedupKey: k }], { ignoreDuplicates: true, returning: ['id'] }))[0]?.get('id') != null,
    },
    enqueue: (boss, key, fail) => s.transaction(async (t) => {
      await HookEvent.create({ dedupKey: key }, { transaction: t });
      const id = await boss.send(QUEUE, { key }, { db: { executeSql: async (text, values) => ({ rows: await s.query(text, { bind: values as unknown[], transaction: t, type: QueryTypes.SELECT }) }) } });
      if (fail) boom();
      return id;
    }),
    insertBatch: async (rows) => { await Node.bulkCreate(rows); },
    selectById: (id) => Node.findByPk(id),
    jsonFilter: async (repo) => (await Node.findAll({ where: { config: { trigger: { repo } } } })).length,
    jsonApi: 'findAll({ where: { config: { trigger: { repo } } } })',
    close: () => s.close(),
  };
}
