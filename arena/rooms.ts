import {index,sqliteTable,text,integer} from 'drizzle-orm/sqlite-core';

export const rooms=sqliteTable('rooms',{
  code:text('code').primaryKey().notNull(),
  rev:integer('rev').notNull(),
  expires:integer('expires').notNull(),
  body:text('body').notNull()
},table=>[index('rooms_expiry').on(table.expires)]);
