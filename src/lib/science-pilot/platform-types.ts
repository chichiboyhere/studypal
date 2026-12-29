import type { Cached, Letter } from '../math-pilot/contract';
import type { ScienceSubject } from './subject';
export type Owner = {project:string; accountId:string; subjectId:ScienceSubject};
export type Attempt = {questionId:string; revisionId:string; selected:Letter; correct:boolean};
export type Study = {savedIds:string[]; attempts:Attempt[]};
export type PilotDB = {
 read(owner:Owner):Promise<unknown|null>;
 write(owner:Owner,cache:Cached<ScienceSubject>):Promise<void>;
 remove(owner:Owner):Promise<void>;
 study(owner:Owner):Promise<Study>;
 bookmark(owner:Owner,questionId:string,saved:boolean):Promise<void>;
 answer(owner:Owner,attempt:Attempt):Promise<void>;
};
