import * as SQLite from 'expo-sqlite';
import type { PilotDB, Study, Attempt } from './platform-types';
import { LETTERS, type Letter } from './contract';

let opening:Promise<PilotDB>|null=null;
export function database():Promise<PilotDB> {
  if(!opening) opening=open().catch(e=>{opening=null;throw e;});
  return opening;
}
async function open():Promise<PilotDB> {
  const db=await SQLite.openDatabaseAsync('prepnaija-math-pilot-v1.db');
  // Fixed SQL only. All values from the session, network and content are bound.
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS math_pack (
      project TEXT NOT NULL, owner TEXT NOT NULL, part INTEGER NOT NULL, cache_json TEXT NOT NULL,
      PRIMARY KEY(project,owner,part)
    );
    CREATE TABLE IF NOT EXISTS math_bookmark (
      project TEXT NOT NULL, owner TEXT NOT NULL, question_id TEXT NOT NULL,
      PRIMARY KEY(project,owner,question_id)
    );
    CREATE TABLE IF NOT EXISTS math_answer (
      project TEXT NOT NULL, owner TEXT NOT NULL, question_id TEXT NOT NULL,
      revision_id TEXT NOT NULL, selected TEXT NOT NULL CHECK(selected IN ('a','b','c','d')),
      correct INTEGER NOT NULL CHECK(correct IN (0,1)),
      answered_at INTEGER NOT NULL, PRIMARY KEY(project,owner,question_id)
    );
  `);
  return {
    async read(o) {
      const rows=await db.getAllAsync<{part:number;cache_json:string}>('SELECT part,cache_json FROM math_pack WHERE project=? AND owner=? ORDER BY part',o.project,o.accountId);
      if(!rows.length)return null;
      if(rows.length>500||rows.some((r,i)=>r.part!==i||r.cache_json.length>100000))return {corrupt:true};
      try{return JSON.parse(rows.map(r=>r.cache_json).join(''));}catch{return {corrupt:true};}
    },
    async write(o,cache) {
      // Chunk JSON to avoid Android CursorWindow per-row limits; do not split
      // a UTF-16 surrogate pair at a chunk boundary.
      const json=JSON.stringify(cache),parts:string[]=[];
      for(let i=0;i<json.length;){let end=Math.min(i+100000,json.length);
        if(end<json.length&&/[\uD800-\uDBFF]/.test(json[end-1]))end--;
        parts.push(json.slice(i,end));i=end;}
      if(parts.length>500)throw new Error('Pack exceeds local storage cap');
      await db.withExclusiveTransactionAsync(async txn=>{
        await txn.runAsync('DELETE FROM math_pack WHERE project=? AND owner=?',o.project,o.accountId);
        for(let i=0;i<parts.length;i++)await txn.runAsync('INSERT INTO math_pack(project,owner,part,cache_json) VALUES(?,?,?,?)',o.project,o.accountId,i,parts[i]);
      });
    },
    async remove(o) {
      await db.runAsync('DELETE FROM math_pack WHERE project=? AND owner=?',o.project,o.accountId);
    },
    async study(o):Promise<Study> {
      const saved=await db.getAllAsync<{question_id:string}>('SELECT question_id FROM math_bookmark WHERE project=? AND owner=?',o.project,o.accountId);
      const rows=await db.getAllAsync<{question_id:string;revision_id:string;selected:string;correct:number}>('SELECT question_id,revision_id,selected,correct FROM math_answer WHERE project=? AND owner=?',o.project,o.accountId);
      const attempts:Attempt[]=rows.filter(r=>LETTERS.includes(r.selected as Letter)&&(r.correct===1||r.correct===0))
        .map(r=>({questionId:r.question_id,revisionId:r.revision_id,selected:r.selected as Letter,correct:r.correct===1}));
      return {savedIds:saved.map(r=>r.question_id),attempts};
    },
    async bookmark(o,id,saved) {
      if(saved) await db.runAsync('INSERT INTO math_bookmark(project,owner,question_id) VALUES(?,?,?) ON CONFLICT DO NOTHING',o.project,o.accountId,id);
      else await db.runAsync('DELETE FROM math_bookmark WHERE project=? AND owner=? AND question_id=?',o.project,o.accountId,id);
    },
    async answer(o,a) {
      await db.runAsync('INSERT INTO math_answer(project,owner,question_id,revision_id,selected,correct,answered_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(project,owner,question_id) DO UPDATE SET revision_id=excluded.revision_id,selected=excluded.selected,correct=excluded.correct,answered_at=excluded.answered_at',
        o.project,o.accountId,a.questionId,a.revisionId,a.selected,a.correct?1:0,Date.now());
    },
  };
}
