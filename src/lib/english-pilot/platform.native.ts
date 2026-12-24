import * as SQLite from 'expo-sqlite';
import type { PilotDB, Study, Attempt } from './platform-types';
import { LETTERS, type Letter } from './contract';

let opening:Promise<PilotDB>|null=null;
export function database():Promise<PilotDB> {
  if(!opening) opening=open().catch(e=>{opening=null;throw e;});
  return opening;
}
async function open():Promise<PilotDB> {
  const db=await SQLite.openDatabaseAsync('prepnaija-english-pilot-v1.db');
  // Fixed SQL only. All values from the session, network and content are bound.
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS english_pack (
      project TEXT NOT NULL, owner TEXT NOT NULL, cache_json TEXT NOT NULL,
      PRIMARY KEY(project,owner)
    );
    CREATE TABLE IF NOT EXISTS english_bookmark (
      project TEXT NOT NULL, owner TEXT NOT NULL, question_id TEXT NOT NULL,
      PRIMARY KEY(project,owner,question_id)
    );
    CREATE TABLE IF NOT EXISTS english_answer (
      project TEXT NOT NULL, owner TEXT NOT NULL, question_id TEXT NOT NULL,
      revision_id TEXT NOT NULL, selected TEXT NOT NULL CHECK(selected IN ('a','b','c','d')),
      correct INTEGER NOT NULL CHECK(correct IN (0,1)),
      answered_at INTEGER NOT NULL, PRIMARY KEY(project,owner,question_id)
    );
  `);
  return {
    async read(o) {
      const row=await db.getFirstAsync<{cache_json:string}>('SELECT cache_json FROM english_pack WHERE project=? AND owner=?',o.project,o.accountId);
      if(!row)return null;
      try{return JSON.parse(row.cache_json);}catch{return {corrupt:true};}
    },
    async write(o,cache) {
      // Entire verified full pack + metadata replaces one row atomically.
      await db.runAsync('INSERT INTO english_pack(project,owner,cache_json) VALUES(?,?,?) ON CONFLICT(project,owner) DO UPDATE SET cache_json=excluded.cache_json',o.project,o.accountId,JSON.stringify(cache));
    },
    async remove(o) {
      await db.runAsync('DELETE FROM english_pack WHERE project=? AND owner=?',o.project,o.accountId);
    },
    async study(o):Promise<Study> {
      const saved=await db.getAllAsync<{question_id:string}>('SELECT question_id FROM english_bookmark WHERE project=? AND owner=?',o.project,o.accountId);
      const rows=await db.getAllAsync<{question_id:string;revision_id:string;selected:string;correct:number}>('SELECT question_id,revision_id,selected,correct FROM english_answer WHERE project=? AND owner=?',o.project,o.accountId);
      const attempts:Attempt[]=rows.filter(r=>LETTERS.includes(r.selected as Letter)&&(r.correct===1||r.correct===0))
        .map(r=>({questionId:r.question_id,revisionId:r.revision_id,selected:r.selected as Letter,correct:r.correct===1}));
      return {savedIds:saved.map(r=>r.question_id),attempts};
    },
    async bookmark(o,id,saved) {
      if(saved) await db.runAsync('INSERT INTO english_bookmark(project,owner,question_id) VALUES(?,?,?) ON CONFLICT DO NOTHING',o.project,o.accountId,id);
      else await db.runAsync('DELETE FROM english_bookmark WHERE project=? AND owner=? AND question_id=?',o.project,o.accountId,id);
    },
    async answer(o,a) {
      await db.runAsync('INSERT INTO english_answer(project,owner,question_id,revision_id,selected,correct,answered_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(project,owner,question_id) DO UPDATE SET revision_id=excluded.revision_id,selected=excluded.selected,correct=excluded.correct,answered_at=excluded.answered_at',
        o.project,o.accountId,a.questionId,a.revisionId,a.selected,a.correct?1:0,Date.now());
    },
  };
}
