import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { roomStore } from './storage.js';

export function openStore(path){
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const db=new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
  db.exec('BEGIN IMMEDIATE');
  try{
    if(db.prepare('PRAGMA user_version').get().user_version===0){
      db.exec(readFileSync(new URL('../drizzle/0000_rooms.sql',import.meta.url),'utf8'));
      db.exec('PRAGMA user_version = 1');
    }
    db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');db.close();throw e;}
  const store=roomStore({
    prepare(sql){
      const statement=db.prepare(sql);
      return {bind:(...params)=>({
        first:()=>statement.get(...params),
        run:()=>({meta:statement.run(...params)})
      })};
    }
  });
  return {...store,close:()=>db.close()};
}
