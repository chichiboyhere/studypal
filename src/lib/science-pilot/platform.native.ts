import * as SQLite from 'expo-sqlite';
import type { PilotDB, Study, Attempt } from './platform-types';
import { LETTERS, type Letter } from '../math-pilot/contract';

import { isScienceSubject,isAdditionalSubject,type ScienceSubject } from './subject';
const openings=new Map<string,Promise<PilotDB>>();
export function database(subject:ScienceSubject):Promise<PilotDB> {
  if(!isScienceSubject(subject))return Promise.reject(new Error('Invalid subject'));
  // Keep the original Physics/Chemistry file byte-for-byte compatible. New
  // subjects use a new database, so no table rewrite or migration is needed.
  const name=isAdditionalSubject(subject)?'prepnaija-additional-pilot-v1.db':'prepnaija-science-pilot-v1.db';
  let opening=openings.get(name);
  if(!opening){opening=open(name).catch(e=>{openings.delete(name);throw e;});openings.set(name,opening);}
  return opening;
}
async function open(name:string):Promise<PilotDB> {
  const db=await SQLite.openDatabaseAsync(name);
  // Fixed SQL only. All values from the session, network and content are bound.
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS science_pack (
      project TEXT NOT NULL, owner TEXT NOT NULL, subject TEXT NOT NULL CHECK(subject IN ('physics','chemistry','biology','economics','commerce','government','englishlit','crk')), part INTEGER NOT NULL, cache_json TEXT NOT NULL,
      PRIMARY KEY(project,owner,subject,part)
    );
    CREATE TABLE IF NOT EXISTS science_bookmark (
      project TEXT NOT NULL, owner TEXT NOT NULL, subject TEXT NOT NULL CHECK(subject IN ('physics','chemistry','biology','economics','commerce','government','englishlit','crk')), question_id TEXT NOT NULL,
      PRIMARY KEY(project,owner,subject,question_id)
    );
    CREATE TABLE IF NOT EXISTS science_answer (
      project TEXT NOT NULL, owner TEXT NOT NULL, subject TEXT NOT NULL CHECK(subject IN ('physics','chemistry','biology','economics','commerce','government','englishlit','crk')), question_id TEXT NOT NULL,
      revision_id TEXT NOT NULL, selected TEXT NOT NULL CHECK(selected IN ('a','b','c','d')),
      correct INTEGER NOT NULL CHECK(correct IN (0,1)),
      answered_at INTEGER NOT NULL, PRIMARY KEY(project,owner,subject,question_id)
    );
  `);
  return {
    async read(o) {
      const rows=await db.getAllAsync<{part:number;cache_json:string}>('SELECT part,cache_json FROM science_pack WHERE project=? AND owner=? AND subject=? ORDER BY part',o.project,o.accountId,o.subjectId);
      if(!rows.length)return null;
      if(rows.length>500||rows.some((r,i)=>r.part!==i||r.cache_json.length>100000))return {corrupt:true};
      try{return JSON.parse(rows.map(r=>r.cache_json).join(''));}catch{return {corrupt:true};}
    },
    async write(o,cache) {
      if(cache.response.subjectId!==o.subjectId)throw new Error('Science cache subject mismatch');
      // Chunk JSON to avoid Android CursorWindow per-row limits; do not split
      // a UTF-16 surrogate pair at a chunk boundary.
      const json=JSON.stringify(cache),parts:string[]=[];
      for(let i=0;i<json.length;){let end=Math.min(i+100000,json.length);
        if(end<json.length&&/[\uD800-\uDBFF]/.test(json[end-1]))end--;
        parts.push(json.slice(i,end));i=end;}
      if(parts.length>500)throw new Error('Pack exceeds local storage cap');
      await db.withExclusiveTransactionAsync(async txn=>{
        await txn.runAsync('DELETE FROM science_pack WHERE project=? AND owner=? AND subject=?',o.project,o.accountId,o.subjectId);
        for(let i=0;i<parts.length;i++)await txn.runAsync('INSERT INTO science_pack(project,owner,subject,part,cache_json) VALUES(?,?,?,?,?)',o.project,o.accountId,o.subjectId,i,parts[i]);
      });
    },
    async remove(o) {
      await db.runAsync('DELETE FROM science_pack WHERE project=? AND owner=? AND subject=?',o.project,o.accountId,o.subjectId);
    },
    async study(o):Promise<Study> {
      const saved=await db.getAllAsync<{question_id:string}>('SELECT question_id FROM science_bookmark WHERE project=? AND owner=? AND subject=?',o.project,o.accountId,o.subjectId);
      const rows=await db.getAllAsync<{question_id:string;revision_id:string;selected:string;correct:number}>('SELECT question_id,revision_id,selected,correct FROM science_answer WHERE project=? AND owner=? AND subject=?',o.project,o.accountId,o.subjectId);
      const attempts:Attempt[]=rows.filter(r=>LETTERS.includes(r.selected as Letter)&&(r.correct===1||r.correct===0))
        .map(r=>({questionId:r.question_id,revisionId:r.revision_id,selected:r.selected as Letter,correct:r.correct===1}));
      return {savedIds:saved.map(r=>r.question_id),attempts};
    },
    async bookmark(o,id,saved) {
      if(saved) await db.runAsync('INSERT INTO science_bookmark(project,owner,subject,question_id) VALUES(?,?,?,?) ON CONFLICT DO NOTHING',o.project,o.accountId,o.subjectId,id);
      else await db.runAsync('DELETE FROM science_bookmark WHERE project=? AND owner=? AND subject=? AND question_id=?',o.project,o.accountId,o.subjectId,id);
    },
    async answer(o,a) {
      await db.runAsync('INSERT INTO science_answer(project,owner,subject,question_id,revision_id,selected,correct,answered_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(project,owner,subject,question_id) DO UPDATE SET revision_id=excluded.revision_id,selected=excluded.selected,correct=excluded.correct,answered_at=excluded.answered_at',
        o.project,o.accountId,o.subjectId,a.questionId,a.revisionId,a.selected,a.correct?1:0,Date.now());
    },
  };
}
