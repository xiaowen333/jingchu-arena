// D1 and node:sqlite share the same prepared statements. Never put the
// bearer ticket or a user's network address in the database.
export function roomStore(db){
  const run=async(sql,...args)=>{
    const result=await db.prepare(sql).bind(...args).run();
    return result.meta.changes===1;
  };
  return {
    expire:now=>run('DELETE FROM rooms WHERE expires <= ?',now),
    async get(code){
      const row=await db.prepare('SELECT body FROM rooms WHERE code = ?').bind(code).first();
      return row?JSON.parse(row.body):null;
    },
    insert:r=>run('INSERT OR IGNORE INTO rooms(code,rev,expires,body) VALUES(?,?,?,?)',
      r.code,r.revision,r.expires,JSON.stringify(r)),
    change:(r,v)=>r.closed?run('DELETE FROM rooms WHERE code=? AND rev=?',r.code,v):
      run('UPDATE rooms SET rev=?,expires=?,body=? WHERE code=? AND rev=?',
        r.revision,r.expires,JSON.stringify(r),r.code,v)
  };
}
